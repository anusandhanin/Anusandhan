import type { Check, CheckContext } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const cacheCheck: Check = {
  id: "check.cache",
  name: "Cache Validation",
  category: "cache",
  async run(ctx: CheckContext) {
    if (!ctx.probes.cache) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const c = await ctx.probes.cache();
    const findings = [];
    const flags: Array<[keyof typeof c, string]> = [
      ["redisOk", "Redis"],
      ["memoryOk", "Memory cache"],
      ["vectorOk", "Vector cache"],
      ["embeddingOk", "Embedding cache"],
      ["aiResponseOk", "AI response cache"],
      ["invalidationOk", "Invalidation"],
      ["expirationOk", "Expiration"],
      ["warmupOk", "Warmup"],
      ["evictionOk", "Eviction"],
      ["consistencyOk", "Consistency"],
    ];
    for (const [key, label] of flags) {
      if (!c[key]) findings.push(finding(`cache.${String(key)}`, "medium", `${label} not verified`));
    }
    if (c.hitRate < 0.4) findings.push(finding("cache.hitrate", "medium", `Hit rate ${(c.hitRate * 100).toFixed(1)}%`));
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, startedAt });
  },
};
