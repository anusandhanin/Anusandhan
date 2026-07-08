// Classroom persistent context — remembers the last chapter the student
// opened so "Continue in Classroom" resumes without re-selecting.
// Backwards-compatible with study-hub slugs.

const KEY = "anusandhan.classroom.lastChapter.v1";

export type LastChapter = {
  slug: string;
  label: string;
  openedAt: number;
  stage?: string;
};

export function getLastChapter(): LastChapter | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LastChapter;
    if (!parsed?.slug || !parsed?.label) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function setLastChapter(next: LastChapter): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}
