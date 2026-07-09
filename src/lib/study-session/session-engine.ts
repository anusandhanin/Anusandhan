/**
 * Session Engine — top-level orchestrator. Produces a plan, runs a
 * StudySession, and emits a summary at completion. AI-side generation is
 * delegated to injected engines (Learning Intelligence / Reader
 * Grounding / Revision / Practice / Flashcards); this module never
 * duplicates their logic.
 */

import { planSession, type PlannerContext, type SessionType, type StudyPlan } from "./session-planner";
import { StudySession, type StudySessionSnapshot, type StepOutcome } from "./session-state";
import { routeForStep, type SessionRoute } from "./session-router";
import { publishSessionEvent, SESSION_EVENTS } from "./session-events";

export type StudySessionSummary = {
  session_id: string;
  plan_id: string;
  user_id: string;
  correlation_id: string;
  session_type: SessionType;
  concepts_covered: string[];
  time_studied_ms: number;
  steps_completed: number;
  notes_created: number;
  flashcards_generated: number;
  questions_solved: number;
  weak_concepts: string[];
  strong_concepts: string[];
  revision_recommendations: string[];
  tomorrows_focus: string;
};

export type SummaryContributions = {
  notes_created?: number;
  flashcards_generated?: number;
  questions_solved?: number;
  weak_concepts?: string[];
  strong_concepts?: string[];
  revision_recommendations?: string[];
  tomorrows_focus?: string;
};

export function createSession(input: {
  type: SessionType; context: PlannerContext;
}): { plan: StudyPlan; session: StudySession } {
  const plan = planSession(input);
  const session = new StudySession(plan);
  return { plan, session };
}

export function nextRoute(session: StudySession): SessionRoute | null {
  const step = session.current();
  return step ? routeForStep(step) : null;
}

function conceptsFromOutcomes(session: StudySession): string[] {
  const seen = new Set<string>();
  for (const step of session.plan.steps) {
    for (const c of step.concept_ids ?? []) seen.add(c);
  }
  return Array.from(seen);
}

export function generateSummary(input: {
  session: StudySession;
  snapshot?: StudySessionSnapshot;
  contributions?: SummaryContributions;
}): StudySessionSummary {
  const snap = input.snapshot ?? input.session.snapshot();
  const contrib = input.contributions ?? {};
  const concepts_covered = conceptsFromOutcomes(input.session);
  const weak = contrib.weak_concepts ?? [];
  const strong = contrib.strong_concepts ?? [];
  const outcomes: StepOutcome[] = snap.outcomes;

  const summary: StudySessionSummary = {
    session_id: snap.id,
    plan_id: snap.plan_id,
    user_id: snap.user_id,
    correlation_id: snap.correlation_id,
    session_type: snap.session_type,
    concepts_covered,
    time_studied_ms: snap.elapsed_ms,
    steps_completed: outcomes.length,
    notes_created: contrib.notes_created ?? outcomes.filter((o) => o.kind === "notes").length,
    flashcards_generated: contrib.flashcards_generated ?? outcomes.filter((o) => o.kind === "flashcards").length,
    questions_solved: contrib.questions_solved ?? outcomes.filter((o) => o.kind === "practice").length,
    weak_concepts: weak,
    strong_concepts: strong,
    revision_recommendations: contrib.revision_recommendations ?? weak.slice(0, 3),
    tomorrows_focus: contrib.tomorrows_focus
      ?? (weak.length ? `Revisit: ${weak.slice(0, 2).join(", ")}` : "Continue reading where you left off"),
  };

  publishSessionEvent({
    user_id: snap.user_id, name: SESSION_EVENTS.SummaryGenerated,
    correlation_id: snap.correlation_id,
    payload: {
      session_id: snap.id, steps: summary.steps_completed,
      time_ms: summary.time_studied_ms,
      concepts: summary.concepts_covered.length,
    },
  });
  return summary;
}
