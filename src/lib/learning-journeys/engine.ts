/**
 * Journey Engine — start, resume, advance, pause, complete, abandon,
 * adapt. Delegates every capability launch to the Learning Orchestrator;
 * never launches directly.
 */

import {
  launchCapability,
  type LearningLaunchPayload,
  type LearningLaunchSource,
} from "@/lib/learning-capabilities";
import type {
  JourneyInstance,
  JourneyStep,
  JourneyStepProgress,
} from "./types";
import { saveJourney, getActiveJourney } from "./memory";
import { JOURNEY_EVENTS, publishJourneyEvent } from "./events";
import { adaptJourney, type AdaptationSignals } from "./adaptation";

function nowIso(): string { return new Date().toISOString(); }

function firstPendingIndex(progress: JourneyStepProgress[]): number {
  return progress.findIndex((p) => p.status === "pending" || p.status === "active");
}

function buildPayload(step: JourneyStep, j: JourneyInstance): LearningLaunchPayload {
  const source: LearningLaunchSource = step.payload.source ?? j.source ?? "recommendation";
  return {
    ...step.payload,
    source,
    capability: step.payload.capability ?? step.capability,
    intent: step.payload.intent ?? step.intent,
    context: { ...(j.context ?? {}), ...(step.payload.context ?? {}) },
    sessionId: j.id,
    recommendationId: `${j.id}:${step.id}`,
    metadata: { ...(step.payload.metadata ?? {}), journeyId: j.id, journeyStepId: step.id },
  };
}

export function markGenerated(j: JourneyInstance): JourneyInstance {
  const g: JourneyInstance = { ...j, status: "generated", createdAt: j.createdAt ?? nowIso() };
  saveJourney(g);
  publishJourneyEvent(JOURNEY_EVENTS.Generated, g);
  return g;
}

export async function startJourney(j: JourneyInstance): Promise<JourneyInstance> {
  const active: JourneyInstance = {
    ...j,
    status: "active",
    startedAt: nowIso(),
    currentStepIndex: Math.max(0, firstPendingIndex(j.progress)),
  };
  const step = active.steps[active.currentStepIndex];
  if (step) {
    active.progress = active.progress.map((p) =>
      p.stepId === step.id ? { ...p, status: "active", startedAt: nowIso() } : p,
    );
    await launchCapability(buildPayload(step, active));
    publishJourneyEvent(JOURNEY_EVENTS.StepStarted, active, { stepId: step.id });
  }
  saveJourney(active);
  publishJourneyEvent(JOURNEY_EVENTS.Started, active);
  return active;
}

export function pauseJourney(j: JourneyInstance): JourneyInstance {
  const paused: JourneyInstance = { ...j, status: "paused", pausedAt: nowIso() };
  saveJourney(paused);
  publishJourneyEvent(JOURNEY_EVENTS.Paused, paused);
  return paused;
}

export async function resumeJourney(j: JourneyInstance): Promise<JourneyInstance> {
  return startJourney({ ...j, status: "active", pausedAt: undefined });
}

export async function completeStep(
  j: JourneyInstance,
  stepId: string,
  outcome?: JourneyStepProgress["outcome"],
): Promise<JourneyInstance> {
  const updated: JourneyInstance = {
    ...j,
    progress: j.progress.map((p) =>
      p.stepId === stepId
        ? { ...p, status: "completed", endedAt: nowIso(), outcome: outcome ?? p.outcome }
        : p,
    ),
  };
  publishJourneyEvent(JOURNEY_EVENTS.StepCompleted, updated, { stepId, outcome });
  return advance(updated);
}

export async function skipStep(j: JourneyInstance, stepId: string): Promise<JourneyInstance> {
  const updated: JourneyInstance = {
    ...j,
    progress: j.progress.map((p) => (p.stepId === stepId ? { ...p, status: "skipped" } : p)),
  };
  publishJourneyEvent(JOURNEY_EVENTS.StepSkipped, updated, { stepId });
  return advance(updated);
}

async function advance(j: JourneyInstance): Promise<JourneyInstance> {
  const nextIdx = firstPendingIndex(j.progress);
  if (nextIdx === -1) return completeJourney(j);
  const next = j.steps[nextIdx];
  const advanced: JourneyInstance = {
    ...j,
    currentStepIndex: nextIdx,
    progress: j.progress.map((p) =>
      p.stepId === next.id ? { ...p, status: "active", startedAt: nowIso() } : p,
    ),
  };
  await launchCapability(buildPayload(next, advanced));
  publishJourneyEvent(JOURNEY_EVENTS.StepStarted, advanced, { stepId: next.id });
  saveJourney(advanced);
  return advanced;
}

export function completeJourney(j: JourneyInstance): JourneyInstance {
  const completed: JourneyInstance = {
    ...j,
    status: "completed",
    endedAt: nowIso(),
    minutesSpent: j.steps.reduce((a, s, i) => {
      const p = j.progress[i];
      return p?.status === "completed" ? a + s.estimatedMinutes : a;
    }, 0),
  };
  saveJourney(completed);
  publishJourneyEvent(JOURNEY_EVENTS.Completed, completed);
  return completed;
}

export function abandonJourney(j: JourneyInstance, reason?: string): JourneyInstance {
  const abandoned: JourneyInstance = { ...j, status: "abandoned", endedAt: nowIso() };
  saveJourney(abandoned);
  publishJourneyEvent(JOURNEY_EVENTS.Abandoned, abandoned, { reason });
  return abandoned;
}

export function applyAdaptation(
  j: JourneyInstance,
  signals: AdaptationSignals,
): JourneyInstance {
  const result = adaptJourney(j, signals);
  if (!result.changed) return j;
  saveJourney(result.updated);
  publishJourneyEvent(JOURNEY_EVENTS.Adapted, result.updated, { reasons: result.reasons });
  return result.updated;
}

/** Convenience: return the user's active journey, or null. */
export function currentJourney(userId: string): JourneyInstance | null {
  return getActiveJourney(userId);
}
