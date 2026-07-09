import type { OptimizationAction } from "../types";

export interface ABExperiment<T = unknown> {
  id: string;
  name: string;
  control: T;
  variant: T;
  startedAt: string;
  metrics: {
    controlLatencyMs?: number;
    variantLatencyMs?: number;
    controlCostUSD?: number;
    variantCostUSD?: number;
    controlAccuracy?: number;
    variantAccuracy?: number;
    controlEval?: number;
    variantEval?: number;
    controlStudentSuccess?: number;
    variantStudentSuccess?: number;
  };
  winner?: "control" | "variant" | "tie";
}

export class ABTester {
  private experiments = new Map<string, ABExperiment>();

  start<T>(id: string, name: string, control: T, variant: T): ABExperiment<T> {
    const exp: ABExperiment<T> = { id, name, control, variant, startedAt: new Date().toISOString(), metrics: {} };
    this.experiments.set(id, exp as ABExperiment);
    return exp;
  }

  record(id: string, metrics: ABExperiment["metrics"]) {
    const exp = this.experiments.get(id);
    if (!exp) return;
    exp.metrics = { ...exp.metrics, ...metrics };
  }

  decide(id: string): ABExperiment["winner"] {
    const exp = this.experiments.get(id);
    if (!exp) return undefined;
    const cLat = exp.metrics.controlLatencyMs ?? Infinity;
    const vLat = exp.metrics.variantLatencyMs ?? Infinity;
    const cAcc = exp.metrics.controlAccuracy ?? 0;
    const vAcc = exp.metrics.variantAccuracy ?? 0;
    if (vAcc + 0.01 < cAcc) exp.winner = "control";
    else if (vLat + 25 < cLat) exp.winner = "variant";
    else if (cLat + 25 < vLat) exp.winner = "control";
    else exp.winner = "tie";
    return exp.winner;
  }

  list() {
    return [...this.experiments.values()];
  }
}

export interface ExperimentSpec {
  action: OptimizationAction;
  durationMinutes: number;
}
