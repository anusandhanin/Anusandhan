import type { SyncMetrics } from "./types";

export class MetricsCollector {
  private metrics: SyncMetrics = {
    syncsStarted: 0,
    syncsCompleted: 0,
    syncsFailed: 0,
    changesDetected: 0,
    changesApproved: 0,
    changesRejected: 0,
    rollbacks: 0,
    avgApprovalMs: 0,
    embeddingUpdates: 0,
    kgUpdates: 0,
    indexUpdates: 0,
  };
  private approvalSamples: number[] = [];

  inc<K extends keyof SyncMetrics>(key: K, by = 1) {
    (this.metrics[key] as number) = (this.metrics[key] as number) + by;
  }

  recordApproval(ms: number) {
    this.approvalSamples.push(ms);
    this.metrics.avgApprovalMs =
      this.approvalSamples.reduce((a, b) => a + b, 0) / this.approvalSamples.length;
  }

  snapshot(): SyncMetrics {
    return { ...this.metrics };
  }
}
