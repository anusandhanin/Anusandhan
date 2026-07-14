/**
 * Journey lifecycle events — piggyback on the LCR capability event bus.
 */

import { publishCapabilityEvent } from "@/lib/learning-capabilities";
import type { JourneyInstance } from "./types";

export const JOURNEY_EVENTS = {
  Generated: "journey.generated",
  Started: "journey.started",
  Paused: "journey.paused",
  Resumed: "journey.resumed",
  Adapted: "journey.adapted",
  Replanned: "journey.replanned",
  StepStarted: "journey.step.started",
  StepCompleted: "journey.step.completed",
  StepSkipped: "journey.step.skipped",
  Completed: "journey.completed",
  Abandoned: "journey.abandoned",
} as const;

export type JourneyEventName = (typeof JOURNEY_EVENTS)[keyof typeof JOURNEY_EVENTS];

export function publishJourneyEvent(
  name: JourneyEventName,
  journey: JourneyInstance,
  metadata?: Record<string, unknown>,
): void {
  publishCapabilityEvent({
    name: name as unknown as never,
    capability: "learning-journey" as never,
    at: new Date().toISOString(),
    metadata: {
      journeyId: journey.id,
      definitionId: journey.definitionId,
      status: journey.status,
      currentStep: journey.currentStepIndex,
      ...(metadata ?? {}),
    },
  });
}
