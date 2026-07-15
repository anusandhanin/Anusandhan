/**
 * Coach signals — pure derivations from controller state.
 * Rendered by RamanCoachInline; rate-limited by the caller.
 */
import type { SessionState } from "./types";
import { rollingAccuracy } from "./adaptive";

export type CoachSignalKind =
  | "rushing"
  | "repeat-concept"
  | "long-session"
  | "take-break"
  | "pyq-ready"
  | "review-yesterday"
  | "steady-streak";

export interface CoachSignal {
  kind: CoachSignalKind;
  message: string;
  priority: number;
}

export function deriveCoachSignals(state: SessionState, elapsedMs: number): CoachSignal[] {
  const out: CoachSignal[] = [];
  const answers = state.answers;
  if (answers.length === 0) return out;

  const avgMs = answers.reduce((s, a) => s + a.timeMs, 0) / answers.length;
  if (avgMs < 4000 && answers.length >= 5) {
    out.push({ kind: "rushing", message: "You're moving quickly — slow down and read carefully.", priority: 3 });
  }

  const conceptCounts = new Map<string, number>();
  for (const a of answers) if (a.conceptKey && !a.correct) conceptCounts.set(a.conceptKey, (conceptCounts.get(a.conceptKey) ?? 0) + 1);
  const repeat = [...conceptCounts.entries()].find(([, n]) => n >= 3);
  if (repeat) out.push({ kind: "repeat-concept", message: `${humanize(repeat[0])} keeps returning — worth a deeper look.`, priority: 4 });

  if (elapsedMs > 25 * 60_000) out.push({ kind: "long-session", message: "You've been at it a while — a short break helps retention.", priority: 2 });
  if (answers.length > 0 && answers.length % 20 === 0) out.push({ kind: "take-break", message: "Great pace. Stand up, breathe, come back sharp.", priority: 1 });

  const acc = rollingAccuracy(answers, 10);
  if (acc >= 80 && answers.length >= 8 && !answers.some((a) => a.difficulty === "pyq")) {
    out.push({ kind: "pyq-ready", message: "You're solid — ready for a PYQ.", priority: 3 });
  }
  if (acc >= 70 && answers.length >= 6) {
    out.push({ kind: "steady-streak", message: "Nice rhythm — keep it going.", priority: 1 });
  }

  return out.sort((a, b) => b.priority - a.priority);
}

function humanize(k: string): string {
  return k.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
