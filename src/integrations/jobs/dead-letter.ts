/**
 * Dead-letter store (Prompt 21.7).
 */

import type { JobRecord } from "./types";

const dead: JobRecord[] = [];
const MAX = 200;

export function moveToDeadLetter(job: JobRecord, error: string): void {
  dead.push({ ...job, status: "dead", lastError: error, updatedAt: new Date().toISOString() });
  if (dead.length > MAX) dead.splice(0, dead.length - MAX);
}

export function listDeadLetters(): JobRecord[] {
  return [...dead].reverse();
}

export function deadLetterCount(): number {
  return dead.length;
}

export function __resetDeadLettersForTesting(): void {
  dead.length = 0;
}
