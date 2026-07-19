/**
 * Standard cache policies for React Query.
 *
 * Every new query should spread one of these into its options rather than
 * setting ad-hoc staleTime/gcTime values. See docs/react-query-architecture.md.
 */

const MIN = 60_000;

export const cachePolicy = {
  /** Reference data that never changes for a session (enums, config). */
  STATIC:  { staleTime: Infinity, gcTime: 30 * MIN },
  /** Identity, entitlements, prefs — refetch rarely. */
  SESSION: { staleTime: 10 * MIN, gcTime: 30 * MIN },
  /** Per-user counters that can lag ~1 minute (xp, streak, profile row). */
  USER:    { staleTime: 60_000, gcTime: 10 * MIN },
  /** List views that should feel snappy but tolerate 30s staleness. */
  ROUTE:   { staleTime: 30_000, gcTime: 5 * MIN },
  /** Notifications, live counters. */
  LIVE:    { staleTime: 0, gcTime: 2 * MIN },
} as const;

export type CachePolicy = keyof typeof cachePolicy;
