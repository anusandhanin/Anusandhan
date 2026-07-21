// Ask Raman — Learning Coach: derives goal, progress, streak, revision,
// weak/strong areas, insights, milestones. Pure client-side heuristics
// over Learning Memory + Conversation Memory. No blocking calls.

import { listMemory, type LearningMemoryEntry } from "./learning-memory";
import type { ConversationMemory } from "./conversation-memory";
import type { Artifact } from "./artifacts";
import type { DoubtMessage } from "@/lib/doubt-solver";

const STREAK_KEY = "anusandhan.raman.coach.streak.v1";
const MILESTONES_KEY = "anusandhan.raman.coach.milestones.v1";
const DIFFICULTY_KEY = "anusandhan.raman.coach.difficulty.v1";

export type CoachSnapshot = {
  goal: { title: string; detail: string; targetMinutes: number };
  progress: { percent: number; concepts: number; artifacts: number };
  streak: { days: number; today: boolean };
  revisionDue: LearningMemoryEntry[];
  weakConcepts: LearningMemoryEntry[];
  strongConcepts: LearningMemoryEntry[];
  estMinutesLeft: number;
};

export type CoachInputs = {
  memory: ConversationMemory | null;
  artifacts: Artifact[];
  messages: DoubtMessage[];
  subject?: string;
  chapter?: string;
};

/* -------------------------- Streak (day-based) --------------------------- */

type StreakStore = { lastActive: string; days: number };

function today(): string { return new Date().toISOString().slice(0, 10); }
function yday(): string { const d = new Date(); d.setDate(d.getDate() - 1); return d.toISOString().slice(0, 10); }

export function readStreak(): { days: number; today: boolean } {
  if (typeof window === "undefined") return { days: 0, today: false };
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    const s = raw ? (JSON.parse(raw) as StreakStore) : null;
    if (!s) return { days: 0, today: false };
    return { days: s.days, today: s.lastActive === today() };
  } catch { return { days: 0, today: false }; }
}

export function markStudyActivity() {
  if (typeof window === "undefined") return;
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    const s = raw ? (JSON.parse(raw) as StreakStore) : null;
    const t = today();
    if (!s) { window.localStorage.setItem(STREAK_KEY, JSON.stringify({ lastActive: t, days: 1 })); return; }
    if (s.lastActive === t) return;
    const days = s.lastActive === yday() ? s.days + 1 : 1;
    window.localStorage.setItem(STREAK_KEY, JSON.stringify({ lastActive: t, days }));
  } catch { /* ignore */ }
}

/* ------------------------------ Snapshot -------------------------------- */

export function buildCoachSnapshot(inp: CoachInputs): CoachSnapshot {
  const all = listMemory();
  const scope = (e: LearningMemoryEntry) =>
    (!inp.subject || (e.subject ?? "").toLowerCase() === inp.subject.toLowerCase());

  const now = Date.now();
  const dayMs = 86_400_000;

  const revisionDue = all
    .filter((e) => scope(e) && !e.weak && e.strength >= 0.35 && (now - e.updatedAt) >= 2 * dayMs)
    .slice(0, 6);
  const weakConcepts = all.filter((e) => scope(e) && (e.weak || e.strength < 0.35)).slice(0, 6);
  const strongConcepts = all.filter((e) => scope(e) && e.strength >= 0.75).slice(0, 6);

  const conceptCount = inp.memory?.concepts.length ?? 0;
  const artifactCount = inp.artifacts.length;
  const goalTargetMin = 30;
  const progressPercent = Math.min(100, Math.round(
    ((inp.messages.filter((m) => m.role === "assistant").length * 8) + artifactCount * 12 + conceptCount * 3),
  ));

  const goal = deriveGoal(inp);
  const estMinutesLeft = Math.max(0, goalTargetMin - Math.round((progressPercent / 100) * goalTargetMin));

  return {
    goal: { ...goal, targetMinutes: goalTargetMin },
    progress: { percent: progressPercent, concepts: conceptCount, artifacts: artifactCount },
    streak: readStreak(),
    revisionDue, weakConcepts, strongConcepts,
    estMinutesLeft,
  };
}

function deriveGoal(inp: CoachInputs): { title: string; detail: string } {
  if (inp.chapter) {
    return { title: `Master ${inp.chapter}`, detail: `Build a clear picture of ${inp.chapter}${inp.subject ? ` in ${inp.subject}` : ""}.` };
  }
  if (inp.memory?.concepts.length) {
    return { title: `Deepen ${inp.memory.concepts[0]}`, detail: "Continue where you left off." };
  }
  return { title: "Start a focused session", detail: "Pick a topic and Raman will guide the flow." };
}

