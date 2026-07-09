export interface KGMetricsSnapshot {
  documentsImported: number;
  chunksCreated: number;
  nodesGenerated: number;
  relationsGenerated: number;
  embeddingsCreated: number;
  extractionLatencyMs: number[];
  searchLatencyMs: number[];
  failures: number;
  retries: number;
  aiCostUsd: number;
  tokensUsed: number;
  providerStats: Record<string, { calls: number; failures: number; avgMs: number }>;
}

export class KGMetrics {
  private snap: KGMetricsSnapshot = {
    documentsImported: 0, chunksCreated: 0, nodesGenerated: 0, relationsGenerated: 0,
    embeddingsCreated: 0, extractionLatencyMs: [], searchLatencyMs: [],
    failures: 0, retries: 0, aiCostUsd: 0, tokensUsed: 0, providerStats: {},
  };
  incr<K extends keyof KGMetricsSnapshot>(key: K, by = 1) {
    const cur = this.snap[key];
    if (typeof cur === "number") (this.snap[key] as unknown as number) = cur + by;
  }
  recordExtractionMs(ms: number) { this.snap.extractionLatencyMs.push(ms); if (this.snap.extractionLatencyMs.length > 1000) this.snap.extractionLatencyMs.shift(); }
  recordSearchMs(ms: number) { this.snap.searchLatencyMs.push(ms); if (this.snap.searchLatencyMs.length > 1000) this.snap.searchLatencyMs.shift(); }
  recordProvider(name: string, ms: number, failed = false) {
    const cur = this.snap.providerStats[name] ?? { calls: 0, failures: 0, avgMs: 0 };
    const nextCalls = cur.calls + 1;
    cur.avgMs = (cur.avgMs * cur.calls + ms) / nextCalls;
    cur.calls = nextCalls;
    if (failed) cur.failures++;
    this.snap.providerStats[name] = cur;
  }
  recordCost(usd: number, tokens: number) { this.snap.aiCostUsd += usd; this.snap.tokensUsed += tokens; }
  get(): KGMetricsSnapshot { return this.snap; }
}
