/**
 * Unified timeline composer.
 *
 * Normalises entries coming from RC6 (`buildTimeline` output) and
 * from `learning-timeline` (`queryTimeline`) into one shape the UI
 * can render identically. Pure; caller supplies both feeds.
 */
import type { TimelineEntry as RC6TimelineEntry } from "@/lib/rc6";
import type { TimelineEntry as UTLEntry } from "@/lib/learning-timeline";
import type { UnifiedTimelineEntry } from "./types";

function fromRC6(e: RC6TimelineEntry): UnifiedTimelineEntry {
  return {
    id: e.id,
    at: e.at,
    kind: e.kind,
    title: e.title,
    detail: e.detail,
    href: e.cta?.to,
    conceptIds: e.conceptIds,
    source: "rc6",
  };
}

function fromUTL(e: UTLEntry): UnifiedTimelineEntry {
  return {
    id: e.id,
    at: e.started_at,
    kind: `${e.module}.${e.kind}`,
    title: e.label,
    detail: e.outcome,
    source: "utl",
  };
}

function isRC6(e: RC6TimelineEntry | UTLEntry): e is RC6TimelineEntry {
  return (e as RC6TimelineEntry).at !== undefined;
}

export function mergeTimeline(
  entries: Array<RC6TimelineEntry | UTLEntry>,
  limit = 50,
): UnifiedTimelineEntry[] {
  return entries
    .map((e) => (isRC6(e) ? fromRC6(e) : fromUTL(e)))
    .filter((e) => !!e.at)
    .sort((a, b) => (a.at < b.at ? 1 : -1))
    .slice(0, limit);
}

export function groupByDay(
  entries: UnifiedTimelineEntry[],
): Array<{ day: string; entries: UnifiedTimelineEntry[] }> {
  const map = new Map<string, UnifiedTimelineEntry[]>();
  for (const e of entries) {
    const day = e.at.slice(0, 10);
    if (!map.has(day)) map.set(day, []);
    map.get(day)!.push(e);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1))
    .map(([day, es]) => ({ day, entries: es }));
}
