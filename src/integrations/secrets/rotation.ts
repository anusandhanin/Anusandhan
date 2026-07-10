import type { RotationRecord } from "./types";

const history: RotationRecord[] = [];
const MAX = 200;

/**
 * Record that a rotation happened. Actual rotation is performed out-of-band
 * (Lovable secrets tools or the provider dashboard). This is only a ledger
 * so operators can see rotation cadence — no secret material is stored.
 */
export function recordRotation(record: RotationRecord): void {
  history.push(record);
  if (history.length > MAX) history.splice(0, history.length - MAX);
}

export function listRotations(name?: string): RotationRecord[] {
  return name ? history.filter((r) => r.name === name) : [...history];
}

export function lastRotation(name: string): RotationRecord | undefined {
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i].name === name) return history[i];
  }
  return undefined;
}

export function __resetRotationsForTesting(): void {
  history.length = 0;
}
