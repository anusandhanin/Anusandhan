/**
 * Learning-event helper for Mock Tests. Wraps the existing
 * `recordLearningEvent` writer so every entry point emits consistently
 * shaped events into the single Learning Journey pipeline.
 *
 * No new tables, no new analytics — just a typed façade.
 */

import { recordLearningEvent } from "@/lib/learning-engine";
import type { MockLaunchPayload } from "./launch-contract";

export type MockLearningEventKind =
  | "mock_started"
  | "mock_resumed"
  | "mock_completed"
  | "mock_full_length_completed"
  | "mock_weak_area_practice"
  | "mock_adaptive_practice"
  | "mock_revision_test";

export interface MockLearningEventInput {
  kind: MockLearningEventKind;
  attemptId?: string;
  testId?: string;
  payload?: MockLaunchPayload;
  extra?: Record<string, unknown>;
}

/** Fire-and-forget — never blocks or throws. */
export function emitMockLearningEvent(input: MockLearningEventInput): void {
  try {
    void recordLearningEvent({
      event_type: input.kind,
      source: "mock-tests",
      subject: input.payload?.metadata?.subject,
      topic: input.payload?.metadata?.topic ?? input.payload?.metadata?.chapter,
      metadata: {
        attempt_id: input.attemptId,
        test_id: input.testId,
        launch_source: input.payload?.source,
        launch_mode: input.payload?.mode,
        launch_scope: input.payload?.scope,
        ...input.payload?.metadata,
        ...input.extra,
      },
    });
  } catch {
    /* silent */
  }
}
