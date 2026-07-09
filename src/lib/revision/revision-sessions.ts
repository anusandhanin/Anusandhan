/**
 * Revision Session.
 *
 * Stateful facade around a single revision run. Timer, progress,
 * break reminders, focus mode, resume, and linked context.
 */

import type { RevisionItem, RevisionPlan } from "./revision-planner";
import { publishRevisionEvent, REVISION_EVENTS } from "./revision-events";

export type ItemReviewResult = {
  item_id: string;
  concept_ids: string[];
  confidence: number;   // 0..1
  correct?: boolean;
  time_ms: number;
  notes?: string;
};

export type SessionState = "idle" | "running" | "paused" | "completed" | "aborted";

export type RevisionSessionSnapshot = {
  id: string;
  user_id: string;
  correlation_id: string;
  plan_id: string;
  state: SessionState;
  focus_mode: boolean;
  started_at?: string;
  ended_at?: string;
  elapsed_ms: number;
  break_after_ms: number;
  break_due: boolean;
  current_index: number;
  items: RevisionItem[];
  reviewed: ItemReviewResult[];
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class RevisionSession {
  readonly state: RevisionSessionSnapshot;
  private tickAt: number | null = null;

  constructor(readonly plan: RevisionPlan, opts?: { focus_mode?: boolean; break_after_ms?: number }) {
    this.state = {
      id: genId("rsess"),
      user_id: plan.user_id,
      correlation_id: plan.correlation_id,
      plan_id: plan.id,
      state: "idle",
      focus_mode: opts?.focus_mode ?? false,
      elapsed_ms: 0,
      break_after_ms: opts?.break_after_ms ?? 25 * 60 * 1000,
      break_due: false,
      current_index: 0,
      items: plan.items.map((p) => p.item),
      reviewed: [],
    };
  }

  start(now: number = Date.now()): void {
    this.state.state = "running";
    this.state.started_at = new Date(now).toISOString();
    this.tickAt = now;
    publishRevisionEvent({
      user_id: this.state.user_id,
      name: REVISION_EVENTS.Started,
      correlation_id: this.state.correlation_id,
      payload: { session_id: this.state.id, plan_id: this.state.plan_id, items: this.state.items.length },
    });
  }

  pause(now: number = Date.now()): void {
    if (this.state.state !== "running") return;
    this.tick(now);
    this.state.state = "paused";
    this.tickAt = null;
  }

  resume(now: number = Date.now()): void {
    if (this.state.state !== "paused") return;
    this.state.state = "running";
    this.tickAt = now;
  }

  private tick(now: number): void {
    if (this.tickAt == null) return;
    this.state.elapsed_ms += Math.max(0, now - this.tickAt);
    this.tickAt = now;
    if (!this.state.break_due && this.state.elapsed_ms >= this.state.break_after_ms) {
      this.state.break_due = true;
    }
  }

  acknowledgeBreak(): void { this.state.break_due = false; this.state.elapsed_ms = 0; }

  current(): RevisionItem | null { return this.state.items[this.state.current_index] ?? null; }

  reviewCurrent(result: Omit<ItemReviewResult, "item_id" | "concept_ids">, now: number = Date.now()): ItemReviewResult | null {
    const item = this.current();
    if (!item) return null;
    if (this.state.state === "running") this.tick(now);
    const full: ItemReviewResult = {
      item_id: item.id,
      concept_ids: item.concept_ids,
      ...result,
    };
    this.state.reviewed.push(full);
    publishRevisionEvent({
      user_id: this.state.user_id,
      name: REVISION_EVENTS.ItemReviewed,
      correlation_id: this.state.correlation_id,
      payload: {
        session_id: this.state.id, item_id: item.id,
        confidence: full.confidence, correct: full.correct ?? null,
        concept_ids: full.concept_ids, time_ms: full.time_ms,
      },
    });
    publishRevisionEvent({
      user_id: this.state.user_id,
      name: REVISION_EVENTS.PriorityUpdated,
      correlation_id: this.state.correlation_id,
      payload: { item_id: item.id, concept_ids: full.concept_ids, confidence: full.confidence },
    });
    this.state.current_index += 1;
    return full;
  }

  complete(now: number = Date.now()): RevisionSessionSnapshot {
    if (this.state.state === "running") this.tick(now);
    this.state.state = "completed";
    this.state.ended_at = new Date(now).toISOString();
    publishRevisionEvent({
      user_id: this.state.user_id,
      name: REVISION_EVENTS.Completed,
      correlation_id: this.state.correlation_id,
      payload: {
        session_id: this.state.id, plan_id: this.state.plan_id,
        reviewed: this.state.reviewed.length, elapsed_ms: this.state.elapsed_ms,
      },
    });
    return this.snapshot();
  }

  abort(now: number = Date.now()): RevisionSessionSnapshot {
    if (this.state.state === "running") this.tick(now);
    this.state.state = "aborted";
    this.state.ended_at = new Date(now).toISOString();
    return this.snapshot();
  }

  snapshot(): RevisionSessionSnapshot { return { ...this.state, items: this.state.items.slice(), reviewed: this.state.reviewed.slice() }; }
}
