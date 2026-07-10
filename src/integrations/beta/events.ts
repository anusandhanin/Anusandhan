import type { BetaEvent } from "./types";

/**
 * Product analytics event buffer (P22.1).
 *
 * Rolling ring buffer used to compute funnels, journeys, and adoption
 * metrics without a heavyweight events table. Callers may forward events
 * to an external analytics sink; the buffer is the source of truth for
 * the admin dashboards during a beta window.
 */

const MAX_EVENTS = 5000;
const buffer: BetaEvent[] = [];

export function recordEvent(evt: Omit<BetaEvent, "timestamp"> & { timestamp?: string }): BetaEvent {
  const stored: BetaEvent = { ...evt, timestamp: evt.timestamp ?? new Date().toISOString() };
  buffer.push(stored);
  if (buffer.length > MAX_EVENTS) buffer.splice(0, buffer.length - MAX_EVENTS);
  return stored;
}

export function listEvents(filter?: {
  name?: string;
  userId?: string;
  since?: string;
  limit?: number;
}): BetaEvent[] {
  let out = buffer;
  if (filter?.name) out = out.filter((e) => e.name === filter.name);
  if (filter?.userId) out = out.filter((e) => e.userId === filter.userId);
  if (filter?.since) {
    const since = new Date(filter.since).getTime();
    out = out.filter((e) => new Date(e.timestamp).getTime() >= since);
  }
  const limit = filter?.limit ?? 500;
  return out.slice(-limit);
}

export function eventCounts(): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const e of buffer) counts[e.name] = (counts[e.name] ?? 0) + 1;
  return counts;
}

export function __resetEventsForTesting(): void {
  buffer.length = 0;
}

/**
 * Funnel analytics: given an ordered list of event names, compute how
 * many unique users reached each stage and the drop-off between stages.
 */
export function computeFunnel(steps: string[]): Array<{
  step: string;
  users: number;
  dropOff: number;
}> {
  const usersAtStep: Array<Set<string>> = [];
  for (let i = 0; i < steps.length; i++) usersAtStep.push(new Set());

  // Track per-user which stages they've completed in order.
  const userProgress = new Map<string, number>();
  for (const evt of buffer) {
    if (!evt.userId) continue;
    const idx = steps.indexOf(evt.name);
    if (idx === -1) continue;
    const current = userProgress.get(evt.userId) ?? 0;
    if (idx === current) {
      usersAtStep[idx].add(evt.userId);
      userProgress.set(evt.userId, current + 1);
    }
  }

  return steps.map((step, i) => {
    const users = usersAtStep[i].size;
    const prev = i === 0 ? users : usersAtStep[i - 1].size;
    const dropOff = prev === 0 ? 0 : Number((1 - users / prev).toFixed(4));
    return { step, users, dropOff };
  });
}
