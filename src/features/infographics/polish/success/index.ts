/**
 * Success moments — celebrate learning milestones with subtle confetti
 * and achievement cards, integrated with XP.
 */

export type MilestoneId =
  | "first-infographic"
  | "tenth-infographic"
  | "first-export"
  | "first-print"
  | "study-100-min";

export interface Milestone {
  id: MilestoneId;
  title: string;
  body: string;
  xp: number;
  confetti: "subtle" | "burst";
}

export const MILESTONES: Record<MilestoneId, Milestone> = {
  "first-infographic": {
    id: "first-infographic",
    title: "First infographic",
    body: "You made your first artifact. Many more to come.",
    xp: 25,
    confetti: "subtle",
  },
  "tenth-infographic": {
    id: "tenth-infographic",
    title: "10 infographics",
    body: "You've built a shelf worth revisiting.",
    xp: 100,
    confetti: "burst",
  },
  "first-export": {
    id: "first-export",
    title: "First export",
    body: "Shared knowledge multiplies.",
    xp: 15,
    confetti: "subtle",
  },
  "first-print": {
    id: "first-print",
    title: "First print",
    body: "Paper never lies. Great for revision.",
    xp: 15,
    confetti: "subtle",
  },
  "study-100-min": {
    id: "study-100-min",
    title: "100 study minutes",
    body: "Consistency compounds.",
    xp: 50,
    confetti: "burst",
  },
};

const STORAGE_KEY = "infographics.milestones.v1";

export function unlocked(id: MilestoneId): boolean {
  if (typeof window === "undefined") return false;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const set = new Set<string>(raw ? (JSON.parse(raw) as string[]) : []);
    return set.has(id);
  } catch {
    return false;
  }
}

export function unlock(id: MilestoneId): Milestone | null {
  if (typeof window === "undefined") return null;
  if (unlocked(id)) return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const arr = raw ? (JSON.parse(raw) as string[]) : [];
    arr.push(id);
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(arr));
    return MILESTONES[id];
  } catch {
    return null;
  }
}
