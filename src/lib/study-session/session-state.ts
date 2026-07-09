/**
 * Session State — stateful facade for a live AI-guided study session.
 * Wraps a StudyPlan, tracks progress, applies live adaptation,
 * suggests breaks, and emits workflow events.
 */

import type { StudyPlan } from "./session-planner";
import type { StudyStep } from "./session-timeline";
import { computeAdaptation, applyAdaptation, type AdaptationSignal, type AdaptationDelta } from "./session-adaptation";
import { suggestBreak, type BreakSignal, type BreakSuggestion } from "./session-breaks";
import { publishSessionEvent, SESSION_EVENTS } from "./session-events";

export type StepOutcome = {
  step_id: string;
  kind: StudyStep["kind"];
  completed_at: string;
  time_ms: number;
  accuracy?: number;
  confidence?: number;
  notes?: string;
};

export type StudySessionState =
  | "idle" | "running" | "paused" | "on_break" | "completed" | "aborted";

export type StudySessionSnapshot = {
  id: string;
  user_id: string;
  correlation_id: string;
  plan_id: string;
  session_type: StudyPlan["type"];
  state: StudySessionState;
  started_at?: string;
  ended_at?: string;
  elapsed_ms: number;
  since_last_break_ms: number;
  current_index: number;
  upcoming: StudyStep[];
  outcomes: StepOutcome[];
  adaptations: AdaptationDelta[];
  breaks_taken: number;
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export class StudySession {
  readonly state: StudySessionSnapshot;
  private tickAt: number | null = null;

  constructor(readonly plan: StudyPlan) {
    this.state = {
      id: genId("sess"),
      user_id: plan.user_id,
      correlation_id: plan.correlation_id,
      plan_id: plan.id,
      session_type: plan.type,
      state: "idle",
      elapsed_ms: 0,
      since_last_break_ms: 0,
      current_index: 0,
      upcoming: plan.steps.slice(),
      outcomes: [],
      adaptations: [],
      breaks_taken: 0,
    };
  }

  start(now: number = Date.now()): void {
    this.state.state = "running";
    this.state.started_at = new Date(now).toISOString();
    this.tickAt = now;
    publishSessionEvent({
      user_id: this.state.user_id, name: SESSION_EVENTS.Started,
      correlation_id: this.state.correlation_id,
      payload: { session_id: this.state.id, plan_id: this.state.plan_id, type: this.state.session_type, steps: this.state.upcoming.length },
    });
  }

  pause(now: number = Date.now()): void {
    if (this.state.state !== "running") return;
    this.tick(now);
    this.state.state = "paused";
    this.tickAt = null;
    publishSessionEvent({
      user_id: this.state.user_id, name: SESSION_EVENTS.Paused,
      correlation_id: this.state.correlation_id,
      payload: { session_id: this.state.id, elapsed_ms: this.state.elapsed_ms },
    });
  }

  resume(now: number = Date.now()): void {
    if (this.state.state !== "paused" && this.state.state !== "on_break") return;
    this.state.state = "running";
    this.tickAt = now;
    publishSessionEvent({
      user_id: this.state.user_id, name: SESSION_EVENTS.Resumed,
      correlation_id: this.state.correlation_id,
      payload: { session_id: this.state.id },
    });
  }

  private tick(now: number): void {
    if (this.tickAt == null) return;
    const delta = Math.max(0, now - this.tickAt);
    this.state.elapsed_ms += delta;
    this.state.since_last_break_ms += delta;
    this.tickAt = now;
  }

  current(): StudyStep | null { return this.state.upcoming[0] ?? null; }
  remaining(): StudyStep[] { return this.state.upcoming.slice(); }

  completeStep(outcome: Omit<StepOutcome, "step_id" | "kind" | "completed_at">, now: number = Date.now()): StepOutcome | null {
    const step = this.current();
    if (!step) return null;
    if (this.state.state === "running") this.tick(now);
    const record: StepOutcome = {
      step_id: step.id,
      kind: step.kind,
      completed_at: new Date(now).toISOString(),
      ...outcome,
    };
    this.state.outcomes.push(record);
    this.state.upcoming = this.state.upcoming.slice(1);
    this.state.current_index += 1;
    publishSessionEvent({
      user_id: this.state.user_id, name: SESSION_EVENTS.StepCompleted,
      correlation_id: this.state.correlation_id,
      payload: {
        session_id: this.state.id, step_id: step.id, kind: step.kind,
        time_ms: record.time_ms, accuracy: record.accuracy ?? null,
        confidence: record.confidence ?? null,
      },
    });
    return record;
  }

  adapt(sig: AdaptationSignal): AdaptationDelta {
    const delta = computeAdaptation(sig);
    if (delta.reason.length) {
      this.state.upcoming = applyAdaptation(this.state.upcoming, delta);
      this.state.adaptations.push(delta);
      publishSessionEvent({
        user_id: this.state.user_id, name: SESSION_EVENTS.Adapted,
        correlation_id: this.state.correlation_id,
        payload: {
          session_id: this.state.id,
          reasons: delta.reason,
          difficulty_shift: delta.difficulty_shift,
          length_shift_min: delta.length_shift_min,
          extra_revision_min: delta.extra_revision_min,
        },
      });
    }
    return delta;
  }

  checkBreak(now: number = Date.now(), extra?: Partial<BreakSignal>): BreakSuggestion {
    if (this.state.state === "running") this.tick(now);
    const sig: BreakSignal = {
      session_elapsed_ms: this.state.elapsed_ms,
      since_last_break_ms: this.state.since_last_break_ms,
      ...(extra ?? {}),
    };
    return suggestBreak(sig);
  }

  startBreak(minutes: number, now: number = Date.now()): void {
    if (this.state.state === "running") this.tick(now);
    this.state.state = "on_break";
    this.state.since_last_break_ms = 0;
    this.state.breaks_taken += 1;
    this.tickAt = null;
    this.state.upcoming = [
      { id: `brk_${Math.random().toString(36).slice(2, 6)}`, kind: "break",
        title: "Break", objective: "Recharge before the next step", estimated_minutes: minutes },
      ...this.state.upcoming,
    ];
  }

  complete(now: number = Date.now()): StudySessionSnapshot {
    if (this.state.state === "running") this.tick(now);
    this.state.state = "completed";
    this.state.ended_at = new Date(now).toISOString();
    publishSessionEvent({
      user_id: this.state.user_id, name: SESSION_EVENTS.Completed,
      correlation_id: this.state.correlation_id,
      payload: {
        session_id: this.state.id, steps_completed: this.state.outcomes.length,
        elapsed_ms: this.state.elapsed_ms, adaptations: this.state.adaptations.length,
        breaks: this.state.breaks_taken,
      },
    });
    return this.snapshot();
  }

  abort(now: number = Date.now()): StudySessionSnapshot {
    if (this.state.state === "running") this.tick(now);
    this.state.state = "aborted";
    this.state.ended_at = new Date(now).toISOString();
    return this.snapshot();
  }

  snapshot(): StudySessionSnapshot {
    return {
      ...this.state,
      upcoming: this.state.upcoming.slice(),
      outcomes: this.state.outcomes.slice(),
      adaptations: this.state.adaptations.slice(),
    };
  }
}
