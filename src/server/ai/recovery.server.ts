// Recovery metrics + generation state machine. In-memory, per-worker.
// Consumed by the admin dashboard via /api/ai/health.

import { safeLog } from "./errors.server";

export type GenState =
  | "queued" | "started" | "streaming" | "paused" | "recovering"
  | "continuing" | "validating" | "repairing" | "completed" | "failed";

type Metrics = {
  streamReconnects: number;
  streamRecoveries: number;
  partialContinuations: number;
  successfulRepairs: number;
  failedRepairs: number;
  repairedSections: number;
  repairLatencySumMs: number;
  repairLatencyCount: number;
  mergeOperations: number;
  validationPasses: number;
};

const M: Metrics = {
  streamReconnects: 0, streamRecoveries: 0, partialContinuations: 0,
  successfulRepairs: 0, failedRepairs: 0, repairedSections: 0,
  repairLatencySumMs: 0, repairLatencyCount: 0,
  mergeOperations: 0, validationPasses: 0,
};

export function recordReconnect() { M.streamReconnects += 1; }
export function recordRecovery() { M.streamRecoveries += 1; }
export function recordContinuation() { M.partialContinuations += 1; }
export function recordMerge() { M.mergeOperations += 1; }
export function recordValidationPass() { M.validationPasses += 1; }
export function recordRepair(sections: number, latencyMs: number, ok: boolean) {
  if (ok) M.successfulRepairs += 1; else M.failedRepairs += 1;
  M.repairedSections += sections;
  M.repairLatencySumMs += latencyMs;
  M.repairLatencyCount += 1;
}

export function getRecoverySnapshot() {
  const avg = M.repairLatencyCount ? Math.round(M.repairLatencySumMs / M.repairLatencyCount) : 0;
  return { ...M, averageRepairLatencyMs: avg };
}

/** Track state transitions for a single generation trace (developer-only). */
export type GenTrace = {
  traceId: string;
  state: GenState;
  events: Array<{ at: number; state: GenState; note?: string }>;
  interruptions: number;
  continuationAttempts: number;
  repairCount: number;
  repairedSections: string[];
  qualityScore?: number;
};

const TRACES = new Map<string, GenTrace>();
const TRACE_TTL_MS = 15 * 60 * 1000;
const TRACE_CAP = 500;

export function beginTrace(traceId: string): GenTrace {
  const t: GenTrace = {
    traceId, state: "queued", events: [{ at: Date.now(), state: "queued" }],
    interruptions: 0, continuationAttempts: 0, repairCount: 0, repairedSections: [],
  };
  TRACES.set(traceId, t);
  if (TRACES.size > TRACE_CAP) {
    const cutoff = Date.now() - TRACE_TTL_MS;
    for (const [k, v] of TRACES) {
      if ((v.events[0]?.at ?? 0) < cutoff) TRACES.delete(k);
      if (TRACES.size <= TRACE_CAP) break;
    }
  }
  return t;
}

export function transition(traceId: string, state: GenState, note?: string) {
  const t = TRACES.get(traceId);
  if (!t) return;
  t.state = state;
  t.events.push({ at: Date.now(), state, note });
  safeLog("gen-state", { traceId, state, note });
}

export function getTrace(traceId: string) { return TRACES.get(traceId); }
export function listRecentTraces(limit = 50) {
  return Array.from(TRACES.values())
    .sort((a, b) => (b.events[0]?.at ?? 0) - (a.events[0]?.at ?? 0))
    .slice(0, limit);
}
