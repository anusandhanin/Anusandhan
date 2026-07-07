// Raman Learning Journal — client-side long-term memory of the student's
// journey. Composes with server-side timeline (getTimeline) and weekly
// reports (getWeeklyReport); this module owns local-only concerns:
// reflections, pinned milestones, preferences, and privacy controls.
//
// Design: mirrors src/lib/raman-memory.ts — no backend migration, per-user
// localStorage key, safe on SSR. Extend later with a Supabase table without
// breaking the surface.

export type JournalEntryKind =
  | "milestone"
  | "reflection"
  | "achievement"
  | "note";

export type JournalEntry = {
  id: string;
  at: number; // epoch ms
  kind: JournalEntryKind;
  title: string;
  detail?: string;
  subject?: string;
  pinned?: boolean;
  meta?: Record<string, string | number | boolean>;
};

export type LearningPreferences = {
  explanationStyle?: "visual" | "worked-examples" | "concise" | "story";
  language?: string;
  quizDifficulty?: "easy" | "balanced" | "hard";
  preferredStudyTime?: "morning" | "afternoon" | "evening" | "late-night";
  typicalSessionMinutes?: number;
  preferredFormat?: "notes" | "flashcards" | "mind-maps" | "videos" | "quizzes";
};

export type MemoryCategory =
  | "preferences"
  | "reflections"
  | "milestones"
  | "achievements";

export type JournalState = {
  version: 1;
  entries: JournalEntry[];
  preferences: LearningPreferences;
  disabled: MemoryCategory[];
  seenMilestones: string[]; // stable milestone keys already awarded
  updatedAt: number;
};

const EMPTY: JournalState = {
  version: 1,
  entries: [],
  preferences: {},
  disabled: [],
  seenMilestones: [],
  updatedAt: 0,
};

const KEY = (userId: string) => `raman-journal:${userId}`;
const MAX_ENTRIES = 500;

function safeRead(userId: string): JournalState {
  if (typeof window === "undefined") return { ...EMPTY };
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    if (!raw) return { ...EMPTY };
    const parsed = JSON.parse(raw) as JournalState;
    if (parsed?.version !== 1) return { ...EMPTY };
    return { ...EMPTY, ...parsed };
  } catch {
    return { ...EMPTY };
  }
}

function safeWrite(userId: string, s: JournalState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY(userId), JSON.stringify(s));
  } catch {
    /* quota — ignore */
  }
}

