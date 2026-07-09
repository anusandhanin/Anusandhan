import { DeploymentEngine, type DeploymentPlan } from "./deployment-engine";
import { AlertManager } from "../monitoring/alert-manager";
import { IncidentManager } from "../monitoring/incident-manager";
import type { DeploymentContext } from "../types";

export class LaunchManager {
  engine = new DeploymentEngine();
  alerts = new AlertManager();
  incidents = new IncidentManager(this.alerts);

  async launch(ctx: Omit<DeploymentContext, "startedAt">, plan: DeploymentPlan) {
    const report = await this.engine.deploy(ctx, plan);
    if (report.rolledBack) {
      const inc = await this.incidents.open({
        title: `Deployment ${ctx.deploymentId} rolled back`,
        severity: "sev1",
        message: report.rollbackReason ?? "unknown",
        runbook: "runbooks/deployment-failure.md",
      });
      this.incidents.recommendRollback(inc.id);
    }
    return report;
  }
}

export const createLaunchManager = () => new LaunchManager();
