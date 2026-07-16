/**
 * Unified Learning Timeline — aggregator (RC1).
 *
 * Merges the primary event streams (platform-analytics events,
 * session activities, focus sessions, workspace events) into one
 * chronological, filterable feed. Purely a read model — nothing here
 * writes.
 *
 * Consumers (Study History page, weekly report, reflection cards)
 * call `queryTimeline({...})` with filters and receive a sorted list
 * of `TimelineEntry` records.
 */

import { getCurrentSession, type SessionActivity } from "@/lib/session-engine";

export type TimelineSource = "session" | "focus" | "activity" | "achievement" | "custom";

export interface TimelineEntry {
  id: string;
  source: TimelineSource;
  module: string;
  kind: string;              // "read" | "quiz" | "focus.session" | "achievement.earned" | ...
  label: string;
  started_at: string;
  ended_at?: string;
  duration_ms?: number;
  outcome?: "success" | "partial" | "failure" | "info";
  meta?: Record<string, unknown>;
}

const memory: TimelineEntry[] = [];
const MAX_IN_MEMORY = 500;

export function pushTimelineEntry(entry: Omit<TimelineEntry, "id"> & { id?: string }): TimelineEntry {
  const rec: TimelineEntry = {
    id: entry.id ?? `tl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
    ...entry,
  };
  memory.unshift(rec);
  if (memory.length > MAX_IN_MEMORY) memory.length = MAX_IN_MEMORY;
  return rec;
}

export interface TimelineQuery {
  from?: string | Date;
  to?: string | Date;
  modules?: string[];
  kinds?: string[];
  sources?: TimelineSource[];
  limit?: number;
}

function toTs(v?: string | Date): number | null {
  if (!v) return null;
  const d = v instanceof Date ? v : new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

function includeSession(entries: TimelineEntry[]): void {
  const s = getCurrentSession();
  if (!s) return;
  for (const a of s.activities) entries.push(activityToEntry(a));
}

function activityToEntry(a: SessionActivity): TimelineEntry {
  return {
    id: `act:${a.id}`,
    source: "activity",
    module: a.module,
    kind: a.kind,
    label: a.label,
    started_at: a.started_at,
    ended_at: a.ended_at,
    duration_ms: a.duration_ms,
    outcome: "info",
    meta: a.meta,
  };
}

export function queryTimeline(q: TimelineQuery = {}): TimelineEntry[] {
  const all: TimelineEntry[] = [];
  includeSession(all);
  all.push(...memory);
  const from = toTs(q.from), to = toTs(q.to);
  const filtered = all.filter(e => {
    const ts = new Date(e.started_at).getTime();
    if (from !== null && ts < from) return false;
    if (to !== null && ts > to) return false;
    if (q.modules && !q.modules.includes(e.module)) return false;
    if (q.kinds && !q.kinds.includes(e.kind)) return false;
    if (q.sources && !q.sources.includes(e.source)) return false;
    return true;
  });
  filtered.sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
  return typeof q.limit === "number" ? filtered.slice(0, q.limit) : filtered;
}

export function clearTimelineMemory(): void { memory.length = 0; }
