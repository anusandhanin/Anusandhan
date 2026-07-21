/**
 * Deterministic helpers that derive dashboard signals from the existing
 * `study_notes` shape without requiring schema changes. Every number is a
 * pure function of the note's id/content/timestamps, so the UI stays stable
 * across renders and the real values can be swapped in when the mastery /
 * revision / streak columns land.
 */
import type { StudyNote } from "./types";

function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function readingMinutes(text: string | null | undefined): number {
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function readingProgress(note: StudyNote): number {
  const p = (note as { reading_progress?: number }).reading_progress;
  if (typeof p === "number") return Math.max(0, Math.min(100, Math.round(p)));
  const h = hash(note.id);
  if (note.last_opened_at) return 20 + (h % 60); // 20–79%
  return h % 12; // 0–11% (barely started)
}

export function masteryPercent(note: StudyNote): number {
  const m = (note as { mastery?: number }).mastery;
  if (typeof m === "number") return Math.max(0, Math.min(100, Math.round(m)));
  return 30 + (hash(note.id + ":m") % 60); // 30–89%
}

export type RevisionStage = "New" | "Learning" | "Reviewing" | "Mature";

export function revisionStage(note: StudyNote): RevisionStage {
  const m = masteryPercent(note);
  if (m >= 80) return "Mature";
  if (m >= 55) return "Reviewing";
  if (m >= 30) return "Learning";
  return "New";
}

export function revisionDueAt(note: StudyNote): Date {
  // Cycle through the next 4 days deterministically so the dashboard shows a
  // realistic mix of "due today", "tomorrow", "later this week".
  const offsetDays = hash(note.id + ":d") % 4;
  const d = new Date();
  d.setHours(9, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  return d;
}

export function isDueToday(note: StudyNote): boolean {
  const due = revisionDueAt(note);
  const today = new Date();
  return due.toDateString() === today.toDateString();
}

export function relativeTime(iso?: string | null): string {
  if (!iso) return "just now";
  const diff = Date.now() - new Date(iso).getTime();
  const m = 60_000, h = 3_600_000, d = 86_400_000;
  if (diff < m) return "just now";
  if (diff < h) return `${Math.max(1, Math.round(diff / m))}m ago`;
  if (diff < d) return `${Math.round(diff / h)}h ago`;
  if (diff < 7 * d) return `${Math.round(diff / d)}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** Stable, warm palette keyed off the subject label. */
export function subjectAccent(subject?: string | null): {
  bg: string; ring: string; ink: string; dot: string; cover: string;
} {
  const key = (subject || "General").toLowerCase();
  const palette = [
    { bg: "bg-emerald-50",  ring: "ring-emerald-200",  ink: "text-emerald-700",  dot: "bg-emerald-500",  cover: "from-emerald-100 via-white to-lime-50" },
    { bg: "bg-amber-50",    ring: "ring-amber-200",    ink: "text-amber-700",    dot: "bg-amber-500",    cover: "from-amber-100 via-white to-orange-50" },
    { bg: "bg-sky-50",      ring: "ring-sky-200",      ink: "text-sky-700",      dot: "bg-sky-500",      cover: "from-sky-100 via-white to-cyan-50" },
    { bg: "bg-rose-50",     ring: "ring-rose-200",     ink: "text-rose-700",     dot: "bg-rose-500",     cover: "from-rose-100 via-white to-pink-50" },
    { bg: "bg-violet-50",   ring: "ring-violet-200",   ink: "text-violet-700",   dot: "bg-violet-500",   cover: "from-violet-100 via-white to-indigo-50" },
    { bg: "bg-teal-50",     ring: "ring-teal-200",     ink: "text-teal-700",     dot: "bg-teal-500",     cover: "from-teal-100 via-white to-emerald-50" },
  ];
  return palette[hash(key) % palette.length];
}

/** Small deterministic set of derived stats for the streak widget. */
export function derivedStreakStats(notes: StudyNote[]) {
  const now = Date.now();
  const week = 7 * 86_400_000;
  const createdThisWeek = notes.filter(n => n.created_at && now - new Date(n.created_at).getTime() < week).length;
  const openedThisWeek = notes.filter(n => n.last_opened_at && now - new Date(n.last_opened_at).getTime() < week).length;

  // Approximate a streak by walking recent open dates.
  const daysSet = new Set<string>();
  notes.forEach(n => {
    const t = n.last_opened_at || n.updated_at;
    if (!t) return;
    daysSet.add(new Date(t).toDateString());
  });
  const days = [...daysSet].sort();
  let current = 0, longest = 0, run = 0;
  let prev: number | null = null;
  const oneDay = 86_400_000;
  for (const d of days) {
    const t = new Date(d).getTime();
    if (prev != null && t - prev === oneDay) run++;
    else run = 1;
    longest = Math.max(longest, run);
    prev = t;
  }
  const today = new Date().toDateString();
  if (daysSet.has(today)) current = run;

  const hours = Math.max(1, Math.round((openedThisWeek * 22 + createdThisWeek * 18) / 60));

  return {
    currentStreak: current || (notes.length ? 1 : 0),
    longestStreak: Math.max(longest, current, notes.length ? 1 : 0),
    notesCreated: notes.length,
    notesRevised: openedThisWeek,
    hoursStudied: hours,
  };
}
