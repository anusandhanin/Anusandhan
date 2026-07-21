/**
 * Offline operation queue — durable across reloads via localStorage.
 *
 * Designed for idempotent, safely-retriable operations (create note,
 * append highlight, log event). Not for financial or exactly-once flows.
 *
 * The queue is a plain in-memory + localStorage-backed FIFO with a
 * pluggable dispatcher registered per `kind`. Dispatchers must be
 * idempotent — the queue may retry after a crash or reload.
 */

import type { QueuedOp } from "./types";

const STORAGE_KEY = "anusandhan.offline_queue.v1";

type Dispatcher = (payload: unknown) => Promise<void>;

class OfflineQueue {
  private ops: QueuedOp[] = [];
  private dispatchers = new Map<string, Dispatcher>();
  private listeners = new Set<() => void>();
  private draining = false;

  constructor() {
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) this.ops = JSON.parse(raw) as QueuedOp[];
      } catch {
        this.ops = [];
      }
      window.addEventListener("online", () => void this.drain());
    }
  }

  register(kind: string, dispatcher: Dispatcher) {
    this.dispatchers.set(kind, dispatcher);
  }

  enqueue<T>(kind: string, payload: T): string {
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    this.ops.push({ id, kind, payload, createdAt: Date.now(), attempts: 0 });
    this.persist();
    this.emit();
    if (typeof navigator !== "undefined" && navigator.onLine) void this.drain();
    return id;
  }

  size() {
    return this.ops.length;
  }

  peek(): readonly QueuedOp[] {
    return this.ops;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async drain(): Promise<void> {
    if (this.draining) return;
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    this.draining = true;
    try {
      while (this.ops.length > 0) {
        const op = this.ops[0]!;
        const dispatcher = this.dispatchers.get(op.kind);
        if (!dispatcher) break; // no handler yet — retry later
        try {
          await dispatcher(op.payload);
          this.ops.shift();
          this.persist();
          this.emit();
        } catch (err) {
          op.attempts += 1;
          op.lastError = err instanceof Error ? err.message : String(err);
          this.persist();
          this.emit();
          // Backoff — leave in queue; abandon head after 5 attempts.
          if (op.attempts >= 5) {
            this.ops.shift();
            this.persist();
            this.emit();
          } else {
            break;
          }
        }
      }
    } finally {
      this.draining = false;
    }
  }

  private persist() {
    if (typeof window === "undefined") return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.ops));
    } catch {
      /* quota — ignore */
    }
  }

  private emit() {
    for (const l of this.listeners) l();
  }
}

let singleton: OfflineQueue | null = null;

export function getOfflineQueue(): OfflineQueue {
  if (!singleton) singleton = new OfflineQueue();
  return singleton;
}
