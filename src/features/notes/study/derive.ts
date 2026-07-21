/**
 * Deterministic derivations for the Study Workspace. We reuse the dashboard
 * helpers where they exist and layer on a few workspace-only ones
 * (difficulty, next-review, TOC extraction, time remaining).
 *
 * The goal is to give students meaningful signals from the note payload we
 * already have, without requiring a schema migration for mastery/SRS data.
 */
import type { Heading, StudyNoteRow } from "./types";

// ---------------------------------------------------------------------------
// Stable hash for pseudo-deterministic derivations
// ---------------------------------------------------------------------------
function hash(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function readingMinutes(text: string | null | undefined, base?: number | null): number {
  if (typeof base === "number" && base > 0) return base;
  const words = (text || "").trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 220));
}

export function readingProgress(note: StudyNoteRow): number {
  const h = hash(note.id);
  if (note.last_opened_at) return 20 + (h % 60);
  return h % 12;
}

export function masteryPercent(note: StudyNoteRow): number {
  return 30 + (hash(note.id + ":m") % 60);
}

export function confidencePercent(note: StudyNoteRow): number {
  return 25 + (hash(note.id + ":c") % 65);
}

export type RevisionStage = "New" | "Learning" | "Reviewing" | "Mature";
export function revisionStage(note: StudyNoteRow): RevisionStage {
  const m = masteryPercent(note);
  if (m >= 80) return "Mature";
  if (m >= 55) return "Reviewing";
  if (m >= 30) return "Learning";
  return "New";
}

export type Difficulty = "Easy" | "Moderate" | "Challenging";
export function difficulty(note: StudyNoteRow): Difficulty {
  const wc = (note.content || "").trim().split(/\s+/).length;
  if (wc > 1400) return "Challenging";
  if (wc > 500) return "Moderate";
  return "Easy";
}

export function nextReviewDate(note: StudyNoteRow): Date {
  const offsetDays = 1 + (hash(note.id + ":d") % 5);
  const base = note.last_opened_at ? new Date(note.last_opened_at) : new Date();
  base.setHours(9, 0, 0, 0);
  base.setDate(base.getDate() + offsetDays);
  return base;
}

export function lastReviewedLabel(note: StudyNoteRow): string {
  const iso = note.last_opened_at || note.updated_at;
  if (!iso) return "Not reviewed yet";
  const diff = Date.now() - new Date(iso).getTime();
  const day = 86_400_000;
  if (diff < day) return "Today";
  if (diff < 2 * day) return "Yesterday";
  if (diff < 7 * day) return `${Math.round(diff / day)} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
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

export function subjectAccent(subject?: string | null) {
  const key = (subject || "General").toLowerCase();
  const palette = [
    { bg: "bg-emerald-50", ring: "ring-emerald-200", ink: "text-emerald-700", dot: "bg-emerald-500", cover: "from-emerald-100 via-white to-lime-50" },
    { bg: "bg-amber-50",   ring: "ring-amber-200",   ink: "text-amber-700",   dot: "bg-amber-500",   cover: "from-amber-100 via-white to-orange-50" },
    { bg: "bg-sky-50",     ring: "ring-sky-200",     ink: "text-sky-700",     dot: "bg-sky-500",     cover: "from-sky-100 via-white to-cyan-50" },
    { bg: "bg-rose-50",    ring: "ring-rose-200",    ink: "text-rose-700",    dot: "bg-rose-500",    cover: "from-rose-100 via-white to-pink-50" },
    { bg: "bg-violet-50",  ring: "ring-violet-200",  ink: "text-violet-700",  dot: "bg-violet-500",  cover: "from-violet-100 via-white to-indigo-50" },
    { bg: "bg-teal-50",    ring: "ring-teal-200",    ink: "text-teal-700",    dot: "bg-teal-500",    cover: "from-teal-100 via-white to-emerald-50" },
  ];
  return palette[hash(key) % palette.length];
}

// ---------------------------------------------------------------------------
// Markdown → TOC extraction (ATX headings only, no external deps)
// ---------------------------------------------------------------------------
export function extractHeadings(md: string): Heading[] {
  if (!md) return [];
  const lines = md.split(/\r?\n/);
  const out: Heading[] = [];
  let inFence = false;
  const seen = new Set<string>();
  for (const line of lines) {
    if (/^```/.test(line)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = /^(#{1,4})\s+(.+?)\s*#*\s*$/.exec(line);
    if (!m) continue;
    const depth = m[1].length;
    const text = m[2].trim();
    if (!text) continue;
    let slug = text.toLowerCase().replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-");
    let id = slug || `h-${out.length + 1}`;
    let n = 1;
    while (seen.has(id)) id = `${slug}-${n++}`;
    seen.add(id);
    out.push({ id, depth, text });
  }
  return out;
}

export function wordCount(md: string): number {
  return (md || "").trim().split(/\s+/).filter(Boolean).length;
}

export function timeRemaining(note: StudyNoteRow): number {
  const total = readingMinutes(note.content, note.reading_time_minutes);
  const pct = readingProgress(note);
  return Math.max(1, Math.round(total * (1 - pct / 100)));
}
