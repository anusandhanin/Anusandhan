import { DEFAULT_CHECKS } from "./checklist";
import { certificate } from "./report";
import { scoreResults } from "./score";
import type { BetaConfig, BetaReport, Check, CheckContext, CheckResult, Probes } from "./types";

export interface RunnerOptions {
  env?: CheckContext["env"];
  probes: Probes;
  config?: BetaConfig;
  checks?: Check[];
  concurrency?: number;
  onCheckStart?: (check: Check) => void;
  onCheckComplete?: (result: CheckResult) => void;
}

async function pMap<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.max(1, limit) }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  });
  await Promise.all(workers);
  return out;
}

export class BetaRunner {
  constructor(private opts: RunnerOptions) {}

  async run(): Promise<BetaReport> {
    const cfg = this.opts.config ?? {};
    const ctx: CheckContext = {
      now: Date.now(),
      env: this.opts.env ?? "staging",
      probes: this.opts.probes,
      config: cfg,
    };
    const checks = this.opts.checks ?? DEFAULT_CHECKS;
    const results = await pMap(checks, this.opts.concurrency ?? 4, async (check) => {
      this.opts.onCheckStart?.(check);
      const result = await check.run(ctx);
      this.opts.onCheckComplete?.(result);
      return result;
    });

    const scoring = scoreResults(results, cfg);
    const reasons: string[] = [];
    const gatesTriggered = new Set<string>();
    const minOverall = cfg.minOverallScore ?? 0.9;
    const minCategory = cfg.minCategoryScore ?? 0.8;

    for (const r of results) {
      const critical = r.findings.filter((f) => f.severity === "critical");
      if (critical.length && (cfg.blockOnCritical ?? true)) {
        for (const f of critical) reasons.push(`[${r.category}] ${f.message}`);
        for (const g of r.gates ?? []) gatesTriggered.add(g);
      }
      if (r.status === "fail") {
        for (const g of r.gates ?? []) gatesTriggered.add(g);
      }
    }
    for (const [cat, score] of Object.entries(scoring.byCategory)) {
      if (score < minCategory) reasons.push(`Category ${cat} below threshold: ${(score * 100).toFixed(1)}%`);
    }
    if (scoring.overall < minOverall)
      reasons.push(`Overall score ${(scoring.overall * 100).toFixed(1)}% below ${(minOverall * 100).toFixed(0)}%`);

    const status: BetaReport["status"] = reasons.length ? "BLOCKED" : "PASS";
    const report: BetaReport = {
      ranAt: Date.now(),
      env: ctx.env,
      overallScore: scoring.overall,
      status,
      categoryScores: scoring.byCategory,
      results,
      reasons,
      gatesTriggered: [...gatesTriggered],
    };
    report.certificate = certificate(report);
    return report;
  }
}
