/**
 * Rollout hashing helpers (Prompt 21.7).
 *
 * FNV-1a 32-bit — deterministic bucketing for percentage rollouts without
 * a crypto dependency.
 */

export function hashBucket(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return h % 100;
}

export function inRolloutBucket(key: string, id: string, percentage: number): boolean {
  if (percentage <= 0) return false;
  if (percentage >= 100) return true;
  return hashBucket(`${key}:${id}`) < percentage;
}
