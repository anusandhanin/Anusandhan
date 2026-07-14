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
      type: input.kind,
      surface: "mock-tests",
      metadata: {
        attemptId: input.attemptId,
        testId: input.testId,
        source: input.payload?.source,
        mode: input.payload?.mode,
        scope: input.payload?.scope,
        ...input.payload?.metadata,
        ...input.extra,
      },
    } as any);
  } catch {
    /* silent */
  }
}
