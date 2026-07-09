import { BetaRunner, type RunnerOptions } from "./runner";
import type { BetaReport, CheckResult } from "./types";

export interface DashboardData {
  overallScore: number;
  status: BetaReport["status"];
  categoryScores: BetaReport["categoryScores"];
  passCount: number;
  warnCount: number;
  failCount: number;
  skippedCount: number;
  blockers: string[];
  gatesTriggered: string[];
  results: CheckResult[];
}

export function toDashboard(report: BetaReport): DashboardData {
  return {
    overallScore: report.overallScore,
    status: report.status,
    categoryScores: report.categoryScores,
    passCount: report.results.filter((r) => r.status === "pass").length,
    warnCount: report.results.filter((r) => r.status === "warn").length,
    failCount: report.results.filter((r) => r.status === "fail").length,
    skippedCount: report.results.filter((r) => r.status === "skipped").length,
    blockers: report.reasons,
    gatesTriggered: report.gatesTriggered,
    results: report.results,
  };
}

/**
 * High-level façade. Instantiate with the probes wired to real subsystems
 * (or mocks in CI/tests) and call `certify()` before every deployment.
 */
export class BetaReadinessEngine {
  constructor(private opts: RunnerOptions) {}

  async certify(): Promise<BetaReport> {
    return new BetaRunner(this.opts).run();
  }

  async dashboard(): Promise<DashboardData> {
    return toDashboard(await this.certify());
  }
}

let singleton: BetaReadinessEngine | undefined;
export function createBetaEngine(opts: RunnerOptions): BetaReadinessEngine {
  return new BetaReadinessEngine(opts);
}
export function getBetaEngine(opts?: RunnerOptions): BetaReadinessEngine {
  if (!singleton) {
    if (!opts) throw new Error("getBetaEngine: first call must provide RunnerOptions with probes");
    singleton = new BetaReadinessEngine(opts);
  }
  return singleton;
}