/* ---------------------------- Smart Next Step --------------------------- */

export type NextStep = {
  label: string;
  detail: string;
  prompt: string;
  icon: "practice" | "flashcards" | "mindmap" | "revise" | "continue" | "read";
};

export function nextStep(inp: CoachInputs & { lastAnswer?: string; lastConcept?: string }): NextStep | null {
  const concept = inp.lastConcept ?? inp.memory?.concepts[0] ?? inp.chapter;
  if (!concept) return null;

  const artsForConcept = inp.artifacts.filter((a) => a.title.toLowerCase().includes(concept.toLowerCase()));
  const hasFlashcards = artsForConcept.some((a) => a.kind === "flashcards");
  const hasMindMap = artsForConcept.some((a) => a.kind === "mindmap");
  const hasQuiz = artsForConcept.some((a) => a.kind === "quiz");
  const weak = listMemory().find((e) => e.title.toLowerCase() === concept.toLowerCase())?.weak;

  if (weak && !hasMindMap) {
    return { label: `Create a Mind Map for ${concept}`, detail: "You've struggled here — a visual will help.", prompt: `Create a mind map for ${concept}.`, icon: "mindmap" };
  }
  if (!hasFlashcards) {
    return { label: `Generate Flashcards on ${concept}`, detail: "Lock in the key ideas for tomorrow's revision.", prompt: `Make 10 flashcards on ${concept}.`, icon: "flashcards" };
  }
  if (!hasQuiz) {
    return { label: `Practice 5 Questions`, detail: `Test what you learned about ${concept}.`, prompt: `Give me 5 exam-style practice questions on ${concept} with concise answers.`, icon: "practice" };
  }
  return { label: `Continue with ${concept}`, detail: "Extend the next logical concept.", prompt: `What is the next concept I should learn after ${concept}, and why?`, icon: "continue" };
}

/* --------------------------- Learning Gaps ------------------------------ */

export type LearningGap = { title: string; reason: string; prompt: string };

const PREREQUISITE_HINTS: Array<{ needle: RegExp; suggests: LearningGap[] }> = [
  { needle: /kirchhoff|kvl|kcl/i, suggests: [
    { title: "Ohm's Law", reason: "Foundation for circuit analysis.", prompt: "Explain Ohm's Law with two worked examples." },
    { title: "Series & Parallel resistors", reason: "Kirchhoff builds on network reduction.", prompt: "Explain series vs parallel resistors and when each formula applies." },
  ]},
  { needle: /thermodynamics|entropy|enthalpy/i, suggests: [
    { title: "First Law of Thermodynamics", reason: "Required before entropy makes intuitive sense.", prompt: "Explain the First Law of Thermodynamics with one example." },
  ]},
  { needle: /derivative|differenti/i, suggests: [
    { title: "Limits", reason: "Derivatives are defined via limits.", prompt: "Explain limits from scratch with an intuitive example." },
  ]},
];

export function detectGaps(text: string): LearningGap[] {
  const out: LearningGap[] = [];
  for (const rule of PREREQUISITE_HINTS) if (rule.needle.test(text)) out.push(...rule.suggests);
  return out.slice(0, 3);
}

/* --------------------------- Difficulty Levels -------------------------- */

export const DIFFICULTY_LEVELS = [
  { id: "beginner",   label: "Beginner",     detail: "Plain-language, no jargon" },
  { id: "school",     label: "School",       detail: "Class 9–12 style" },
  { id: "board",      label: "Board Exam",   detail: "CBSE/ISC exam depth" },
  { id: "jee",        label: "JEE / NEET",   detail: "Competitive rigor" },
  { id: "upsc",       label: "UPSC / PSC",   detail: "Analytical, exam-linked" },
  { id: "engg",       label: "Engineering",  detail: "Applied, derivation-heavy" },
  { id: "advanced",   label: "Advanced",     detail: "Graduate depth" },
] as const;

export type DifficultyId = typeof DIFFICULTY_LEVELS[number]["id"];

export function loadDifficulty(): DifficultyId {
  if (typeof window === "undefined") return "school";
  try { return (window.localStorage.getItem(DIFFICULTY_KEY) as DifficultyId | null) ?? "school"; } catch { return "school"; }
}
export function saveDifficulty(d: DifficultyId) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(DIFFICULTY_KEY, d); } catch { /* ignore */ }
}

