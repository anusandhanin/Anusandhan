/**
 * Raman Mentor — Unified Calendar / Coordinator (Slice M6).
 * Aggregates study, revision, practice, mock, and recovery blocks into
 * one time-ordered schedule. Pure — no persistence, no KG writes.
 */
import type { MentorDailyPlan, MentorAllocations } from "./mentor-planner";
import type { WeakTopicScore } from "./weak-topic-engine";
import type { InterventionPlaybook } from "./intervention-engine";
import type { BurnoutReport } from "./burnout-detector";
import type { MentorProfile } from "./mentor-profile";
import { publishMentorEvent } from "./mentor-events";

export type CalendarKind =
  | "study"
  | "revision"
  | "practice"
  | "mock"
  | "weak-topic"
  | "flashcards"
  | "break"
  | "recovery"
  | "milestone";

export type CalendarSource = "planner" | "intervention" | "burnout" | "review" | "custom";

export interface CalendarBlock {
  id: string;
  kind: CalendarKind;
  title: string;
  start: string;          // ISO
  end: string;            // ISO
  duration_min: number;
  source: CalendarSource;
  concept_id?: string;
  intervention_id?: string;
  priority: "high" | "medium" | "low";
  notes?: string;
}

export interface UnifiedCalendar {
  user_id: string;
  date: string;           // YYYY-MM-DD anchor
  target_minutes: number;
  scheduled_minutes: number;
  utilization: number;    // 0..1
  blocks: CalendarBlock[];
  warnings: string[];
}

export interface CalendarInput {
  profile: MentorProfile;
  plan: MentorDailyPlan;
  weak_topics?: WeakTopicScore[];
  interventions?: InterventionPlaybook[];
  burnout?: BurnoutReport;
  date?: Date;
}

function isoAt(base: Date, hour: number, min = 0): string {
  const d = new Date(base);
  d.setHours(hour, min, 0, 0);
  return d.toISOString();
}

function addMinutes(iso: string, min: number): string {
  return new Date(new Date(iso).getTime() + min * 60_000).toISOString();
}

function minutesFor(alloc: number, total: number, focusLen: number): number {
  const raw = Math.round(alloc * total);
  // Snap to focus multiples (min one block).
  return Math.max(focusLen, Math.round(raw / focusLen) * focusLen);
}

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function buildUnifiedCalendar(input: CalendarInput): UnifiedCalendar {
  const { profile, plan } = input;
  const date = input.date ?? new Date();
  const focus = profile.coaching.focus_duration_min;
  const target = plan.target_minutes;
  const alloc: MentorAllocations = plan.allocations;

  // Burnout: shrink target and swap in recovery block.
  const burnoutLevel = input.burnout?.level ?? "none";
  const reductionPct = input.burnout?.recovery_plan.workload_reduction_pct ?? 0;
  const effectiveTarget = Math.max(
    focus,
    Math.round(target * (1 - reductionPct / 100)),
  );

  const hours = profile.coaching.preferred_hours.length
    ? [...profile.coaching.preferred_hours].sort((a, b) => a - b)
    : [8, 10, 15, 19];

  const blocks: CalendarBlock[] = [];
  let cursor = isoAt(date, hours[0] ?? 8);
  let scheduled = 0;

  const push = (b: Omit<CalendarBlock, "id" | "start" | "end" | "duration_min">, minutes: number) => {
    const start = cursor;
    const end = addMinutes(start, minutes);
    blocks.push({
      id: genId("cal"),
      start, end,
      duration_min: minutes,
      ...b,
    });
    cursor = addMinutes(end, 10); // 10-min buffer
    scheduled += minutes;
  };

  // 1) Weak-topic block (from top intervention or top weak topic).
  const weakMin = minutesFor(alloc.weak, effectiveTarget, focus);
  const topIntervention = input.interventions?.[0];
  const topWeak = input.weak_topics?.[0];
  if (weakMin > 0 && (topIntervention || topWeak)) {
    push({
      kind: "weak-topic",
      title: topIntervention
        ? `Weak-topic focus: ${topIntervention.concept_id}`
        : `Weak-topic focus: ${topWeak!.concept_id}`,
      source: topIntervention ? "intervention" : "planner",
      concept_id: topIntervention?.concept_id ?? topWeak?.concept_id,
      intervention_id: topIntervention?.concept_id,
      priority: "high",
      notes: topIntervention?.explain.why,
    }, weakMin);
  }

  // 2) New concepts (study).
  const studyMin = minutesFor(alloc.new_concepts, effectiveTarget, focus);
  if (studyMin > 0) {
    push({ kind: "study", title: "New concept study", source: "planner", priority: "medium" }, studyMin);
  }

  // 3) Practice.
  const practiceMin = minutesFor(alloc.practice, effectiveTarget, Math.min(30, focus));
  if (practiceMin > 0) {
    push({ kind: "practice", title: "Targeted practice", source: "planner", priority: "medium" }, practiceMin);
  }

  // 4) Revision.
  const revisionMin = minutesFor(alloc.revision, effectiveTarget, Math.min(30, focus));
  if (revisionMin > 0) {
    push({ kind: "revision", title: "Spaced revision", source: "planner", priority: "medium" }, revisionMin);
  }

  // 5) Mock review (only if allocated meaningfully).
  const mockMin = minutesFor(alloc.mock_review, effectiveTarget, 20);
  if (alloc.mock_review >= 0.1 && mockMin > 0) {
    push({ kind: "mock", title: "Mock review + error log", source: "planner", priority: "low" }, mockMin);
  }

  // 6) Recovery block if burnout ≥ mild.
  if (burnoutLevel !== "none") {
    push({
      kind: "recovery",
      title: burnoutLevel === "high" ? "Full recovery day" : "Recovery break",
      source: "burnout",
      priority: "high",
      notes: input.burnout?.suggestion,
    }, burnoutLevel === "high" ? 60 : 30);
  }

  const utilization = Math.min(1, scheduled / Math.max(1, effectiveTarget));
  const warnings: string[] = [];
  if (scheduled < effectiveTarget * 0.8) warnings.push("Under target — add a short block to hit daily goal.");
  if (scheduled > target * 1.2) warnings.push("Over target — consider trimming to protect focus.");
  if (burnoutLevel === "high") warnings.push("Burnout: high — prefer rest over volume today.");

  const calendar: UnifiedCalendar = {
    user_id: profile.user_id,
    date: date.toISOString().slice(0, 10),
    target_minutes: effectiveTarget,
    scheduled_minutes: scheduled,
    utilization,
    blocks,
    warnings,
  };

  publishMentorEvent({
    user_id: profile.user_id,
    name: "mentor.plan.generated",
    payload: {
      scope: "calendar",
      date: calendar.date,
      blocks: blocks.length,
      scheduled_minutes: scheduled,
      target_minutes: effectiveTarget,
    },
  });

  return calendar;
}
