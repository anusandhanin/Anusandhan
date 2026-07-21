// AI Daily Study Plan — the "Brain" of Anusandhan.
//
// Pure, deterministic engine that turns Learning Engine signals + due
// flashcards + weak topics + upcoming exams + a time budget into an
// intelligent, adaptive daily study plan and a rolling week schedule.
//
// This module does not touch the DB directly (except reading due flashcards
// from Supabase). All persistence for completion / redistribution lives in
// localStorage so the plan can regenerate freely without side-effects.

import { supabase } from "@/integrations/supabase/client";
import { estimateRetention, isDue } from "@/lib/srs";
import type { LearnerStats, DailyMission, Recommendations } from "@/lib/learning-engine";

export type PlanMode =
  | "daily"        // Daily Learning — balanced mix
  | "exam"         // Exam Preparation — heavy on weak-topic drills + mocks
  | "revision"    // Revision Week — flashcards + past notes
  | "catchup"     // Weekend Catch-up — clear backlog
  | "crash"       // Crash Course — high-intensity short window
  | "slow"        // Slow & Steady — small daily commitment
  | "custom";     // User-defined budget

export type PlanTaskKind =
  | "read"      // read notes / PDF chapter
  | "ask"       // ask Raman about a topic
  | "quiz"      // solve quiz questions
  | "review"    // flashcard review
  | "revise"    // revise notes
  | "pdf"       // continue a PDF
  | "reflect"   // short reflection / summary
  | "break";

export type PlanPriority = "high" | "medium" | "low";

export interface PlanTask {
  id: string;
  kind: PlanTaskKind;
  title: string;
  minutes: number;
  priority: PlanPriority;
  topic?: string | null;
  reason?: string;                 // why the Brain scheduled this
  href?: string;                   // deep link into the relevant module
  source?: "engine" | "mission" | "flashcards" | "notes" | "pdf" | "quiz" | "exam";
  scheduledDate: string;           // YYYY-MM-DD (local)
  redistributed?: boolean;         // rolled over from a previous day
}

export interface DailyPlan {
  date: string;
  mode: PlanMode;
  budgetMinutes: number;
  estimatedMinutes: number;
  tasks: PlanTask[];
  focusTopic: string | null;
  greeting: string;
  recommendations: string[];       // proactive short lines from the Brain
  signals: {
    readiness: number;
    momentum: number;
    consistency: number;
    burnout: number;
    retention: number;
    weakTopics: string[];
    strongTopics: string[];
  };
}

export interface WeekPlan {
  days: DailyPlan[];
  totalMinutes: number;
}

// -------------------- Time estimation --------------------

const AVG: Record<PlanTaskKind, number> = {
  read: 25,
  ask: 8,
  quiz: 15,
  review: 10,
  revise: 15,
  pdf: 30,
  reflect: 5,
  break: 5,
};

/** Learn from actual behaviour: adjust averages using a rolling ratio. */
export function estimateMinutes(
  kind: PlanTaskKind,
  history?: { planned: number; actual: number }[],
): number {
  const base = AVG[kind];
  if (!history || history.length === 0) return base;
  const ratios = history
    .filter((h) => h.planned > 0 && h.actual > 0)
    .map((h) => h.actual / h.planned);
  if (!ratios.length) return base;
  const avg = ratios.reduce((a, b) => a + b, 0) / ratios.length;
  return Math.max(3, Math.round(base * Math.max(0.5, Math.min(2, avg))));
}

// -------------------- Mode → mix --------------------

