import type { Check, CheckContext } from "../types";
import { buildResult, finding, nowMs, skipped } from "../util";

export const recoveryCheck: Check = {
  id: "check.recovery",
  name: "Recovery Validation",
  category: "recovery",
  critical: true,
  gates: ["gate.recovery"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.recovery) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const r = await ctx.probes.recovery();
    const findings = [];
    const rq = (v: boolean, id: string, msg: string) =>
      !v && findings.push(finding(id, "high", msg));
    rq(r.crashRecoveryOk, "recovery.crash", "Crash recovery drill failed");
    rq(r.workerRestartOk, "recovery.worker", "Worker restart drill failed");
    rq(r.queueRecoveryOk, "recovery.queue", "Queue recovery drill failed");
    rq(r.providerOutageOk, "recovery.provider", "Provider outage drill failed");
    rq(r.dbTimeoutOk, "recovery.db", "DB timeout drill failed");
    rq(r.cacheFailureOk, "recovery.cache", "Cache failure drill failed");
    if (!r.replayDeterministic)
      findings.push(finding("recovery.replay", "critical", "Replay is not deterministic"));
    if (!r.idempotencyOk)
      findings.push(finding("recovery.idempotency", "critical", "Idempotency not verified"));
    return buildResult({ id: this.id, name: this.name, category: this.category, findings, gates: this.gates, startedAt });
  },
};
