/**
 * End-to-End Study Flow (P5).
 *
 * A single call that exercises the full Reader → Learning Intelligence →
 * Study Session → Mission → Raman pipeline. Used by the mentor console,
 * onboarding smoke tests, and workflow replay tools to verify the whole
 * platform stays wired together after code changes.
 *
 * Additive: every producer already publishes to the shared event bus and
 * signal-wiring bridges them. This module only sequences the emissions
 * and rolls up a lightweight trace for observability.
 */
import { eventBus, type EventRecord } from "@/lib/workflow";
import { publishReaderPlatformEvent } from "@/lib/reader-platform/reader-events";
import { READER_EVENTS } from "@/lib/reader-platform/reader-event-types";
import { publishSessionEvent, SESSION_EVENTS } from "@/lib/study-session/session-events";
import { initializeSignalWiring } from "@/lib/signal-wiring";
import { ramanRecommend } from "@/lib/raman-experience";

export type StudyFlowInput = {
  user_id: string;
  chapter_id: string;
  concept_id?: string;
  surface?: "classroom" | "home" | "exam-hub" | "workspace";
  minutes?: number;
};

export type StudyFlowStep = {
  step: string;
  event?: string;
  ok: boolean;
  detail?: unknown;
  ms: number;
};

export type StudyFlowResult = {
  correlation_id: string;
  steps: StudyFlowStep[];
  recommendations_count: number;
  observed_event_categories: string[];
  duration_ms: number;
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

/** Runs Reader → LI → Session → Mission → Raman, returning a trace. */
export async function runStudyFlow(input: StudyFlowInput): Promise<StudyFlowResult> {
  initializeSignalWiring();

  const correlation_id = genId("flow");
  const started = Date.now();
  const steps: StudyFlowStep[] = [];
  const observed = new Set<string>();
  const tap = eventBus.subscribe(
    "e2e-flow:tap",
    (e: EventRecord) => {
      if (e.correlation_id === correlation_id) observed.add(e.category);
    },
  );

  const time = async <T>(step: string, event: string | undefined, fn: () => Promise<T> | T) => {
    const t0 = Date.now();
    try {
      const detail = await fn();
      steps.push({ step, event, ok: true, detail, ms: Date.now() - t0 });
      return detail;
    } catch (err) {
      steps.push({
        step, event, ok: false,
        detail: err instanceof Error ? err.message : String(err),
        ms: Date.now() - t0,
      });
      return undefined;
    }
  };

  // 1. Reader emits chapter start → paragraph read → chapter complete.
  await time("reader.chapter.started", READER_EVENTS.ChapterStarted, () =>
    publishReaderPlatformEvent({
      user_id: input.user_id, name: READER_EVENTS.ChapterStarted,
      correlation_id, payload: { chapter_id: input.chapter_id, concept_id: input.concept_id },
    }),
  );
  await time("reader.paragraph.read", READER_EVENTS.ParagraphRead, () =>
    publishReaderPlatformEvent({
      user_id: input.user_id, name: READER_EVENTS.ParagraphRead,
      correlation_id, payload: { chapter_id: input.chapter_id, paragraph_index: 1, duration_ms: 12000 },
    }),
  );
  await time("reader.chapter.completed", READER_EVENTS.ChapterCompleted, () =>
    publishReaderPlatformEvent({
      user_id: input.user_id, name: READER_EVENTS.ChapterCompleted,
      correlation_id, payload: { chapter_id: input.chapter_id, duration_ms: (input.minutes ?? 5) * 60000 },
    }),
  );

  // 2. Session step completed (signal-wiring rebroadcasts as mission tick).
  await time("session.step.completed", SESSION_EVENTS.StepCompleted, () => {
    publishSessionEvent({
      user_id: input.user_id, name: SESSION_EVENTS.StepCompleted, correlation_id,
      payload: { chapter_id: input.chapter_id, minutes: input.minutes ?? 5 },
    });
  });

  // Let async event bus dispatch settle.
  await new Promise((r) => setTimeout(r, 30));

  // 3. Raman proactive recommendations for the current surface.
  const recs = await time("raman.recommend", "raman.recommendation.generated", () =>
    ramanRecommend({
      context: { user_id: input.user_id, surface: input.surface ?? "workspace", chapter_id: input.chapter_id },
      limit: 3,
    }),
  );

  tap();

  return {
    correlation_id,
    steps,
    recommendations_count: Array.isArray(recs) ? recs.length : 0,
    observed_event_categories: Array.from(observed).sort(),
    duration_ms: Date.now() - started,
  };
}