function uid(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function readJournal(userId: string | null | undefined): JournalState {
  if (!userId) return { ...EMPTY };
  return safeRead(userId);
}

export function addJournalEntry(
  userId: string | null | undefined,
  entry: Omit<JournalEntry, "id" | "at"> & { at?: number },
): JournalEntry | null {
  if (!userId) return null;
  const s = safeRead(userId);
  if (s.disabled.includes(categoryFor(entry.kind))) return null;
  const created: JournalEntry = { id: uid(), at: entry.at ?? Date.now(), ...entry };
  s.entries = [created, ...s.entries].slice(0, MAX_ENTRIES);
  s.updatedAt = Date.now();
  safeWrite(userId, s);
  return created;
}

export function togglePin(userId: string, id: string): void {
  const s = safeRead(userId);
  s.entries = s.entries.map((e) => (e.id === id ? { ...e, pinned: !e.pinned } : e));
  s.updatedAt = Date.now();
  safeWrite(userId, s);
}

export function deleteEntry(userId: string, id: string): void {
  const s = safeRead(userId);
  s.entries = s.entries.filter((e) => e.id !== id);
  s.updatedAt = Date.now();
  safeWrite(userId, s);
}

export function setPreferences(userId: string, prefs: Partial<LearningPreferences>): void {
  const s = safeRead(userId);
  s.preferences = { ...s.preferences, ...prefs };
  s.updatedAt = Date.now();
  safeWrite(userId, s);
}

export function toggleCategory(userId: string, cat: MemoryCategory): void {
  const s = safeRead(userId);
  s.disabled = s.disabled.includes(cat)
    ? s.disabled.filter((c) => c !== cat)
    : [...s.disabled, cat];
  s.updatedAt = Date.now();
  safeWrite(userId, s);
}

function categoryFor(k: JournalEntryKind): MemoryCategory {
  if (k === "reflection") return "reflections";
  if (k === "milestone") return "milestones";
  if (k === "achievement") return "achievements";
  return "milestones";
}

// ─── Milestone auto-detection ───────────────────────────────────────────────
// Signals come from callers (stats, exam context). We only decide which
// milestones to fire and dedupe with seenMilestones.

export type MilestoneSignals = {
  totalQuestionsSolved?: number;
  streakDays?: number;
  masteredConcepts?: number;
  notesCreated?: number;
  flashcardDecks?: number;
  mindMaps?: number;
  mocksCompleted?: number;
  revisionCyclesCompleted?: number;
  examReadinessPct?: number;
  currentExam?: string | null;
};

const MILESTONE_RULES: {
  key: string;
  match: (s: MilestoneSignals) => boolean;
  title: (s: MilestoneSignals) => string;
  detail?: (s: MilestoneSignals) => string;
}[] = [
  { key: "first-note", match: (s) => (s.notesCreated ?? 0) >= 1, title: () => "First Note Created" },
  { key: "first-deck", match: (s) => (s.flashcardDecks ?? 0) >= 1, title: () => "First Flashcard Deck" },
  { key: "first-mind-map", match: (s) => (s.mindMaps ?? 0) >= 1, title: () => "First Mind Map" },
  { key: "first-mock", match: (s) => (s.mocksCompleted ?? 0) >= 1, title: () => "First Mock Completed" },
  { key: "first-revision", match: (s) => (s.revisionCyclesCompleted ?? 0) >= 1, title: () => "First Revision Cycle" },
  { key: "questions-100", match: (s) => (s.totalQuestionsSolved ?? 0) >= 100, title: () => "Solved 100 Questions" },
  { key: "questions-500", match: (s) => (s.totalQuestionsSolved ?? 0) >= 500, title: () => "Solved 500 Questions" },
  { key: "questions-1000", match: (s) => (s.totalQuestionsSolved ?? 0) >= 1000, title: () => "Solved 1,000 Questions" },
  { key: "streak-7", match: (s) => (s.streakDays ?? 0) >= 7, title: () => "7-Day Streak" },
  { key: "streak-30", match: (s) => (s.streakDays ?? 0) >= 30, title: () => "30-Day Streak" },
  { key: "streak-100", match: (s) => (s.streakDays ?? 0) >= 100, title: () => "100-Day Streak" },
  { key: "mastered-10", match: (s) => (s.masteredConcepts ?? 0) >= 10, title: () => "Mastered 10 Topics" },
  { key: "mastered-50", match: (s) => (s.masteredConcepts ?? 0) >= 50, title: () => "Mastered 50 Topics" },
  { key: "mastered-100", match: (s) => (s.masteredConcepts ?? 0) >= 100, title: () => "Mastered 100 Topics" },
  { key: "readiness-50", match: (s) => (s.examReadinessPct ?? 0) >= 50, title: (s) => `Exam Readiness ${Math.round(s.examReadinessPct ?? 0)}%` },
  { key: "readiness-80", match: (s) => (s.examReadinessPct ?? 0) >= 80, title: () => "Reached 80% Exam Readiness" },
];

export function checkMilestones(
  userId: string | null | undefined,
  signals: MilestoneSignals,
): JournalEntry[] {
  if (!userId) return [];
  const s = safeRead(userId);
  if (s.disabled.includes("milestones")) return [];
  const fresh: JournalEntry[] = [];
  for (const rule of MILESTONE_RULES) {
    if (s.seenMilestones.includes(rule.key)) continue;
    if (!rule.match(signals)) continue;
    const created: JournalEntry = {
      id: uid(),
      at: Date.now(),
      kind: "milestone",
      title: rule.title(signals),
      detail: rule.detail?.(signals),
      meta: { key: rule.key },
    };
    s.entries.unshift(created);
    s.seenMilestones.push(rule.key);
    fresh.push(created);
  }
  if (fresh.length) {
    s.entries = s.entries.slice(0, MAX_ENTRIES);
    s.updatedAt = Date.now();
    safeWrite(userId, s);
  }
  return fresh;
}

// Prompt-layer summary for Raman: preferences + last few reflections. Fed
// into system directive so responses adapt without exposing raw memory.
export function buildJournalHint(userId: string | null | undefined): string {
  if (!userId) return "";
  const s = safeRead(userId);
  const p = s.preferences;
  const bits: string[] = [];
  if (p.explanationStyle) bits.push(`prefers ${p.explanationStyle.replace("-", " ")} explanations`);
  if (p.preferredFormat) bits.push(`favours ${p.preferredFormat}`);
  if (p.quizDifficulty) bits.push(`quiz difficulty target: ${p.quizDifficulty}`);
  if (p.preferredStudyTime) bits.push(`studies best in the ${p.preferredStudyTime}`);
  const recentReflections = s.entries
    .filter((e) => e.kind === "reflection")
    .slice(0, 3)
    .map((e) => e.title);
  if (recentReflections.length) bits.push(`recent reflections: ${recentReflections.join("; ")}`);
  const pinned = s.entries.filter((e) => e.pinned).slice(0, 3).map((e) => e.title);
  if (pinned.length) bits.push(`pinned moments: ${pinned.join("; ")}`);
  if (!bits.length) return "";
  return (
    "Learning journal (silent context — reference at most one item naturally, never list; e.g. \"since you prefer worked examples...\", \"as you noted yesterday...\"): " +
    bits.join(". ") +
    "."
  );
}
