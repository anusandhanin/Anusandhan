import type { CanaryMetrics, CanaryStep, DeploymentContext, DeploymentReport, FeatureFlag, ValidationReport } from "../types";
import { AuditLog } from "../reporting/audit-log";
import { overallScore } from "../reporting/deployment-report";
import { FeatureFlagStore } from "./feature-flags";
import { RolloutManager } from "./rollout-manager";
import { RollbackManager, shouldRollback, type RollbackTriggers } from "./rollback-manager";
import type { SmokeTest } from "../smoke/smoke-tests";
import { runSmokeTests } from "../smoke/smoke-tests";

export interface DeploymentPlan {
  validations: (() => Promise<ValidationReport>)[];
  smokeTests: SmokeTest[];
  postDeployTests?: SmokeTest[];
  measureCanary?: (step: CanaryStep) => Promise<CanaryMetrics>;
  triggers?: () => Promise<RollbackTriggers>;
  featureFlags?: FeatureFlag[];
}

export class DeploymentEngine {
  audit = new AuditLog();
  flags = new FeatureFlagStore();
  rollout = new RolloutManager();
  rollback = new RollbackManager();

  async deploy(ctx: Omit<DeploymentContext, "startedAt">, plan: DeploymentPlan): Promise<DeploymentReport> {
    const startedAt = new Date().toISOString();
    const t0 = Date.now();
    const context: DeploymentContext = { ...ctx, startedAt };
    this.audit.record({ actor: ctx.actor, action: "deploy.start", version: ctx.version, details: { deploymentId: ctx.deploymentId } });

    for (const f of plan.featureFlags ?? []) this.flags.set(f);

    const report: DeploymentReport = {
      context, stage: "preflight", validations: [], smoke: null, canary: [],
      featureFlags: this.flags.list(), postDeploy: null, rolledBack: false, durationMs: 0, score: 0,
    };

    // Validation
    report.stage = "validation";
    for (const v of plan.validations) {
      const r = await v();
      report.validations.push(r);
      this.audit.record({ actor: ctx.actor, action: "validation", service: r.category, details: { status: r.status } });
      if (r.status === "fail") {
        return this.finalize(report, t0, "validation failed", true);
      }
    }

    // Smoke
    report.stage = "smoke";
    report.smoke = await runSmokeTests(plan.smokeTests);
    if (report.smoke.status === "fail") return this.finalize(report, t0, "smoke tests failed", true);

    // Canary
    if (plan.measureCanary) {
      report.stage = "canary";
      report.canary = await this.rollout.execute(plan.measureCanary);
      if (report.canary.some((c) => c.aborted)) return this.finalize(report, t0, "canary aborted", true);
    }

    // Triggers
    if (plan.triggers) {
      const reason = shouldRollback(await plan.triggers());
      if (reason) return this.finalize(report, t0, reason, true);
    }

    // Post-deploy
    if (plan.postDeployTests) {
      report.stage = "post-deploy";
      report.postDeploy = await runSmokeTests(plan.postDeployTests);
      if (report.postDeploy.status === "fail") return this.finalize(report, t0, "post-deploy failed", true);
    }

    return this.finalize(report, t0, null, false);
  }

  private async finalize(report: DeploymentReport, t0: number, rollbackReason: string | null, rollback: boolean) {
    if (rollback) {
      report.rolledBack = true;
      report.rollbackReason = rollbackReason ?? undefined;
      report.stage = "rolled-back";
      const r = await this.rollback.rollback(rollbackReason ?? "unspecified");
      this.audit.record({ actor: report.context.actor, action: "rollback", details: { reason: r.reason, results: r.results } });
    } else {
      report.stage = "complete";
    }
    report.featureFlags = this.flags.list();
    report.durationMs = Date.now() - t0;
    report.score = overallScore(report);
    this.audit.record({ actor: report.context.actor, action: "deploy.finish", version: report.context.version, details: { stage: report.stage, score: report.score } });
    return report;
  }
}
