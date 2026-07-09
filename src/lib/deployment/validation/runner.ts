import type { CheckResult, Probe, ValidationReport, CheckStatus } from "../types";

export async function runProbes(category: string, probes: Probe[]): Promise<ValidationReport> {
  const startedAt = new Date().toISOString();
  const checks: CheckResult[] = [];
  for (const p of probes) {
    const t0 = Date.now();
    try {
      const res = await p.run();
      checks.push({ ...res, durationMs: res.durationMs ?? Date.now() - t0 });
    } catch (err) {
      checks.push({
        id: p.id,
        name: p.name,
        status: "fail",
        durationMs: Date.now() - t0,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }
  const status: CheckStatus = checks.some((c) => c.status === "fail")
    ? "fail"
    : checks.some((c) => c.status === "warn")
      ? "warn"
      : "pass";
  return { category, status, checks, startedAt, finishedAt: new Date().toISOString() };
}