interface Mix {
  read: number; ask: number; quiz: number; review: number; revise: number; pdf: number; reflect: number;
}
const MIX: Record<PlanMode, Mix> = {
  daily:   { read: 0.22, ask: 0.08, quiz: 0.18, review: 0.20, revise: 0.15, pdf: 0.12, reflect: 0.05 },
  exam:    { read: 0.15, ask: 0.05, quiz: 0.35, review: 0.20, revise: 0.15, pdf: 0.05, reflect: 0.05 },
  revision:{ read: 0.10, ask: 0.05, quiz: 0.15, review: 0.35, revise: 0.30, pdf: 0.00, reflect: 0.05 },
  catchup: { read: 0.15, ask: 0.05, quiz: 0.20, review: 0.25, revise: 0.15, pdf: 0.15, reflect: 0.05 },
  crash:   { read: 0.10, ask: 0.05, quiz: 0.40, review: 0.25, revise: 0.15, pdf: 0.00, reflect: 0.05 },
  slow:    { read: 0.30, ask: 0.10, quiz: 0.15, review: 0.20, revise: 0.15, pdf: 0.05, reflect: 0.05 },
  custom:  { read: 0.20, ask: 0.10, quiz: 0.20, review: 0.20, revise: 0.15, pdf: 0.10, reflect: 0.05 },
};

// -------------------- Local persistence --------------------

const COMPLETION_KEY = "anusandhan.plan.completion.v1";
const CARRY_KEY = "anusandhan.plan.carryover.v1";
const MODE_KEY = "anusandhan.plan.mode.v1";

type CompletionMap = Record<string, Record<string, { done: boolean; actualMinutes?: number; at: string }>>;

function safeGet<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try { return JSON.parse(window.localStorage.getItem(key) || "") ?? fallback; }
  catch { return fallback; }
}
function safeSet(key: string, value: unknown): void {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(key, JSON.stringify(value)); } catch { /* ignore */ }
}

export function loadCompletion(): CompletionMap { return safeGet<CompletionMap>(COMPLETION_KEY, {}); }
export function markTaskComplete(date: string, taskId: string, done: boolean, actualMinutes?: number): void {
  const all = loadCompletion();
  all[date] = all[date] || {};
  all[date][taskId] = { done, actualMinutes, at: new Date().toISOString() };
  safeSet(COMPLETION_KEY, all);
}
export function isTaskComplete(date: string, taskId: string): boolean {
  return !!loadCompletion()[date]?.[taskId]?.done;
}

export function loadPreferredMode(): PlanMode {
  return (safeGet<PlanMode>(MODE_KEY, "daily")) || "daily";
}
export function savePreferredMode(mode: PlanMode): void { safeSet(MODE_KEY, mode); }

/** Anything incomplete from the previous day rolls forward with lower priority. */
function collectCarryover(today: string): PlanTask[] {
  const stored = safeGet<PlanTask[]>(CARRY_KEY, []);
  return stored.filter((t) => t.scheduledDate !== today);
}
function persistCarryover(tasks: PlanTask[]): void { safeSet(CARRY_KEY, tasks); }

// -------------------- Signal helpers --------------------

function todayISO(d: Date = new Date()): string {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, "0"); const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}
function addDays(d: Date, n: number): Date { const c = new Date(d); c.setDate(c.getDate() + n); return c; }

function greetingFor(name?: string | null): string {
  const h = new Date().getHours();
  const who = name ? `, ${name.split(" ")[0]}` : "";
  if (h < 5)  return `Still up${who}?`;
  if (h < 12) return `Good morning${who} 👋`;
  if (h < 17) return `Good afternoon${who} 👋`;
  if (h < 21) return `Good evening${who} 👋`;
  return `Good night${who} 🌙`;
}

// -------------------- Due flashcards --------------------

export async function countDueFlashcards(userId: string): Promise<number> {
  const nowIso = new Date().toISOString();
  const { count } = await supabase
    .from("ai_flashcard_reviews")
    .select("card_id", { count: "exact", head: true })
    .eq("user_id", userId)
    .lte("next_review_at", nowIso);
  return count ?? 0;
}

/** Estimate weakest retention from recent flashcard reviews (0..1 lower is weaker). */
export async function retentionSignal(userId: string): Promise<number> {
  const { data } = await supabase
    .from("ai_flashcard_reviews")
    .select("last_reviewed_at, stability, interval_days")
    .eq("user_id", userId)
    .order("last_reviewed_at", { ascending: false })
    .limit(80);
  if (!data || !data.length) return 0.9;
  const rs = data.map((r) => estimateRetention({
    last_reviewed_at: r.last_reviewed_at,
    stability: r.stability ?? undefined,
    interval_days: r.interval_days ?? undefined,
  }));
  return rs.reduce((a, b) => a + b, 0) / rs.length;
}

