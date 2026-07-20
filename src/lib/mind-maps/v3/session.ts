/**
 * Mind Maps V3 — focused revision session.
 *
 * Small deterministic state machine the UI can drive. Owns the current
 * queue cursor, elapsed time, and completion state; the UI supplies the
 * clock via `tick(deltaSec)` so tests are trivial.
 */
import type { QueueItem } from "./revision-queue";

export type SessionStatus = "idle" | "running" | "paused" | "done";

export interface SessionState {
  status: SessionStatus;
  queue: QueueItem[];
  cursor: number;
  elapsedSec: number;
  capSec: number;
  /** Node ids marked completed this session. */
  completed: string[];
  /** Node ids marked "still weak" — go back to queue at the end. */
  needsRework: string[];
}

export function startSession(queue: QueueItem[], minutes: 10 | 20 | 30): SessionState {
  return {
    status: queue.length ? "running" : "done",
    queue,
    cursor: 0,
    elapsedSec: 0,
    capSec: minutes * 60,
    completed: [],
    needsRework: [],
  };
}

export function pause(s: SessionState): SessionState {
  return s.status === "running" ? { ...s, status: "paused" } : s;
}

export function resume(s: SessionState): SessionState {
  return s.status === "paused" ? { ...s, status: "running" } : s;
}

export function tick(s: SessionState, deltaSec: number): SessionState {
  if (s.status !== "running") return s;
  const elapsed = s.elapsedSec + deltaSec;
  if (elapsed >= s.capSec) {
    return { ...s, elapsedSec: s.capSec, status: "done" };
  }
  return { ...s, elapsedSec: elapsed };
}

export function markCompleted(s: SessionState, nodeId: string): SessionState {
  const completed = s.completed.includes(nodeId) ? s.completed : [...s.completed, nodeId];
  return advance({ ...s, completed });
}

export function markRework(s: SessionState, nodeId: string): SessionState {
  const needsRework = s.needsRework.includes(nodeId) ? s.needsRework : [...s.needsRework, nodeId];
  return advance({ ...s, needsRework });
}

function advance(s: SessionState): SessionState {
  const next = s.cursor + 1;
  if (next >= s.queue.length) return { ...s, cursor: s.queue.length, status: "done" };
  return { ...s, cursor: next };
}

export function current(s: SessionState): QueueItem | null {
  return s.queue[s.cursor] ?? null;
}

export function progressPercent(s: SessionState): number {
  if (!s.queue.length) return 100;
  return Math.round(((s.completed.length + s.needsRework.length) / s.queue.length) * 100);
}

export function timeRemaining(s: SessionState): number {
  return Math.max(0, s.capSec - s.elapsedSec);
}
