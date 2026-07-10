/**
 * Web Push abstraction (Prompt 21.7).
 *
 * Provider-agnostic subscription registry + adapter interface. Push
 * credentials are never returned in listings — only masked hashes.
 */

import type { WebPushSubscription } from "./types";

export interface WebPushAdapter {
  id: string;
  send(input: {
    subscriptionId: string;
    title: string;
    body: string;
    url?: string;
    data?: Record<string, unknown>;
  }): Promise<{ delivered: boolean; error?: string }>;
}

class NoopWebPushAdapter implements WebPushAdapter {
  id = "noop";
  async send(): Promise<{ delivered: boolean }> {
    return { delivered: false };
  }
}

let adapter: WebPushAdapter = new NoopWebPushAdapter();

export function registerWebPushAdapter(next: WebPushAdapter): void {
  adapter = next;
}

export function getWebPushAdapter(): WebPushAdapter {
  return adapter;
}

const subscriptions = new Map<string, WebPushSubscription>();
const byUser = new Map<string, Set<string>>();

async function hashKeys(keys: unknown): Promise<string> {
  const json = JSON.stringify(keys ?? {});
  const bytes = new TextEncoder().encode(json);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .slice(0, 8)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export async function registerSubscription(input: {
  userId: string;
  endpoint: string;
  keys: unknown;
}): Promise<WebPushSubscription> {
  const id = crypto.randomUUID();
  const sub: WebPushSubscription = {
    id,
    userId: input.userId,
    endpoint: input.endpoint,
    keysHash: await hashKeys(input.keys),
    createdAt: new Date().toISOString(),
  };
  subscriptions.set(id, sub);
  const set = byUser.get(input.userId) ?? new Set<string>();
  set.add(id);
  byUser.set(input.userId, set);
  return sub;
}

export function listSubscriptions(userId: string): WebPushSubscription[] {
  const ids = byUser.get(userId);
  if (!ids) return [];
  return [...ids].map((id) => subscriptions.get(id)!).filter(Boolean);
}

export function removeSubscription(id: string): void {
  const sub = subscriptions.get(id);
  if (!sub) return;
  subscriptions.delete(id);
  byUser.get(sub.userId)?.delete(id);
}

export function subscriptionStats(): { total: number; users: number } {
  return { total: subscriptions.size, users: byUser.size };
}

export function __resetWebPushForTesting(): void {
  subscriptions.clear();
  byUser.clear();
}
