/**
 * Recent activity timeline for a single infographic.
 * Consumers push entries; UI renders them chronologically.
 */

export type ActivityKind =
  | "generated" | "edited" | "printed" | "reviewed" | "shared"
  | "studied" | "quiz-taken" | "flashcards-reviewed";

export interface ActivityEntry {
  id: string;
  artifactId: string;
  kind: ActivityKind;
  at: string;
  label: string;
  detail?: string;
  meta?: Record<string, unknown>;
}

export function pushActivity(
  log: ActivityEntry[],
  entry: Omit<ActivityEntry, "id" | "at"> & { at?: string },
): ActivityEntry[] {
  const full: ActivityEntry = {
    id: crypto.randomUUID?.() ?? String(Math.random()),
    at: entry.at ?? new Date().toISOString(),
    ...entry,
  };
  return [full, ...log].slice(0, 200);
}

export function groupByDay(entries: ActivityEntry[]): Record<string, ActivityEntry[]> {
  const out: Record<string, ActivityEntry[]> = {};
  for (const e of entries) {
    const key = e.at.slice(0, 10);
    (out[key] ||= []).push(e);
  }
  return out;
}
