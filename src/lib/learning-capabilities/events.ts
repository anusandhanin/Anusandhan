/**
 * Capability event pipeline. Wraps the existing event bus so the LCR
 * does not introduce a parallel eventing system.
 */

import { publish } from "@/integrations/events";
import type { CapabilityId } from "./capability";
import type { CapabilityEventName } from "./lifecycle";
import type { LearningIntent } from "./intents";

export interface CapabilityEvent {
  name: CapabilityEventName | string;
  capability: CapabilityId;
  intent?: LearningIntent;
  source?: string;
  at: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export function publishCapabilityEvent(evt: CapabilityEvent): void {
  try {
    // Best-effort — never let telemetry crash the caller.
    (publish as unknown as (name: string, payload: unknown) => void)(
      evt.name,
      evt,
    );
  } catch {
    /* swallow */
  }
}
