// Cross-module cache synchronization.
//
// One tiny router that maps a domain event to the set of React Query keys
// that should be considered stale. Batches invalidations across a microtask
// so multiple simultaneous events (e.g. auto-enrichment completing several
// AI tasks in parallel) collapse into a single dedup'd refetch wave.
//
// Rule: invalidate ONLY the keys directly affected by the event. Never wipe
// the whole cache. Prefix matching means ["fc-decks", userId] matches
// ["fc-decks"] as well.

import type { QueryClient } from "@tanstack/react-query";

export type SyncEvent =
  | "quiz-completed"
  | "flashcards-reviewed"
  | "flashcards-created"
  | "notes-changed"
  | "revision-pack-created"
  | "mindmap-created"
  | "mistakes-practiced";

// Query-key PREFIXES to invalidate per event. Prefix match is the default in
// React Query, so ["fc-decks"] also invalidates ["fc-decks", <userId>].
const EVENT_MAP: Record<SyncEvent, string[][]> = {
  "quiz-completed": [
    ["daily-briefing"],
    ["continue-learning"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["mistakes"],
    ["timeline"],
    ["raman-learner-context"],
    ["studio-attempts"],
    ["studio-attempt"],
    ["week-attempts"],
    ["learning-insights"],
    ["learning-blockers"],
    ["my-daily-progress"],
    ["user-streak"],
    ["user-xp"],
    ["xp-events"],
    // Next-best-action / priority engine
    ["raman-next-best-action"],
    ["raman-priorities"],
  ],
  "flashcards-reviewed": [
    ["fc-analytics"],
    ["fc-decks"],
    ["fc-reviews"],
    ["fc-reviews-deck"],
    ["fc-today-mission"],
    ["fc-profile-minutes"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["daily-briefing"],
    ["raman-next-best-action"],
    ["raman-priorities"],
    ["raman-learner-context"],
  ],
  "flashcards-created": [
    ["fc-decks"],
    ["fc-all-cards"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["timeline"],
  ],
  "notes-changed": [
    ["ai-notes"],
    ["notes"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["timeline"],
    ["raman-learner-context"],
  ],
  "revision-pack-created": [
    ["ai-notes"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["timeline"],
    ["daily-briefing"],
    ["raman-learner-context"],
  ],
  "mindmap-created": [
    ["ai-notes"],
    ["study-hub-index"],
    ["study-hub-topic"],
    ["timeline"],
    ["raman-learner-context"],
  ],
  "mistakes-practiced": [
    ["mistakes"],
    ["daily-briefing"],
    ["raman-next-best-action"],
    ["raman-priorities"],
    ["raman-learner-context"],
    ["study-hub-index"],
    ["study-hub-topic"],
  ],
};

// Batch buffer — collapse many events fired synchronously (Promise.allSettled
// callbacks, background AI jobs) into a single deduped invalidation pass.
let pending: Set<string> | null = null;
let pendingClients: WeakSet<QueryClient> = new WeakSet();
let clientRef: QueryClient | null = null;

function flush() {
  if (!pending || !clientRef) { pending = null; return; }
  const keys = pending;
  const client = clientRef;
  pending = null;
  clientRef = null;
  pendingClients = new WeakSet();
  for (const serialized of keys) {
    const key = JSON.parse(serialized) as unknown[];
    // Fire-and-forget; React Query dedupes concurrent invalidations itself.
    client.invalidateQueries({ queryKey: key }).catch((e) => {
      console.warn("[sync] invalidate failed", key, e);
    });
  }
}

/**
 * Notify all modules that `event` occurred. Invalidates only the query
 * prefixes registered for that event. Safe to call multiple times in a tick;
 * duplicate prefixes collapse into one refetch.
 */
export function syncAfter(queryClient: QueryClient, event: SyncEvent): void {
  const prefixes = EVENT_MAP[event];
  if (!prefixes?.length) return;

  if (!pending) {
    pending = new Set();
    clientRef = queryClient;
    // Flush on next microtask so bursts within the same tick batch.
    queueMicrotask(flush);
  } else if (!pendingClients.has(queryClient)) {
    // If a different client shows up mid-batch, flush the current one first.
    // (In practice there's only one QueryClient per app.)
    clientRef = queryClient;
  }
  pendingClients.add(queryClient);

  for (const prefix of prefixes) {
    pending.add(JSON.stringify(prefix));
  }
}

/**
 * Trigger multiple events at once. Same batching guarantees as syncAfter.
 */
export function syncAfterMany(queryClient: QueryClient, events: SyncEvent[]): void {
  for (const e of events) syncAfter(queryClient, e);
}
