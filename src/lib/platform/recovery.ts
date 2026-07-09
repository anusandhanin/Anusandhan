/**
 * Recovery policies + failover interfaces.
 * RPO/RTO definitions and helpers for graceful restart / cold / warm recovery.
 */
import { getConfig } from "./config";
import type { BackupProvider } from "./backups";

export type RecoveryObjectives = {
  rpo_seconds: number;
  rto_seconds: number;
};

export function getRecoveryObjectives(): RecoveryObjectives {
  const c = getConfig();
  return { rpo_seconds: c.rpo_seconds, rto_seconds: c.rto_seconds };
}

export interface FailoverPolicy {
  primary: string;
  fallbacks: string[];
  shouldFailover: (err: unknown) => boolean;
}

export async function performFailover<T>(
  policy: FailoverPolicy,
  invoke: (provider: string) => Promise<T> | T,
): Promise<{ provider: string; result: T }> {
  const order = [policy.primary, ...policy.fallbacks];
  let lastErr: unknown;
  for (const p of order) {
    try {
      return { provider: p, result: await invoke(p) };
    } catch (e) {
      lastErr = e;
      if (!policy.shouldFailover(e)) throw e;
    }
  }
  throw lastErr ?? new Error("All providers failed");
}

export async function pointInTimeRestore(
  backups: BackupProvider,
  scope: string,
  target_iso: string,
): Promise<unknown | undefined> {
  const list = await backups.listSnapshots(scope);
  const candidate = list
    .filter((s) => s.created_at <= target_iso)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))[0];
  if (!candidate) return undefined;
  return backups.restore(candidate.id);
}

export type RestartMode = "cold" | "warm" | "graceful";
export async function restart(mode: RestartMode, hooks: { drain?: () => Promise<void> | void } = {}) {
  if (mode === "graceful" && hooks.drain) await hooks.drain();
  return { mode, restarted_at: new Date().toISOString() };
}
