/**
 * Offline-first infrastructure. Autosave debounces on the main thread,
 * queues on failure, and reconciles on reconnect. The runtime store
 * (IndexedDB or Cache API) is wired at the app layer; this module owns
 * scheduling and conflict shape.
 */

import type { Note } from "../types";

export interface PendingSave<T = Note> {
  key: string;
  attempt: number;
  at: number;
  payload: T;
}

export interface Conflict<T = Note> {
  key: string;
  local: T;
  remote: T;
  detectedAt: number;
}

export type Resolution = "keep-mine" | "keep-theirs" | "merge";

const DEBOUNCE_MS = 800;
const MAX_ATTEMPTS = 5;

export function makeAutosaver<T>(save: (payload: T) => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending: T | null = null;
  const queue: PendingSave<T>[] = [];

  const flush = async () => {
    if (pending === null) return;
    const payload = pending;
    pending = null;
    try {
      await save(payload);
    } catch {
      queue.push({ key: `p_${Date.now()}`, attempt: 1, at: Date.now(), payload });
    }
  };

  const schedule = (payload: T) => {
    pending = payload;
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, DEBOUNCE_MS);
  };

  const retryQueue = async () => {
    for (const item of [...queue]) {
      if (item.attempt >= MAX_ATTEMPTS) continue;
      try {
        await save(item.payload);
        queue.splice(queue.indexOf(item), 1);
      } catch {
        item.attempt += 1;
      }
    }
  };

  return { schedule, flush, retryQueue, queueSize: () => queue.length };
}

export function resolveConflict<T>(c: Conflict<T>, resolution: Resolution, mergeFn?: (mine: T, theirs: T) => T): T {
  switch (resolution) {
    case "keep-mine":   return c.local;
    case "keep-theirs": return c.remote;
    case "merge":       return mergeFn ? mergeFn(c.local, c.remote) : c.local;
  }
}

export function isOnline(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}
