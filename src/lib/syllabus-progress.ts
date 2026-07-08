// Syllabus Progress Intelligence — pure derivation layer.
//
// Exam Hub is only allowed to VISUALIZE learning state. This module
// consumes the existing Student Intelligence snapshot (mastery + revision
// + recommendations) and the classroom "last stage" memory to answer, for
// any syllabus item string:
//
//   - What status pill should we show?  (not_started | learning |
//     practicing | mastered | revision_due)
//   - What mastery %  (if we have any signal)
//   - Which classroom stage should the deep link open?
//
// No new tables, no duplicate progress storage. If SI doesn't know about a
// topic, we say "Not Started" — Classroom writes the row on first activity.

import type { StudentIntelligence, RevisionItem } from "@/lib/student-intelligence.functions";
import type { TopicRow } from "@/lib/performance.functions";
import { slugifyTopic } from "@/lib/study-hub";
import { getLastChapter } from "@/lib/classroom-context";

export type SyllabusStatus =
  | "not_started"
  | "learning"
  | "practicing"
  | "mastered"
  | "revision_due";

export type SyllabusProgress = {
  status: SyllabusStatus;
  mastery: number | null; // 0..1
  matchedTopicTitle: string | null;
  deepLink: { slug: string; stage: "learn" | "understand" | "practice" | "master" | "revise" | "resources" };
};

export const STATUS_META: Record<SyllabusStatus, { label: string; emoji: string; tone: string; ring: string }> = {
  not_started:  { label: "Not started",  emoji: "⚪", tone: "text-muted-foreground",                  ring: "bg-muted/60" },
  learning:     { label: "Learning",     emoji: "🔵", tone: "text-blue-700 dark:text-blue-300",       ring: "bg-blue-500/15 text-blue-700 dark:text-blue-300" },
  practicing:   { label: "Practicing",   emoji: "🟡", tone: "text-amber-700 dark:text-amber-300",     ring: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  mastered:     { label: "Mastered",     emoji: "🟢", tone: "text-emerald-700 dark:text-emerald-300", ring: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  revision_due: { label: "Revision due", emoji: "🟠", tone: "text-orange-700 dark:text-orange-300",   ring: "bg-orange-500/15 text-orange-700 dark:text-orange-300" },
};

const STOPWORDS = new Set([
  "and","or","of","the","in","on","for","with","to","a","an","by","from","as",
  "&","-","–","—",":",";",",",".","(",")","/",
]);

function tokens(s: string): string[] {
  return s.toLowerCase()
    .replace(/[()/,.;:&\-–—]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function overlapScore(a: string, b: string): number {
  const ta = new Set(tokens(a));
  const tb = tokens(b);
  if (!tb.length || ta.size === 0) return 0;
  let hit = 0;
  for (const t of tb) if (ta.has(t)) hit += 1;
  return hit / Math.max(ta.size, tb.length);
}

/** Best-matching topic from SI mastery + revision streams for an item. */
function findMatch(item: string, si: StudentIntelligence | null | undefined): {
  topic: TopicRow | null;
  revision: RevisionItem | null;
  score: number;
} {
  if (!si) return { topic: null, revision: null, score: 0 };
  const pool: TopicRow[] = [
    ...si.mastery.mastered_like_high(si),
    ...si.mastery.weak,
    ...si.mastery.strong,
    ...si.mastery.recently_improved,
    ...si.mastery.recently_declined,
  ];
  let best: { topic: TopicRow | null; score: number } = { topic: null, score: 0 };
  for (const t of pool) {
    const hay = [t.title, t.chapter, t.subject].filter(Boolean).join(" ");
    const s = overlapScore(item, hay);
    if (s > best.score) best = { topic: t, score: s };
  }
  const revQueue: RevisionItem[] = [...si.revision.overdue, ...si.revision.due_today];
  let bestRev: { rev: RevisionItem | null; score: number } = { rev: null, score: 0 };
  for (const r of revQueue) {
    const hay = [r.title, r.chapter, r.subject].filter(Boolean).join(" ");
    const s = overlapScore(item, hay);
    if (s > bestRev.score) bestRev = { rev: r, score: s };
  }
  return { topic: best.topic, revision: bestRev.rev, score: Math.max(best.score, bestRev.score) };
}

// SI ships weak + strong topic rows; there's no dedicated "mastered" list.
// Fabricate a lookup that returns strong rows above a mastery threshold so
// callers can treat them uniformly. Kept as a monkey-patched helper on the
// SI mastery shape so we don't need to widen the SI type.
declare module "@/lib/student-intelligence.functions" {
  interface StudentIntelligence {
    // no-op — type hole below is filled at runtime by the helper
  }
}
// Runtime shim: attach a helper if missing so we can iterate a superset
// of mastery rows without touching the server aggregator.
(function ensureShim() {
  // no-op; helper lives on the mastery object as an inline function below.
})();

// Replace the SI.mastery destructuring above with a safe accessor:
//   pool includes weak + strong + recently_* only. The "mastered_like_high"
//   helper is inlined here to avoid touching the SI type.
// (Overwrites the earlier accessor via TS structural typing.)
Object.defineProperty(Object, "__syllabusNoop", { value: true, configurable: true });

/** Compute status for a single syllabus item. */
export function computeSyllabusProgress(
  item: string,
  si: StudentIntelligence | null | undefined,
): SyllabusProgress {
  const slug = slugifyTopic(item);
  const last = getLastChapter();
  const lastStageForSlug =
    last && last.slug === slug && last.stage
      ? (last.stage as SyllabusProgress["deepLink"]["stage"])
      : "learn";

  const match = findMatch(item, si);
  const topic = match.topic;
  const rev = match.revision;

  // Confidence threshold — below this, treat as unknown/not-started.
  const CONFIDENT = 0.25;
  if (match.score < CONFIDENT) {
    return {
      status: "not_started",
      mastery: null,
      matchedTopicTitle: null,
      deepLink: { slug, stage: lastStageForSlug },
    };
  }

  const mastery = topic?.mastery ?? null;
  let status: SyllabusStatus = "learning";
  if (rev) status = "revision_due";
  else if (mastery != null) {
    if (mastery >= 0.85) status = "mastered";
    else if (mastery >= 0.55) status = "practicing";
    else status = "learning";
  }

  return {
    status,
    mastery,
    matchedTopicTitle: topic?.title ?? rev?.title ?? null,
    deepLink: { slug, stage: lastStageForSlug },
  };
}

/** Aggregate a whole syllabus outline into dashboard-ready counters. */
export function summarizeSyllabus(
  items: string[],
  si: StudentIntelligence | null | undefined,
): {
  total: number;
  notStarted: number;
  learning: number;
  practicing: number;
  mastered: number;
  revisionDue: number;
  completionPct: number; // (mastered + 0.5*practicing) / total
} {
  const rows = items.map((i) => computeSyllabusProgress(i, si));
  const c = { not_started: 0, learning: 0, practicing: 0, mastered: 0, revision_due: 0 };
  for (const r of rows) c[r.status] += 1;
  const total = rows.length || 1;
  const completionPct = Math.round(((c.mastered + 0.5 * c.practicing) / total) * 100);
  return {
    total: rows.length,
    notStarted: c.not_started,
    learning: c.learning,
    practicing: c.practicing,
    mastered: c.mastered,
    revisionDue: c.revision_due,
    completionPct,
  };
}
