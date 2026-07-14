/**
 * Performance heuristics. Purely advisory — never mutates runtime state.
 * Detects duplicate retrievals, redundant queries, and heavy adapters
 * based on a caller-supplied trace summary.
 */

import type { Finding } from "./types";
import { finding } from "./util";

export interface PerfTraceEntry {
  op: string;                 // "retrieval", "query", "orchestrator", "adapter"
  key: string;                // e.g. concept id, capability id
  durationMs: number;
  bytes?: number;
}

export function analyzePerformance(entries: PerfTraceEntry[]): Finding[] {
  const findings: Finding[] = [];
  const counts = new Map<string, number>();
  const totals = new Map<string, number>();
  for (const e of entries) {
    const k = `${e.op}:${e.key}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
    totals.set(k, (totals.get(k) ?? 0) + e.durationMs);
  }
  for (const [k, c] of counts) {
    if (c >= 3) {
      findings.push(finding("perf.duplicate", "performance", "warn",
        `Repeated operation ${k} (${c}×) — consider caching or batching`));
    }
    const total = totals.get(k) ?? 0;
    if (total > 500) {
      findings.push(finding("perf.hotspot", "performance", "warn",
        `Hotspot ${k}: ${total.toFixed(0)}ms total`));
    }
  }
  return findings;
}