// -------------------- Plan generator --------------------

export interface BuildPlanInput {
  userId: string | null;
  displayName?: string | null;
  date?: Date;
  mode: PlanMode;
  budgetMinutes: number;
  stats: LearnerStats | null;
  mission: DailyMission | null;
  recommendations: Recommendations | null;
  dueFlashcards?: number;
  retention?: number;
  examInDays?: number | null;    // days until nearest exam if known
  openPdfs?: Array<{ id: string; title: string; page?: number | null }>;
  weakTopicsOverride?: string[];
}

function pickN<T>(arr: T[], n: number): T[] { return arr.slice(0, Math.max(0, n)); }

export function buildDailyPlan(input: BuildPlanInput): DailyPlan {
  const date = todayISO(input.date ?? new Date());
  const stats = input.stats;
  const weak = (input.weakTopicsOverride ?? (stats?.weak_topics as string[] | null) ?? []).filter(Boolean);
  const strong = ((stats?.strong_topics as string[] | null) ?? []).filter(Boolean);
  const readiness = Number(stats?.exam_readiness ?? 0);
  const momentum = Number(stats?.learning_momentum ?? 0);
  const consistency = Number(stats?.study_consistency ?? 0);
  const burnout = Number(stats?.burnout_risk ?? 0);
  const retention = input.retention ?? Number(stats?.knowledge_retention ?? 0.8);
  const focus = weak[0] ?? stats?.recommended_next_topic ?? null;
  const budget = Math.max(10, Math.min(240, input.budgetMinutes));

  // Mode escalation: exam within 30 days shifts toward exam mode intensity.
  let mode: PlanMode = input.mode;
  if (input.examInDays != null && input.examInDays <= 7 && mode !== "crash") mode = "crash";
  else if (input.examInDays != null && input.examInDays <= 30 && mode === "daily") mode = "exam";

  const mix = MIX[mode];
  const tasks: PlanTask[] = [];
  const rollover = collectCarryover(date);

  // 1. Redistribute yesterday's missed tasks (up to 25% of budget).
  const carryBudget = Math.round(budget * 0.25);
  let carrySpent = 0;
  for (const t of rollover) {
    if (carrySpent + t.minutes > carryBudget) break;
    tasks.push({ ...t, scheduledDate: date, redistributed: true, priority: "medium" });
    carrySpent += t.minutes;
  }

  const remaining = budget - carrySpent;
  const alloc = (share: number) => Math.max(0, Math.round(remaining * share));

  // 2. Flashcard review — anchor for retention.
  const due = input.dueFlashcards ?? 0;
  if (due > 0 || mix.review > 0) {
    const min = Math.max(alloc(mix.review), due > 0 ? 8 : 0);
    if (min > 0) tasks.push({
      id: `review-${date}`,
      kind: "review",
      title: due > 0 ? `Review ${Math.min(due, 30)} due flashcards` : "Quick flashcard warm-up",
      minutes: min,
      priority: due > 15 ? "high" : "medium",
      reason: due > 0 ? `${due} card(s) due today.` : "Keep retention warm.",
      href: "/ai/flashcards-studio",
      source: "flashcards",
      scheduledDate: date,
      topic: focus,
    });
  }

  // 3. Read / study focus topic (weak-topic first).
  if (focus && mix.read > 0) tasks.push({
    id: `read-${date}-${slug(focus)}`,
    kind: "read",
    title: `Read ${focus}`,
    minutes: Math.max(alloc(mix.read), 15),
    priority: "high",
    topic: focus,
    reason: weak[0] ? "Weakest topic from recent activity." : "Recommended focus.",
    href: "/notes/workspace",
    source: "notes",
    scheduledDate: date,
  });

  // 4. Quiz drill — mistakes-first if quiz mix >0.
  if (mix.quiz > 0) {
    const qTopic = weak[1] ?? focus ?? null;
    tasks.push({
      id: `quiz-${date}`,
      kind: "quiz",
      title: qTopic ? `Solve 15 quiz questions on ${qTopic}` : "Solve 15 mixed practice questions",
      minutes: Math.max(alloc(mix.quiz), 10),
      priority: mode === "exam" || mode === "crash" ? "high" : "medium",
      topic: qTopic,
      reason: "Reinforces recent mistakes.",
      href: "/ai/quiz-studio",
      source: "quiz",
      scheduledDate: date,
    });
  }

  // 5. Ask Raman about the trickiest concept.
  if (focus && mix.ask > 0) tasks.push({
    id: `ask-${date}-${slug(focus)}`,
    kind: "ask",
    title: `Ask Raman about ${focus}`,
    minutes: Math.max(alloc(mix.ask), 5),
    priority: "medium",
    topic: focus,
    reason: "Clarify concepts before deeper practice.",
    href: `/ai/nova?q=${encodeURIComponent(`Explain ${focus} clearly with an example.`)}`,
    source: "engine",
    scheduledDate: date,
  });

  // 6. Revise strong-topic notes (light).
  const reviseTopic = strong[0] ?? weak[2] ?? null;
  if (reviseTopic && mix.revise > 0) tasks.push({
    id: `revise-${date}-${slug(reviseTopic)}`,
    kind: "revise",
    title: `Revise ${reviseTopic} notes`,
    minutes: Math.max(alloc(mix.revise), 8),
    priority: "low",
    topic: reviseTopic,
    reason: strong[0] ? "Maintain what you already know." : "Keep older material fresh.",
    href: "/notes/workspace",
    source: "notes",
    scheduledDate: date,
  });

  // 7. Continue an open PDF, if any.
  const pdf = input.openPdfs?.[0];
  if (pdf && mix.pdf > 0) tasks.push({
    id: `pdf-${date}-${pdf.id}`,
    kind: "pdf",
    title: pdf.page ? `Continue ${pdf.title} · page ${pdf.page}` : `Continue ${pdf.title}`,
    minutes: Math.max(alloc(mix.pdf), 15),
    priority: "medium",
    reason: "Pick up where you left off.",
    href: "/ai/pdf",
    source: "pdf",
    scheduledDate: date,
  });

  // 8. Reflection tail — always small.
  if (mix.reflect > 0) tasks.push({
    id: `reflect-${date}`,
    kind: "reflect",
    title: "2-line reflection on today's session",
    minutes: Math.max(alloc(mix.reflect), 3),
    priority: "low",
    reason: "Locks learning in with a quick summary.",
    href: "/notes/workspace",
    source: "engine",
    scheduledDate: date,
  });

  // Trim to budget preserving priority.
  const trimmed = trimToBudget(tasks, budget);
  const estimated = trimmed.reduce((a, t) => a + t.minutes, 0);

  // Persist rolling carryover — anything trimmed becomes tomorrow's redistribution.
  const dropped = tasks.filter((t) => !trimmed.includes(t)).map((t) => ({ ...t, scheduledDate: date }));
  persistCarryover(dropped);

  // Recommendations feed.
  const recs: string[] = [];
  if (burnout > 0.55) recs.push("You're pushing hard — a lighter session today keeps your streak alive.");
  if (retention < 0.6) recs.push("Retention is dipping. A flashcard sprint first will pay off.");
  if (readiness > 0.75) recs.push("You're exam-ready on your strong topics — focus on weak areas.");
  if (input.examInDays != null && input.examInDays <= 14) recs.push(`Exam in ${input.examInDays} day${input.examInDays === 1 ? "" : "s"} — prioritise high-weight topics.`);
  if (weak[0]) recs.push(`You're forgetting ${weak[0]} — schedule a revision block.`);
  if (strong[0]) recs.push(`${strong[0]} looks mastered. Skip drilling it today.`);
  if (consistency < 0.3) recs.push("Consistency beats intensity — even 10 minutes today counts.");

  return {
    date,
    mode,
    budgetMinutes: budget,
    estimatedMinutes: estimated,
    tasks: trimmed,
    focusTopic: focus,
    greeting: greetingFor(input.displayName),
    recommendations: recs.slice(0, 3),
    signals: {
      readiness, momentum, consistency, burnout, retention,
      weakTopics: weak, strongTopics: strong,
    },
  };
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 32);
}

