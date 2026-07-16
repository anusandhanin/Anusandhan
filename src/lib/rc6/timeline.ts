/**
 * RC6 — Learning Journey Timeline.
 *
 * Deterministic composer that merges heterogenous learning events
 * (uploads, generations, completions, mastery bumps, mocks,
 * revisions) into one chronologically sorted feed the whole app
 * can render identically.
 */

import type { TimelineEntry, TimelineEntryKind } from "./types";

export type TimelineSource = {
  kind: TimelineEntryKind;
  entries: Array<Omit<TimelineEntry, "kind">>;
};

export function buildTimeline(sources: TimelineSource[], limit = 50): TimelineEntry[] {
  const all: TimelineEntry[] = [];
  for (const src of sources) {
    for (const e of src.entries) all.push({ ...e, kind: src.kind });
  }
  return all
    .filter((e) => !!e.at)
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, limit);
}

export function groupTimelineByDay(entries: TimelineEntry[]): Array<{ day: string; entries: TimelineEntry[] }> {
  const map = new Map<string, TimelineEntry[]>();
  for (const e of entries) {
    const day = e.at.slice(0, 10);
    if (!map.has(day)) map.set(day, []);
    map.get(day)!.push(e);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, es]) => ({ day, entries: es }));
}
