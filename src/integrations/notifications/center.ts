/**
 * Notification center — the sanctioned entry point (Prompt 21.7).
 *
 * Combines templates + preferences + inbox + web push + observability. All
 * outbound notifications should flow through `notify()` so preferences,
 * audit, and telemetry stay consistent.
 */

import type {
  DeliveryAttempt,
  NotificationCategory,
  NotificationChannel,
  NotificationPriority,
  NotificationRecord,
} from "./types";
import { insertNotification, listInbox, findInbox, groupNotifications } from "./inbox";
import { shouldDeliver } from "./preferences";
import { renderTemplate } from "./templates";
import { getWebPushAdapter, listSubscriptions } from "./webpush";
import { publishEvent } from "@/integrations/events/bus";
import { logger } from "@/integrations/logging/logger";

const attempts: DeliveryAttempt[] = [];
const MAX_ATTEMPTS = 500;
const counters = { created: 0, delivered: 0, failed: 0, skipped: 0 };

function pushAttempt(a: DeliveryAttempt): void {
  attempts.push(a);
  if (attempts.length > MAX_ATTEMPTS) attempts.splice(0, attempts.length - MAX_ATTEMPTS);
}

export interface NotifyInput {
  userId: string | "broadcast";
  category: NotificationCategory;
  priority?: NotificationPriority;
  templateId?: string;
  title?: string;
  body?: string;
  url?: string;
  data?: Record<string, unknown>;
  groupKey?: string;
  channels?: NotificationChannel[];
  locale?: string;
  vars?: Record<string, unknown>;
}

export async function notify(input: NotifyInput): Promise<NotificationRecord> {
  let title = input.title ?? "";
  let body = input.body ?? "";
  if (input.templateId) {
    const rendered = renderTemplate(input.templateId, input.vars, { locale: input.locale });
    if (rendered) {
      title = title || rendered.title;
      body = body || rendered.body;
    }
  }

  const record: NotificationRecord = {
    id: crypto.randomUUID(),
    userId: input.userId,
    category: input.category,
    priority: input.priority ?? "normal",
    title,
    body,
    url: input.url,
    data: input.data,
    createdAt: new Date().toISOString(),
    groupKey: input.groupKey,
  };

  insertNotification(record);
  counters.created += 1;

  const channels: NotificationChannel[] = input.channels ?? ["in_app", "web_push"];
  for (const channel of channels) {
    await dispatch(record, channel);
  }

  await publishEvent({ type: "notification.created", payload: { id: record.id, category: record.category, userId: record.userId } });
  return record;
}

async function dispatch(record: NotificationRecord, channel: NotificationChannel): Promise<void> {
  const started = Date.now();
  if (record.userId !== "broadcast" && !shouldDeliver(record.userId, record.category, channel)) {
    pushAttempt({ id: crypto.randomUUID(), notificationId: record.id, channel, status: "skipped", attemptedAt: new Date().toISOString() });
    counters.skipped += 1;
    return;
  }

  try {
    if (channel === "in_app") {
      pushAttempt({ id: crypto.randomUUID(), notificationId: record.id, channel, status: "sent", latencyMs: Date.now() - started, attemptedAt: new Date().toISOString() });
      counters.delivered += 1;
      return;
    }
    if (channel === "web_push") {
      if (record.userId === "broadcast") {
        pushAttempt({ id: crypto.randomUUID(), notificationId: record.id, channel, status: "skipped", attemptedAt: new Date().toISOString() });
        counters.skipped += 1;
        return;
      }
      const subs = listSubscriptions(record.userId);
      const adapter = getWebPushAdapter();
      let delivered = false;
      for (const s of subs) {
        const res = await adapter.send({ subscriptionId: s.id, title: record.title, body: record.body, url: record.url, data: record.data });
        if (res.delivered) delivered = true;
      }
      const status = delivered ? "sent" : subs.length === 0 ? "skipped" : "failed";
      pushAttempt({ id: crypto.randomUUID(), notificationId: record.id, channel, status, latencyMs: Date.now() - started, attemptedAt: new Date().toISOString() });
      if (status === "sent") counters.delivered += 1;
      else if (status === "failed") counters.failed += 1;
      else counters.skipped += 1;
      return;
    }
    // Email / mobile push adapters are interfaces only; log and skip.
    pushAttempt({ id: crypto.randomUUID(), notificationId: record.id, channel, status: "skipped", attemptedAt: new Date().toISOString() });
    counters.skipped += 1;
  } catch (err) {
    counters.failed += 1;
    pushAttempt({
      id: crypto.randomUUID(),
      notificationId: record.id,
      channel,
      status: "failed",
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : String(err),
      attemptedAt: new Date().toISOString(),
    });
    logger.warn("notification.dispatch.failed", { channel, category: record.category });
  }
}

export function markRead(userId: string, id: string): NotificationRecord | null {
  const n = findInbox(userId, id);
  if (!n) return null;
  n.readAt = new Date().toISOString();
  return n;
}

export function markAllRead(userId: string): number {
  const { items } = listInbox(userId, { limit: 1000, includeArchived: true });
  let count = 0;
  for (const n of items) if (!n.readAt) { n.readAt = new Date().toISOString(); count += 1; }
  return count;
}

export function archive(userId: string, id: string): NotificationRecord | null {
  const n = findInbox(userId, id);
  if (!n) return null;
  n.archivedAt = new Date().toISOString();
  return n;
}

export function removeNotification(userId: string, id: string): NotificationRecord | null {
  const n = findInbox(userId, id);
  if (!n) return null;
  n.deletedAt = new Date().toISOString();
  return n;
}

export function unreadCount(userId: string): number {
  return listInbox(userId, { limit: 1000 }).unread;
}

export function listAttempts(): DeliveryAttempt[] {
  return [...attempts].reverse();
}

export function centerStats() {
  const total = counters.created;
  return {
    ...counters,
    successRate: total ? counters.delivered / total : 0,
  };
}

export { listInbox, groupNotifications };

export function __resetCenterForTesting(): void {
  attempts.length = 0;
  counters.created = 0;
  counters.delivered = 0;
  counters.failed = 0;
  counters.skipped = 0;
}
