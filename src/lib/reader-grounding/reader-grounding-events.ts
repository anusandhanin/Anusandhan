/**
 * Reader Grounding — event helpers.
 *
 * Thin wrapper around `publishReaderPlatformEvent` that adds a handful of
 * grounding-specific event names. Kept additive so the canonical
 * `READER_EVENTS` catalog in `reader-platform` stays untouched.
 */

import { publishReaderPlatformEvent } from "@/lib/reader-platform/reader-events";
import type { ReaderEventName } from "@/lib/reader-platform/reader-event-types";

export const READER_GROUNDING_EVENTS = {
  Started: "reader.grounding.started",
  Completed: "reader.grounding.completed",
  RetrievalCompleted: "reader.retrieval.completed",
  ContextExpanded: "reader.context.expanded",
  RankingCompleted: "reader.ranking.completed",
  Failed: "reader.grounding.failed",
} as const;

export type ReaderGroundingEventName =
  (typeof READER_GROUNDING_EVENTS)[keyof typeof READER_GROUNDING_EVENTS];

export function emitGroundingEvent(input: {
  user_id: string;
  name: ReaderGroundingEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}) {
  // Cast: grounding names are additive and not yet in the canonical enum.
  return publishReaderPlatformEvent({
    user_id: input.user_id,
    name: input.name as unknown as ReaderEventName,
    correlation_id: input.correlation_id,
    payload: input.payload,
  });
}