function trimToBudget(tasks: PlanTask[], budget: number): PlanTask[] {
  const rank: Record<PlanPriority, number> = { high: 0, medium: 1, low: 2 };
  const sorted = [...tasks].sort((a, b) => rank[a.priority] - rank[b.priority]);
  const kept: PlanTask[] = [];
  let total = 0;
  for (const t of sorted) {
    if (total + t.minutes > budget && kept.length >= 3) continue;
    kept.push(t); total += t.minutes;
  }
  // Restore original order for display.
  return tasks.filter((t) => kept.includes(t));
}

/** 7-day rolling projection. Today is index 0. */
export function buildWeekPlan(input: BuildPlanInput): WeekPlan {
  const base = input.date ?? new Date();
  const days: DailyPlan[] = [];
  const weak = (input.weakTopicsOverride ?? (input.stats?.weak_topics as string[] | null) ?? []).filter(Boolean);
  for (let i = 0; i < 7; i++) {
    const d = addDays(base, i);
    const rotatedWeak = weak.length ? [weak[i % weak.length], ...weak.filter((_, idx) => idx !== i % weak.length)] : [];
    days.push(buildDailyPlan({
      ...input,
      date: d,
      weakTopicsOverride: rotatedWeak,
      // Weekend catch-up on Sat/Sun when in daily mode.
      mode: input.mode === "daily" && (d.getDay() === 0 || d.getDay() === 6) ? "catchup" : input.mode,
    }));
  }
  return { days, totalMinutes: days.reduce((a, d) => a + d.estimatedMinutes, 0) };
}

