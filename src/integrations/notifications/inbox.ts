/**
 * In-app notification inbox (Prompt 21.7).
 *
 * In-memory ring buffer keyed by user + broadcast. Provider-agnostic —
 * downstream storage adapters can replace `store` later.
 */

import type { NotificationRecord } from "./types";

const MAX_PER_USER = 500;
const buckets = new Map<string, NotificationRecord[]>();

function bucket(userId: string): NotificationRecord[] {
  const arr = buckets.get(userId) ?? [];
  buckets.set(userId, arr);
  return arr;
}

export function insertNotification(record: NotificationRecord): NotificationRecord {
  const arr = bucket(record.userId);
  arr.push(record);
  if (arr.length > MAX_PER_USER) arr.splice(0, arr.length - MAX_PER_USER);
  return record;
}

export function listInbox(userId: string, options?: {
  limit?: number;
  cursor?: string;
  includeRead?: boolean;
  includeArchived?: boolean;
  category?: string;
}): { items: NotificationRecord[]; nextCursor?: string; unread: number } {
  const arr = [...bucket(userId), ...bucket("broadcast")]
    .filter((n) => !n.deletedAt)
    .filter((n) => (options?.includeArchived ? true : !n.archivedAt))
    .filter((n) => (options?.includeRead === false ? !n.readAt : true))
    .filter((n) => (options?.category ? n.category === options.category : true))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));

  const limit = options?.limit ?? 25;
  let start = 0;
  if (options?.cursor) {
    const idx = arr.findIndex((n) => n.id === options.cursor);
    if (idx >= 0) start = idx + 1;
  }
  const slice = arr.slice(start, start + limit);
  const next = arr[start + limit]?.id;
  const unread = arr.filter((n) => !n.readAt).length;
  return { items: slice, nextCursor: next, unread };
}

export function findInbox(userId: string, id: string): NotificationRecord | null {
  return (
    bucket(userId).find((n) => n.id === id) ??
    bucket("broadcast").find((n) => n.id === id) ??
    null
  );
}

export function groupNotifications(items: NotificationRecord[]): Array<{
  key: string;
  category: string;
  count: number;
  latest: NotificationRecord;
}> {
  const groups = new Map<string, NotificationRecord[]>();
  for (const n of items) {
    const key = n.groupKey ?? `${n.category}:${n.title}`;
    const list = groups.get(key) ?? [];
    list.push(n);
    groups.set(key, list);
  }
  return [...groups.entries()].map(([key, list]) => {
    const sorted = list.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
    return { key, category: sorted[0]!.category, count: list.length, latest: sorted[0]! };
  });
}

export function __resetInboxForTesting(): void {
  buckets.clear();
}
