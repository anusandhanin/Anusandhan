/**
 * Mind Maps V4 — Offline edit queue.
 *
 * Persists user edits and queued AI requests to localStorage so nothing
 * is lost when the network drops. The route subscribes with a small
 * hook that flushes on reconnect.
 */

export type OfflineOp =
  | { kind: "edit"; mapId: string; nodeId: string; patch: Record<string, unknown> }
  | { kind: "add-node"; mapId: string; parentId: string; label: string; clientId: string }
  | { kind: "delete-node"; mapId: string; nodeId: string }
  | { kind: "ai-request"; mapId: string; nodeId: string; intent: string; payload: Record<string, unknown> };

export interface QueuedOp {
  id: string;
  createdAt: number;
  attempts: number;
  op: OfflineOp;
  /** Set when the op has been synced or rejected with no recovery. */
  status: "pending" | "syncing" | "done" | "conflict" | "failed";
  error?: string;
}

const STORAGE_KEY = "anusandhan.mindmaps.v4.offline-queue";

function safeRead(): QueuedOp[] {
  if (typeof localStorage === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]") as QueuedOp[];
  } catch {
    return [];
  }
}

function safeWrite(ops: QueuedOp[]) {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(ops));
  } catch {
    /* quota exceeded — accept the loss silently */
  }
}

export function enqueue(op: OfflineOp): QueuedOp {
  const entry: QueuedOp = {
    id: crypto.randomUUID(),
    createdAt: Date.now(),
    attempts: 0,
    status: "pending",
    op,
  };
  const all = safeRead();
  all.push(entry);
  safeWrite(all);
  return entry;
}

export function list(mapId?: string): QueuedOp[] {
  const all = safeRead();
  return mapId ? all.filter((q) => q.op.mapId === mapId) : all;
}

export function markStatus(id: string, status: QueuedOp["status"], error?: string) {
  const all = safeRead();
  const target = all.find((q) => q.id === id);
  if (!target) return;
  target.status = status;
  target.attempts += status === "syncing" ? 1 : 0;
  if (error) target.error = error;
  if (status === "done") {
    safeWrite(all.filter((q) => q.id !== id));
  } else {
    safeWrite(all);
  }
}

export function clearMap(mapId: string) {
  safeWrite(safeRead().filter((q) => q.op.mapId !== mapId));
}

/** Simple online listener. Returns an unsubscribe fn. */
export function onOnline(cb: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const fn = () => cb();
  window.addEventListener("online", fn);
  return () => window.removeEventListener("online", fn);
}

export function isOnline(): boolean {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine;
}
