/**
 * In-memory event bus (Prompt 21.7).
 *
 * Wildcard subscribers see every event. Handlers run sequentially; a single
 * failing handler is logged but does not halt the fan-out.
 */

import { logger } from "@/integrations/logging/logger";
import type { DomainEvent, EventHandler, EventType, Subscription } from "./types";

type Registration = { id: string; type: EventType | "*"; handler: EventHandler };

const handlers: Registration[] = [];
const recent: DomainEvent[] = [];
const MAX_RECENT = 200;
const stats = { published: 0, delivered: 0, failed: 0 };

export function subscribe<T>(type: EventType | "*", handler: EventHandler<T>): Subscription {
  const id = crypto.randomUUID();
  handlers.push({ id, type, handler: handler as EventHandler });
  return {
    id,
    type,
    unsubscribe() {
      const idx = handlers.findIndex((h) => h.id === id);
      if (idx >= 0) handlers.splice(idx, 1);
    },
  };
}

export async function publishEvent<T>(input: {
  type: EventType;
  payload: T;
  correlationId?: string;
}): Promise<DomainEvent<T>> {
  const evt: DomainEvent<T> = {
    id: crypto.randomUUID(),
    type: input.type,
    payload: input.payload,
    timestamp: new Date().toISOString(),
    correlationId: input.correlationId,
  };
  recent.push(evt as DomainEvent);
  if (recent.length > MAX_RECENT) recent.splice(0, recent.length - MAX_RECENT);
  stats.published += 1;

  for (const reg of handlers) {
    if (reg.type !== "*" && reg.type !== input.type) continue;
    try {
      await reg.handler(evt as DomainEvent);
      stats.delivered += 1;
    } catch (err) {
      stats.failed += 1;
      logger.warn("event.handler.failed", {
        type: input.type,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return evt;
}

export function listRecentEvents(): DomainEvent[] {
  return [...recent].reverse();
}

export function eventStats() {
  return { ...stats, subscribers: handlers.length };
}

export function __resetEventsForTesting(): void {
  handlers.length = 0;
  recent.length = 0;
  stats.published = 0;
  stats.delivered = 0;
  stats.failed = 0;
}
