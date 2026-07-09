/**
 * Spaced Repetition — review engine.
 *
 * Coordinates a review session: builds the queue, records each rating
 * through the chosen scheduler, appends history, and publishes events.
 * Storage-agnostic — callers pass in card memory snapshots (from the
 * Flashcards module or a KG projection) and receive updates to persist.
 */

import { publishReviewEvent, REVIEW_EVENTS } from "./review-events";
import { retrievability, type Grade, type MemoryState } from "./memory-model";
import { getScheduler, type ScheduleOutput } from "./scheduler";
import { reviewHistory } from "./review-history";
import type { CardMemorySnapshot } from "./mastery";

export type QueueMode =
  | "todays-review"
  | "quick-review"
  | "focused-review"
  | "weak-topics"
  | "recovery-mode";

export type QueueOptions = {
  mode: QueueMode;
  limit?: number;
  now?: Date;
  scheduler?: string;
  target_retention?: number;
  subject_id?: string;
  chapter_id?: string;
  concept_ids?: string[];
  exam_important_concept_ids?: string[];
};

export type QueuedCard = {
  card_id: string;
  reason: "due" | "overdue" | "weak" | "recent-failure" | "exam-critical" | "high-priority";
  urgency: number;              // 0..1 (higher = sooner)
  retention_now: number;
};

function daysBetween(a: string, b: number): number {
  return Math.max(0, (b - Date.parse(a)) / 86_400_000);
}

export function generateQueue(input: {
  user_id: string;
  snapshots: CardMemorySnapshot[];
  options: QueueOptions;
  correlation_id?: string;
}): QueuedCard[] {
  const now = input.options.now ?? new Date();
  const nowMs = now.getTime();
  const critical = new Set(input.options.exam_important_concept_ids ?? []);
  const conceptFilter = input.options.concept_ids ? new Set(input.options.concept_ids) : null;

  const scored = input.snapshots
    .filter(s => {
      if (input.options.subject_id && s.subject_id !== input.options.subject_id) return false;
      if (input.options.chapter_id && s.chapter_id !== input.options.chapter_id) return false;
      if (conceptFilter && !s.concept_ids.some(c => conceptFilter.has(c))) return false;
      return true;
    })
    .map<QueuedCard | null>((s) => {
      const r = retrievability(s.memory, now);
      const lastMs = s.memory.last_reviewed_at ? Date.parse(s.memory.last_reviewed_at) : 0;
      const daysSince = lastMs ? daysBetween(s.memory.last_reviewed_at!, nowMs) : Infinity;
      const overdueBy = s.memory.stability > 0 ? daysSince - s.memory.stability : daysSince;
      const isCritical = s.concept_ids.some(c => critical.has(c));
      const isWeak = r < 0.6 || s.memory.lapses >= 3;
      const isRecentFail = s.memory.last_grade === "again" && daysSince < 2;

      let reason: QueuedCard["reason"] | null = null;
      switch (input.options.mode) {
        case "todays-review":
          if (overdueBy >= 0 || !s.memory.last_reviewed_at) reason = overdueBy > 1 ? "overdue" : "due";
          if (!reason && isCritical) reason = "exam-critical";
          break;
        case "quick-review":
          if (overdueBy >= 0) reason = "due";
          break;
        case "focused-review":
          if (isCritical) reason = "exam-critical";
          else if (s.priority === "high") reason = "high-priority";
          break;
        case "weak-topics":
          if (isWeak) reason = "weak";
          break;
        case "recovery-mode":
          if (isRecentFail || r < 0.4) reason = "recent-failure";
          break;
      }
      if (!reason) return null;
      const urgency = Math.max(0, Math.min(1,
        (1 - r) * 0.7
        + Math.min(1, Math.max(0, overdueBy) / 7) * 0.2
        + (isCritical ? 0.1 : 0),
      ));
      return { card_id: s.card_id, reason, urgency: Number(urgency.toFixed(3)), retention_now: Number(r.toFixed(3)) };
    })
    .filter((x): x is QueuedCard => x !== null)
    .sort((a, b) => b.urgency - a.urgency);

  const limit = input.options.limit ?? (input.options.mode === "quick-review" ? 10 : 40);
  const queue = scored.slice(0, limit);

  publishReviewEvent({
    user_id: input.user_id,
    name: REVIEW_EVENTS.QueueGenerated,
    correlation_id: input.correlation_id,
    payload: {
      mode: input.options.mode,
      size: queue.length,
      total_candidates: scored.length,
    },
  });
  return queue;
}

