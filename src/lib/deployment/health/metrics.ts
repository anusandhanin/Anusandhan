export interface MetricsSnapshot {
  latencyP50Ms: number;
  latencyP95Ms: number;
  cpuPct: number;
  memoryPct: number;
  tokenUsage: number;
  dbAvgMs: number;
  workflowAvgMs: number;
  cacheHitRatio: number;
  providerAvgMs: number;
}

const buf: MetricsSnapshot[] = [];
export function recordMetrics(s: MetricsSnapshot) { buf.push(s); if (buf.length > 1000) buf.shift(); }
export function getMetrics(): MetricsSnapshot | null { return buf.at(-1) ?? null; }
export function metricsHistory(): MetricsSnapshot[] { return [...buf]; }
