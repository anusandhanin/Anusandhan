/**
 * Learning State — orchestration facade.
 *
 * Holds the current LearningSignals + LearningProfile per user, exposes
 * `ingest` / `snapshot` / `strategy`, and emits workflow events on
 * meaningful changes. Storage-agnostic — swap the in-memory map for a
 * DB adapter in a future slice without touching consumers.
 */

import { emptySignals, mergeSignals, type LearningSignals } from "./learning-signals";
import { buildProfile, type LearningProfile } from "./learning-profile";
import { buildDailyStrategy, type DailyStrategy } from "./learning-strategy";
import { recommendNextActions, type NextAction } from "./learning-recommendations";
import { generateInsights, type LearningInsight } from "./learning-insights";
import { publishLearningEvent, LEARNING_EVENTS } from "./learning-events";

type Slot = { signals: LearningSignals; profile: LearningProfile };

const store = new Map<string, Slot>();

function slotFor(user_id: string): Slot {
  let slot = store.get(user_id);
  if (!slot) {
    const signals = emptySignals(user_id);
    slot = { signals, profile: buildProfile(signals) };
    store.set(user_id, slot);
  }
  return slot;
}

function significantProfileChange(a: LearningProfile, b: LearningProfile): boolean {
  return Math.abs(a.confidence - b.confidence) > 0.05
    || Math.abs(a.exam_readiness - b.exam_readiness) > 0.05
    || a.weak_concepts.length !== b.weak_concepts.length
    || a.forgotten_concepts.length !== b.forgotten_concepts.length;
}

export function ingestSignals(user_id: string, patch: Partial<LearningSignals>): LearningProfile {
  const slot = slotFor(user_id);
  const nextSignals = mergeSignals(slot.signals, patch);
  const nextProfile = buildProfile(nextSignals, slot.profile);
  const changed = significantProfileChange(slot.profile, nextProfile);
  store.set(user_id, { signals: nextSignals, profile: nextProfile });
  if (changed) {
    publishLearningEvent({
      user_id, name: LEARNING_EVENTS.ProfileUpdated,
      payload: {
        confidence: nextProfile.confidence,
        exam_readiness: nextProfile.exam_readiness,
        weak_count: nextProfile.weak_concepts.length,
        forgotten_count: nextProfile.forgotten_concepts.length,
      },
    });
    publishLearningEvent({
      user_id, name: LEARNING_EVENTS.PriorityChanged,
      payload: { reason: "profile drift" },
    });
  }
  return nextProfile;
}

export function getSignals(user_id: string): LearningSignals { return slotFor(user_id).signals; }
export function getProfile(user_id: string): LearningProfile { return slotFor(user_id).profile; }

export function nextActions(user_id: string, limit = 5): NextAction[] {
  const slot = slotFor(user_id);
  const actions = recommendNextActions(slot.signals, slot.profile, limit);
  if (actions.length) {
    publishLearningEvent({
      user_id, name: LEARNING_EVENTS.NextActionGenerated,
      payload: { top: actions[0].kind, count: actions.length },
    });
    publishLearningEvent({
      user_id, name: LEARNING_EVENTS.RecommendationGenerated,
      payload: { count: actions.length },
    });
  }
  return actions;
}

export function insights(user_id: string): LearningInsight[] {
  const slot = slotFor(user_id);
  const list = generateInsights(slot.signals, slot.profile);
  if (list.length) {
    publishLearningEvent({
      user_id, name: LEARNING_EVENTS.InsightGenerated,
      payload: { count: list.length, top: list[0].kind },
    });
  }
  return list;
}

export function dailyStrategy(user_id: string, correlation_id?: string): DailyStrategy {
  const slot = slotFor(user_id);
  const strat = buildDailyStrategy({ signals: slot.signals, profile: slot.profile, correlation_id });
  publishLearningEvent({
    user_id, name: LEARNING_EVENTS.NextActionGenerated,
    correlation_id: strat.correlation_id,
    payload: { focus: strat.todays_focus, momentum: strat.momentum },
  });
  return strat;
}

export function _resetLearningStateForTests(): void { store.clear(); }
