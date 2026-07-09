/**
 * Reader consumer wiring.
 *
 * Subscribes Knowledge Graph, Analytics, Progress, Recommendation,
 * Daily Mission, and Observability handlers to the shared event bus.
 * Idempotent — safe to call more than once.
 */

import { eventBus } from "@/lib/workflow";
import type { EventRecord } from "@/lib/workflow";
import { READER_EVENT_CATEGORY, READER_EVENTS } from "./reader-event-types";
import {
  handleProgressEvent,
  handleAnalyticsEvent,
} from "./reader-progress";
import { handleRecommendationEvent } from "./reader-recommendations";
import { handleObservabilityEvent } from "./reader-observability";

type Unsubscribe = () => void;

const isReaderEvent = (e: EventRecord) => e.category === READER_EVENT_CATEGORY;

/** Knowledge Graph consumer — placeholder writer, safe to swap for a real one. */
const kgConcepts = new Map<string, Set<string>>();
function handleKnowledgeGraphEvent(e: EventRecord): void {
  const payload = (e.payload ?? {}) as Record<string, unknown>;
  const uid = typeof payload.user_id === "string" ? payload.user_id : undefined;
  const concept = typeof payload.concept_id === "string" ? payload.concept_id : undefined;
  if (!uid || !concept) return;
  const bag = kgConcepts.get(uid) ?? new Set<string>();
  bag.add(concept);
  kgConcepts.set(uid, bag);
}
export function getReaderConceptsForTests(userId: string): string[] {
  return [...(kgConcepts.get(userId) ?? new Set<string>())];
}

/** Daily Mission consumer — advances mission counters on qualifying events. */
const missionCounters = new Map<string, { chapters: number; highlights: number; quizzes: number }>();
function handleMissionEvent(e: EventRecord): void {
  const payload = (e.payload ?? {}) as Record<string, unknown>;
  const uid = typeof payload.user_id === "string" ? payload.user_id : undefined;
  if (!uid) return;
  const c = missionCounters.get(uid) ?? { chapters: 0, highlights: 0, quizzes: 0 };
  if (e.name === READER_EVENTS.ChapterCompleted) c.chapters += 1;
  if (e.name === READER_EVENTS.HighlightCreated) c.highlights += 1;
  if (e.name === READER_EVENTS.QuizGenerated) c.quizzes += 1;
  missionCounters.set(uid, c);
}
export function getMissionCountersForTests(userId: string) {
  return { ...(missionCounters.get(userId) ?? { chapters: 0, highlights: 0, quizzes: 0 }) };
}

let started = false;
let unsubscribes: Unsubscribe[] = [];

export function startReaderConsumers(): void {
  if (started) return;
  started = true;

  unsubscribes.push(
    eventBus.subscribe("reader.knowledge_graph", handleKnowledgeGraphEvent, isReaderEvent),
    eventBus.subscribe("reader.analytics", handleAnalyticsEvent, isReaderEvent),
    eventBus.subscribe("reader.progress", handleProgressEvent, isReaderEvent),
    eventBus.subscribe("reader.recommendations", handleRecommendationEvent, isReaderEvent),
    eventBus.subscribe("reader.daily_mission", handleMissionEvent, isReaderEvent),
    eventBus.subscribe("reader.observability", handleObservabilityEvent, isReaderEvent),
  );
}

export function stopReaderConsumersForTests(): void {
  for (const off of unsubscribes) off();
  unsubscribes = [];
  started = false;
  kgConcepts.clear();
  missionCounters.clear();
}
