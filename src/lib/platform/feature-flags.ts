/**
 * Feature flags — global/user/org/exam/agent/workflow/evaluation/provider scoped
 * with percentage rollout and kill switch.
 */
export type FlagScope =
  | "global"
  | "user"
  | "organization"
  | "exam"
  | "agent"
  | "workflow"
  | "evaluation"
  | "provider";

export type FeatureFlag = {
  key: string;
  scope: FlagScope;
  enabled: boolean;
  rollout_percentage?: number; // 0..100
  kill_switch?: boolean;
  allow: string[]; // ids allowed regardless of rollout
  deny: string[]; // ids denied regardless of enable
  metadata?: Record<string, unknown>;
};

const flags = new Map<string, FeatureFlag>();

export function setFlag(flag: FeatureFlag) {
  flags.set(flag.key, flag);
}
export function getFlag(key: string): FeatureFlag | undefined {
  return flags.get(key);
}
export function listFlags(): FeatureFlag[] {
  return [...flags.values()];
}
export function killSwitch(key: string, on: boolean) {
  const f = flags.get(key);
  if (f) flags.set(key, { ...f, kill_switch: on });
}

function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % 100;
}

export function isEnabled(key: string, subjectId?: string): boolean {
  const f = flags.get(key);
  if (!f) return false;
  if (f.kill_switch) return false;
  if (subjectId && f.deny.includes(subjectId)) return false;
  if (subjectId && f.allow.includes(subjectId)) return true;
  if (!f.enabled) return false;
  if (f.rollout_percentage == null || f.rollout_percentage >= 100) return true;
  if (!subjectId) return f.rollout_percentage > 0;
  return hash(`${key}:${subjectId}`) < f.rollout_percentage;
}