// -------------------- Progress helpers --------------------

export interface PlanProgress { doneMinutes: number; doneCount: number; percent: number; }

export function computeProgress(plan: DailyPlan): PlanProgress {
  const map = loadCompletion()[plan.date] ?? {};
  let doneMinutes = 0, doneCount = 0;
  for (const t of plan.tasks) {
    if (map[t.id]?.done) { doneMinutes += (map[t.id].actualMinutes ?? t.minutes); doneCount++; }
  }
  const percent = plan.estimatedMinutes ? Math.min(100, Math.round((doneMinutes / plan.estimatedMinutes) * 100)) : 0;
  return { doneMinutes, doneCount, percent };
}

export const MODE_META: Record<PlanMode, { label: string; icon: string; desc: string }> = {
  daily:    { label: "Daily Learning",   icon: "🌤",  desc: "Balanced mix for regular days" },
  exam:     { label: "Exam Preparation", icon: "🎯", desc: "Drill weak topics + mocks" },
  revision: { label: "Revision Week",    icon: "🧠", desc: "Flashcards and past notes" },
  catchup:  { label: "Weekend Catch-up", icon: "☕", desc: "Clear the backlog" },
  crash:    { label: "Crash Course",     icon: "⚡", desc: "Last-mile sprint" },
  slow:     { label: "Slow & Steady",    icon: "🌱", desc: "Small daily commitment" },
  custom:   { label: "Custom Plan",      icon: "⚙️", desc: "You set the budget" },
};

export const TASK_META: Record<PlanTaskKind, { label: string; emoji: string; tint: string }> = {
  read:    { label: "Read",       emoji: "📄", tint: "bg-blue-500/15 text-blue-600 dark:text-blue-400" },
  ask:     { label: "Ask Raman",  emoji: "🤖", tint: "bg-violet-500/15 text-violet-600 dark:text-violet-400" },
  quiz:    { label: "Quiz",       emoji: "📝", tint: "bg-amber-500/15 text-amber-600 dark:text-amber-400" },
  review:  { label: "Flashcards", emoji: "🧠", tint: "bg-pink-500/15 text-pink-600 dark:text-pink-400" },
  revise:  { label: "Revise",     emoji: "📒", tint: "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400" },
  pdf:     { label: "PDF",        emoji: "📚", tint: "bg-indigo-500/15 text-indigo-600 dark:text-indigo-400" },
  reflect: { label: "Reflect",    emoji: "✨", tint: "bg-teal-500/15 text-teal-600 dark:text-teal-400" },
  break:   { label: "Break",      emoji: "☕", tint: "bg-muted text-muted-foreground" },
};
