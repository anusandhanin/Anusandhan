/**
 * Cross-feature memory — a single install that wires the RC6
 * cross-feature bus to the RC8 recommendation invalidator and the
 * unified timeline. Any subsystem emitting `emitCrossFeature(...)`
 * causes downstream surfaces to re-derive on next read.
 *
 * Install once at app root (idempotent). No new state; just a bridge.
 */
import { onCrossFeature, type CrossFeatureEventName } from "@/lib/rc6";
import { onRecommendationInvalidated } from "@/lib/rc8";
import { pushTimelineEntry } from "@/lib/learning-timeline";

let installed = false;

const TIMELINE_KIND: Partial<Record<CrossFeatureEventName, string>> = {
  "flashcard.reviewed":     "flashcards.reviewed",
  "mock.mistake_logged":    "mock.mistake",
  "reader.highlight_saved": "reader.highlight",
  "note.created":           "notes.created",
  "note.updated":           "notes.updated",
  "quiz.completed":         "quiz.completed",
  "pyq.attempted":          "pyq.attempted",
  "revision.completed":     "revision.completed",
  "planner.completed":      "planner.completed",
  "raman.conversation_ended": "raman.conversation",
};

export function installUnifiedIntelligence(): () => void {
  if (installed) return () => {};
  installed = true;

  const disposers: Array<() => void> = [];

  (Object.keys(TIMELINE_KIND) as CrossFeatureEventName[]).forEach((name) => {
    const kind = TIMELINE_KIND[name]!;
    disposers.push(onCrossFeature(name, (event) => {
      // Timeline log — deterministic, no PII.
      const payload = (event.payload ?? {}) as Record<string, unknown>;
      pushTimelineEntry({
        source: "activity",
        module: kind.split(".")[0] ?? "app",
        kind,
        label: (typeof payload.title === "string" ? payload.title : kind),
        started_at: event.at,
        outcome: "info",
        meta: payload,
      });
    }));
  });

  return () => {
    disposers.forEach((d) => d());
    installed = false;
  };
}

/**
 * Subscribe from any surface — e.g. React hooks — to know when to
 * re-derive UI. Emits userId on invalidation; identical semantics to
 * RC8's cross-feature invalidator, re-exported for convenience.
 */
export const onIntelligenceInvalidated = onRecommendationInvalidated;
