/**
 * Workspace Intelligence — chapter-scoped view over Adaptive Learning.
 *
 * Reuses `getTodayFocus` (which already computes MasteryProfiles) and slices
 * it into "why this chapter matters" + a small ranked list of related
 * recommendations. No new math, no new tables — a pure composition layer.
 */

import { getTodayFocus, type FocusItem } from "./service";

export type ChapterIntelligence = {
  primary: FocusItem | null;             // Focus item best matching this chapter, if any.
  recommendations: FocusItem[];          // 2–3 related next actions.
  fallbackReason: string;                // Used when we have no adaptive data yet.
  fallbackMinutes: number;
  allFocus: FocusItem[];                 // Raw pool (for Raman context).
};

function norm(s: string | null | undefined): string {
  return (s ?? "").trim().toLowerCase();
}

function matchesChapter(it: FocusItem, chapterLabel: string, subject: string | null): boolean {
  const c = norm(chapterLabel);
  const s = norm(subject);
  if (!c) return false;
  if (norm(it.chapter) === c) return true;
  if (norm(it.title) === c) return true;
  if (c.length > 4 && (norm(it.title).includes(c) || norm(it.chapter).includes(c))) return true;
  return s ? norm(it.subject) === s : false;
}

export async function getChapterIntelligence(
  chapter: { slug: string; label: string },
  subject: string | null,
): Promise<ChapterIntelligence> {
  const pool = await getTodayFocus(15);
  const primary =
    pool.find((it) => matchesChapter(it, chapter.label, subject)) ?? null;

  // Recommendations: prefer same subject, exclude primary, cap at 3.
  const rest = pool.filter((it) => it.conceptId !== primary?.conceptId);
  const sameSubject = subject
    ? rest.filter((it) => norm(it.subject) === norm(subject))
    : [];
  const recommendations = (sameSubject.length ? sameSubject : rest).slice(0, 3);

  return {
    primary,
    recommendations,
    fallbackReason:
      "This chapter is on your active track. Start with a short read, then attempt a few flashcards to seed adaptive tracking.",
    fallbackMinutes: 20,
    allFocus: pool,
  };
}