export function difficultyRegeneratePrompt(question: string | undefined, level: DifficultyId): string {
  const meta = DIFFICULTY_LEVELS.find((l) => l.id === level)!;
  const stem = question?.trim() || "the previous question";
  return `Re-explain your last answer to "${stem}" at a ${meta.label} level (${meta.detail}). Keep the same topic. Only change the depth, vocabulary and examples — not the underlying facts.`;
}

/* --------------------------- Milestones --------------------------------- */

export type Milestone = { id: string; title: string; detail: string; at: number };

const MILESTONE_RULES: Array<(inp: CoachInputs) => Milestone | null> = [
  ({ artifacts }) => artifacts.filter((a) => a.kind === "flashcards").length >= 10
    ? { id: "flashcards-100", title: "100 flashcards created", detail: "You've built a solid revision deck.", at: Date.now() } : null,
  ({ artifacts }) => artifacts.filter((a) => a.kind === "mindmap").length >= 10
    ? { id: "mindmaps-10", title: "10 mind maps drawn", detail: "You're thinking in structures.", at: Date.now() } : null,
];

export function checkMilestones(inp: CoachInputs): Milestone[] {
  if (typeof window === "undefined") return [];
  const already = readMilestones();
  const now: Milestone[] = [];
  for (const rule of MILESTONE_RULES) {
    const m = rule(inp);
    if (m && !already.some((x) => x.id === m.id)) now.push(m);
  }
  const streak = readStreak();
  if (streak.days >= 7 && !already.some((x) => x.id === "streak-7")) {
    now.push({ id: "streak-7", title: "7-day study streak", detail: "Consistency compounds.", at: Date.now() });
  }
  if (inp.memory && inp.memory.concepts.length >= 1 && !already.some((x) => x.id === "first-topic")) {
    now.push({ id: "first-topic", title: "First topic explored", detail: "You've started your learning graph.", at: Date.now() });
  }
  if (now.length) writeMilestones([...already, ...now]);
  return now;
}
function readMilestones(): Milestone[] {
  try { return JSON.parse(window.localStorage.getItem(MILESTONES_KEY) || "[]") as Milestone[]; } catch { return []; }
}
function writeMilestones(v: Milestone[]) {
  try { window.localStorage.setItem(MILESTONES_KEY, JSON.stringify(v.slice(-30))); } catch { /* ignore */ }
}

/* --------------------------- Insights & Motivation ---------------------- */

export type Insight = { title: string; tone: "up" | "flat" | "warn" };

export function insights(inp: CoachInputs): Insight[] {
  const out: Insight[] = [];
  const mem = listMemory();
  if (inp.subject) {
    const strong = mem.filter((e) => (e.subject ?? "").toLowerCase() === inp.subject!.toLowerCase() && e.strength >= 0.7).length;
    if (strong >= 3) out.push({ title: `You're improving in ${inp.subject}.`, tone: "up" });
  }
  const weak = mem.filter((e) => e.weak || e.strength < 0.35);
  if (weak[0]) out.push({ title: `${weak[0].title} needs more revision.`, tone: "warn" });
  const week = mem.filter((e) => Date.now() - e.updatedAt < 7 * 86_400_000);
  if (week.length) out.push({ title: `You practised ${week.length} concept${week.length === 1 ? "" : "s"} this week.`, tone: "flat" });
  return out.slice(0, 3);
}

export function motivation(inp: CoachInputs): string | null {
  const streak = readStreak();
  if (streak.days >= 3 && streak.today) return `Day ${streak.days} of your streak — nicely done.`;
  if (inp.artifacts.length >= 5) return `You've built ${inp.artifacts.length} study artifacts here. Keep the momentum.`;
  if (inp.memory && inp.memory.concepts.length >= 4) return `You're only a few concepts away from finishing this topic.`;
  return null;
}

/* ---------------------------- Exam awareness ---------------------------- */

export type ExamAwarenessTag = "frequent" | "high-weight" | "recent-pyq" | "priority";

const EXAM_HINTS: Array<{ needle: RegExp; tags: ExamAwarenessTag[]; note: string }> = [
  { needle: /kirchhoff|thermodynamics|photoelectric|semiconductor/i, tags: ["frequent", "high-weight"], note: "Appears in most physics papers." },
  { needle: /coordination compound|electrochemistry|thermochemistry/i, tags: ["frequent"], note: "Recurring chemistry theme." },
  { needle: /polity|constitution|fundamental right/i, tags: ["high-weight", "priority"], note: "Core UPSC weightage." },
];

export function examAwareness(text: string): { tags: ExamAwarenessTag[]; note: string } | null {
  for (const h of EXAM_HINTS) if (h.needle.test(text)) return { tags: h.tags, note: h.note };
  return null;
}