export type SessionHandle = {
  session_id: string;
  user_id: string;
  correlation_id: string;
  mode: QueueMode;
  scheduler_id: string;
  target_retention?: number;
  started_at: string;
  totals: { reviewed: number; failed: number; mastered: number };
};

export function startSession(input: {
  user_id: string;
  mode: QueueMode;
  queue_size: number;
  scheduler_id?: string;
  target_retention?: number;
  correlation_id?: string;
}): SessionHandle {
  const scheduler_id = input.scheduler_id ?? "adaptive";
  const handle: SessionHandle = {
    session_id: `sess_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    user_id: input.user_id,
    correlation_id: input.correlation_id ?? `cor_${Date.now().toString(36)}`,
    mode: input.mode,
    scheduler_id,
    target_retention: input.target_retention,
    started_at: new Date().toISOString(),
    totals: { reviewed: 0, failed: 0, mastered: 0 },
  };
  publishReviewEvent({
    user_id: input.user_id,
    name: REVIEW_EVENTS.Started,
    correlation_id: handle.correlation_id,
    payload: {
      session_id: handle.session_id,
      mode: handle.mode,
      queue_size: input.queue_size,
      scheduler: scheduler_id,
    },
  });
  return handle;
}

export type ReviewOutcome = {
  card_id: string;
  next_memory: MemoryState;
  schedule: ScheduleOutput;
  became_mastered: boolean;
};

const MASTERY_STABILITY_DAYS = 60;

export function recordReview(input: {
  session: SessionHandle;
  snapshot: CardMemorySnapshot;
  grade: Grade;
  duration_ms?: number;
  now?: Date;
}): ReviewOutcome {
  const now = input.now ?? new Date();
  const scheduler = getScheduler(input.session.scheduler_id);
  const retention_before = retrievability(input.snapshot.memory, now);
  const schedule = scheduler.schedule({
    memory: input.snapshot.memory,
    grade: input.grade,
    now,
    target_retention: input.session.target_retention,
  });

  const became_mastered =
    schedule.next_memory.stability >= MASTERY_STABILITY_DAYS
    && schedule.next_memory.reps >= 5
    && !schedule.lapsed
    && (input.snapshot.memory.stability < MASTERY_STABILITY_DAYS);

  reviewHistory.append({
    user_id: input.session.user_id,
    card_id: input.snapshot.card_id,
    concept_ids: input.snapshot.concept_ids,
    grade: input.grade,
    interval_days: schedule.interval_days,
    scheduler: scheduler.id,
    duration_ms: input.duration_ms,
    retention_before,
    next_memory: schedule.next_memory,
    session_id: input.session.session_id,
  });

  input.session.totals.reviewed += 1;
  if (schedule.lapsed) input.session.totals.failed += 1;
  if (became_mastered) input.session.totals.mastered += 1;

  publishReviewEvent({
    user_id: input.session.user_id,
    name: REVIEW_EVENTS.CardReviewed,
    correlation_id: input.session.correlation_id,
    payload: {
      session_id: input.session.session_id,
      card_id: input.snapshot.card_id,
      grade: input.grade,
      interval_days: schedule.interval_days,
      retention_before,
      scheduler: scheduler.id,
      concept_ids: input.snapshot.concept_ids,
    },
  });
  if (schedule.lapsed) {
    publishReviewEvent({
      user_id: input.session.user_id,
      name: REVIEW_EVENTS.CardFailed,
      correlation_id: input.session.correlation_id,
      payload: {
        session_id: input.session.session_id,
        card_id: input.snapshot.card_id,
        concept_ids: input.snapshot.concept_ids,
      },
    });
  }
  if (became_mastered) {
    publishReviewEvent({
      user_id: input.session.user_id,
      name: REVIEW_EVENTS.CardMastered,
      correlation_id: input.session.correlation_id,
      payload: {
        session_id: input.session.session_id,
        card_id: input.snapshot.card_id,
        concept_ids: input.snapshot.concept_ids,
      },
    });
  }

  return { card_id: input.snapshot.card_id, next_memory: schedule.next_memory, schedule, became_mastered };
}

export function completeSession(session: SessionHandle, duration_ms: number): void {
  publishReviewEvent({
    user_id: session.user_id,
    name: REVIEW_EVENTS.Completed,
    correlation_id: session.correlation_id,
    payload: {
      session_id: session.session_id,
      mode: session.mode,
      totals: session.totals,
      duration_ms,
    },
  });
}
