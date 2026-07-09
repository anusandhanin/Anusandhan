/**
 * Signal Wiring (P2)
 *
 * Bridges independent event producers into their downstream consumers via
 * the shared workflow event bus. Additive: producers keep publishing to
 * the bus; this module subscribes and forwards derived signals — no
 * producer or consumer needs to know the other exists.
 *
 * Flows wired:
 *   Reader                → Learning Intelligence (insight seed)
 *   Learning Intelligence → Study Session (adaptation nudge)
 *   Study Session         → Daily Mission (progress tick)
 *   Practice / Flashcards / Notes / Mocks → Learning Intelligence
 *
 * Idempotent: safe to call `initializeSignalWiring()` many times; only
 * the first call installs subscriptions.
 */
import { eventBus } from "@/lib/workflow";
import type { EventRecord } from "@/lib/workflow";
import { publishLearningEvent, LEARNING_EVENTS } from "@/lib/learning-intelligence/learning-events";
import { publishSessionEvent, SESSION_EVENTS } from "@/lib/study-session/session-events";

let installed = false;
const unsubscribers: Array<() => void> = [];

function userIdOf(e: EventRecord): string | undefined {
  const p = e.payload as Record<string, unknown> | undefined;
  const uid = p?.user_id;
  return typeof uid === "string" ? uid : undefined;
}

const READER_LEARNING_TRIGGERS = new Set<string>([
  "reader.chapter.completed",
  "reader.paragraph.read",
  "reader.highlight.created",
  "reader.summary.generated",
  "reader.flashcards.generated",
  "reader.quiz.generated",
  "reader.note.created",
]);

const PRACTICE_LIKE_CATEGORIES = new Set<string>([
  "practice",
  "flashcards",
  "smart-notes",
  "ai-notes",
  "mock-exam",
  "revision",
  "spaced-repetition",
]);

export function initializeSignalWiring(): void {
  if (installed) return;
  installed = true;

  // Reader → LI
  unsubscribers.push(
    eventBus.subscribe(
      "signal-wiring:reader→li",
      (e) => {
        if (!READER_LEARNING_TRIGGERS.has(e.name)) return;
        const uid = userIdOf(e);
        if (!uid) return;
        publishLearningEvent({
          user_id: uid,
          name: LEARNING_EVENTS.InsightGenerated,
          correlation_id: e.correlation_id,
          payload: {
            source: "reader",
            source_event: e.name,
            chapter_id: (e.payload as Record<string, unknown>)?.chapter_id ?? null,
            concept_id: (e.payload as Record<string, unknown>)?.concept_id ?? null,
          },
        });
      },
      (e) => e.category === "reader",
    ),
  );

  // Practice / Flashcards / Notes / Mocks → LI
  unsubscribers.push(
    eventBus.subscribe(
      "signal-wiring:practice→li",
      (e) => {
        if (!PRACTICE_LIKE_CATEGORIES.has(e.category)) return;
        const uid = userIdOf(e);
        if (!uid) return;
        publishLearningEvent({
          user_id: uid,
          name: LEARNING_EVENTS.InsightGenerated,
          correlation_id: e.correlation_id,
          payload: {
            source: e.category,
            source_event: e.name,
            ...(e.payload as Record<string, unknown>),
          },
        });
      },
    ),
  );

  // LI → Session (adaptation hint)
  unsubscribers.push(
    eventBus.subscribe(
      "signal-wiring:li→session",
      (e) => {
        if (
          e.name !== LEARNING_EVENTS.PriorityChanged &&
          e.name !== LEARNING_EVENTS.RecommendationGenerated
        ) {
          return;
        }
        const uid = userIdOf(e);
        if (!uid) return;
        publishSessionEvent({
          user_id: uid,
          name: SESSION_EVENTS.Adapted,
          correlation_id: e.correlation_id,
          payload: {
            reason: e.name,
            hint: e.payload,
          },
        });
      },
      (e) => e.category === "learning-intelligence",
    ),
  );

  // Session → Mission (progress tick via bus rebroadcast)
  unsubscribers.push(
    eventBus.subscribe(
      "signal-wiring:session→mission",
      (e) => {
        if (
          e.name !== SESSION_EVENTS.StepCompleted &&
          e.name !== SESSION_EVENTS.Completed
        ) {
          return;
        }
        const uid = userIdOf(e);
        if (!uid) return;
        void eventBus
          .publish({
            id: `mission_tick_${e.id}`,
            correlation_id: e.correlation_id,
            timestamp: new Date().toISOString(),
            category: "daily-mission",
            name: "mission.progress.tick",
            producer: "signal-wiring",
            payload: {
              user_id: uid,
              from_event: e.name,
              minutes: (e.payload as Record<string, unknown>)?.minutes ?? null,
            },
            metadata: { forwarded_from: e.id },
            version: "1.0.0",
            status: "pending",
            priority: "normal",
            retry_count: 0,
          })
          .catch(() => {});
      },
      (e) => e.category === "study-session",
    ),
  );
}

export function teardownSignalWiring(): void {
  while (unsubscribers.length) {
    const u = unsubscribers.pop();
    try {
      u?.();
    } catch {
      // ignore
    }
  }
  installed = false;
}

export function isSignalWiringInstalled(): boolean {
  return installed;
}
