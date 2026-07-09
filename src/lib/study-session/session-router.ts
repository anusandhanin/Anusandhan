/**
 * Session Router — routes each StudyStep to a handler URL / action that
 * the workspace can navigate to. Purely declarative; the router never
 * mutates state.
 */

import type { StudyStep, StudyStepKind } from "./session-timeline";

export type SessionRoute = {
  kind: StudyStepKind;
  panel: "reader" | "notes" | "flashcards" | "practice" | "revision" | "raman" | "summary" | "break" | "next";
  action: string;
  params?: Record<string, unknown>;
};

export function routeForStep(step: StudyStep): SessionRoute {
  switch (step.kind) {
    case "warmup":              return { kind: step.kind, panel: "raman",      action: "warmup-quiz",       params: { concept_ids: step.concept_ids } };
    case "reading":             return { kind: step.kind, panel: "reader",     action: "open-note",         params: { note_id: step.ref?.note_id, chapter_id: step.ref?.chapter_id } };
    case "ai_explanation":      return { kind: step.kind, panel: "raman",      action: "explain-concepts",  params: { concept_ids: step.concept_ids } };
    case "notes":               return { kind: step.kind, panel: "notes",      action: "compose",           params: { note_id: step.ref?.note_id } };
    case "flashcards":          return { kind: step.kind, panel: "flashcards", action: "generate-and-review", params: { concept_ids: step.concept_ids } };
    case "practice":            return { kind: step.kind, panel: "practice",   action: "start-session",     params: { concept_ids: step.concept_ids } };
    case "revision":            return { kind: step.kind, panel: "revision",   action: "start-session",     params: { concept_ids: step.concept_ids } };
    case "reflection":          return { kind: step.kind, panel: "summary",    action: "reflect" };
    case "summary":             return { kind: step.kind, panel: "summary",    action: "show-summary" };
    case "next_recommendation": return { kind: step.kind, panel: "next",       action: "next-best-action" };
    case "break":               return { kind: step.kind, panel: "break",      action: "break-timer",       params: { minutes: step.estimated_minutes } };
  }
}
