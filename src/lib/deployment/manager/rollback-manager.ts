export type RollbackTarget = "application" | "infrastructure" | "database" | "workflows" | "prompts" | "featureFlags";
export interface RollbackAction { target: RollbackTarget; execute: () => Promise<void> | void; }
export interface RollbackResult { target: RollbackTarget; ok: boolean; error?: string; }

export class RollbackManager {
  private actions: RollbackAction[] = [];
  register(action: RollbackAction) { this.actions.push(action); }
  async rollback(reason: string): Promise<{ reason: string; results: RollbackResult[] }> {
    const results: RollbackResult[] = [];
    for (const a of [...this.actions].reverse()) {
      try { await a.execute(); results.push({ target: a.target, ok: true }); }
      catch (e) { results.push({ target: a.target, ok: false, error: (e as Error).message }); }
    }
    return { reason, results };
  }
}

export interface RollbackTriggers {
  healthFailed?: boolean;
  smokeFailed?: boolean;
  errorRateSpike?: boolean;
  latencySpike?: boolean;
  queueFailure?: boolean;
  databaseFailure?: boolean;
  knowledgeCorruption?: boolean;
  providerOutage?: boolean;
  evaluationDrop?: boolean;
}
export function shouldRollback(t: RollbackTriggers): string | null {
  const map: Record<keyof RollbackTriggers, string> = {
    healthFailed: "health checks failing",
    smokeFailed: "smoke tests failing",
    errorRateSpike: "error rate spike",
    latencySpike: "latency spike",
    queueFailure: "queue failure",
    databaseFailure: "database failure",
    knowledgeCorruption: "knowledge graph corruption",
    providerOutage: "provider outage",
    evaluationDrop: "evaluation score drop",
  };
  for (const [k, msg] of Object.entries(map) as [keyof RollbackTriggers, string][]) if (t[k]) return msg;
  return null;
}
