/**
 * Focus Notification Queue — while Focus Mode is active, non-urgent
 * notifications (achievements, XP, streaks, recommendations, feature
 * announcements, social) are held here instead of firing toasts. The
 * queue is drained when Focus Mode exits and the caller renders a
 * "You have N updates" summary.
 *
 * Callers integrate at the source of the notification:
 *
 *   if (focusNotificationQueue.isSuppressed("achievement")) {
 *     focusNotificationQueue.enqueue({ kind: "achievement", ... });
 *   } else {
 *     toast(...);
 *   }
 */

import type { NotificationPolicy } from "./focus-profiles";

export type QueuedKind =
  | "achievement" | "xp" | "streak" | "recommendation"
  | "announcement" | "marketing" | "update" | "social"
  | "friend-activity" | "info";

export interface QueuedNotification {
  id: string;
  kind: QueuedKind;
  title: string;
  body?: string;
  href?: string;
  createdAt: string;
  urgent?: boolean;
}

const state = {
  active: false,
  policy: "queue" as NotificationPolicy,
  queue: [] as QueuedNotification[],
};

const URGENT_ALWAYS: QueuedKind[] = []; // reserved for future critical alerts

function emit(name: string, detail?: unknown) {
  if (typeof window === "undefined") return;
  try { window.dispatchEvent(new CustomEvent(`anusandhan:notif-queue:${name}`, { detail })); } catch { /* ignore */ }
}

export const focusNotificationQueue = {
  activate(policy: NotificationPolicy = "queue"): void {
    state.active = true; state.policy = policy; emit("activate", { policy });
  },
  deactivate(): QueuedNotification[] {
    state.active = false;
    const drained = state.queue.slice();
    state.queue.length = 0;
    emit("deactivate", { drained });
    return drained;
  },
  isActive(): boolean { return state.active; },

  /** True if a notification of this kind should be queued right now. */
  isSuppressed(kind: QueuedKind, opts?: { urgent?: boolean }): boolean {
    if (!state.active) return false;
    if (opts?.urgent || URGENT_ALWAYS.includes(kind)) return false;
    if (state.policy === "all") return false;
    if (state.policy === "urgent-only") return !opts?.urgent;
    return true; // "queue"
  },

  enqueue(input: Omit<QueuedNotification, "id" | "createdAt"> & { id?: string; createdAt?: string }): QueuedNotification {
    const row: QueuedNotification = {
      id: input.id ?? `qn_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      kind: input.kind, title: input.title, body: input.body, href: input.href,
      urgent: input.urgent, createdAt: input.createdAt ?? new Date().toISOString(),
    };
    state.queue.push(row); emit("enqueue", row);
    return row;
  },

  peek(): readonly QueuedNotification[] { return state.queue.slice(); },
  size(): number { return state.queue.length; },
  clear(): void { state.queue.length = 0; emit("clear"); },
};
