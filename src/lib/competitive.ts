// Competitive platform layer — wrong-question bank, revision queue,
// challenges progress, rewards, mock-test history overlays.
// Pure client-side overlays on top of existing mock-tests data.
// Replace any "AI-flavoured" output with GPT-5.5 Responses API later.

import {
  loadTests, loadAttempts, saveTests, saveAttempts,
  type MockTest, type MockAttempt, type MockQuestion,
} from "./mock-tests";
import { loadGame, saveGame } from "./gamification";

/* ---------- Wrong-question overlay ---------- */

export interface WrongOverlay {
  mastered: Record<string, boolean>;     // questionId -> mastered
  bookmarks: Record<string, boolean>;
  notes: Record<string, string>;
  revisedAt: Record<string, number>;     // last revised timestamp
}
const LS_WRONG = "anusandhan.compete.wrong.v1";
const empty: WrongOverlay = { mastered: {}, bookmarks: {}, notes: {}, revisedAt: {} };

export function loadWrongOverlay(): WrongOverlay {
  if (typeof window === "undefined") return empty;
  try { return { ...empty, ...JSON.parse(localStorage.getItem(LS_WRONG) || "{}") }; }
  catch { return empty; }
}
export function saveWrongOverlay(o: WrongOverlay) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_WRONG, JSON.stringify(o));
}

export interface WrongRow {
  qid: string;
  testId: string;
  testTitle: string;
  attemptId: string;
  question: MockQuestion;
  studentAnswer: string;
  correctAnswer: string;
  attemptedAt: number;
  marksLost: number;
  subject: string;
  chapter: string;
  topic: string;
  difficulty: "easy" | "medium" | "hard";
}

const norm = (v: unknown) => String(v ?? "").trim().toLowerCase();
function isCorrect(q: MockQuestion, a: MockAttempt["answers"][string] | undefined) {
  if (!a) return false;
  const stu = a.selected !== undefined
    ? Array.isArray(a.selected) ? a.selected.map(norm).sort().join("|") : norm(a.selected)
    : norm(a.text);
  const ans = Array.isArray(q.answer) ? q.answer.map(norm).sort().join("|") : norm(q.answer);
  return !!stu && stu === ans;
}

export function collectWrongQuestions(): WrongRow[] {
  const tests = loadTests();
  const attempts = loadAttempts().filter((a) => a.status === "submitted");
  const rows: WrongRow[] = [];
  for (const a of attempts) {
    const t = tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      const ans = a.answers[q.id];
      const answered = ans && (ans.selected !== undefined || ans.text);
      if (!answered) continue;
      if (isCorrect(q, ans)) continue;
      rows.push({
        qid: q.id, testId: t.id, testTitle: t.title, attemptId: a.id,
        question: q,
        studentAnswer: ans?.selected !== undefined
          ? (Array.isArray(ans.selected) ? ans.selected.join(", ") : String(ans.selected))
          : ans?.text || "",
        correctAnswer: Array.isArray(q.answer) ? q.answer.join(", ") : String(q.answer),
        attemptedAt: a.submittedAt || a.startedAt,
        marksLost: q.marks + q.negative,
        subject: q.subject || "General",
        chapter: q.chapter || "General",
        topic: q.topic || q.subject || "General",
        difficulty: q.difficulty,
      });
    }
  }
  // newest first, dedupe by qid (keep latest)
  rows.sort((a, b) => b.attemptedAt - a.attemptedAt);
  const seen = new Set<string>();
  return rows.filter((r) => (seen.has(r.qid) ? false : seen.add(r.qid)));
}

/* ---------- Revision queue ---------- */

export type Priority = "high" | "medium" | "low";
export interface RevisionItem {
  id: string;            // own id
  qid?: string;          // optional question link
  chapter?: string;
  subject?: string;
  title: string;
  dueDate: string;       // YYYY-MM-DD
  priority: Priority;
  status: "pending" | "done" | "skipped" | "archived";
  source: "auto_wrong" | "auto_weak" | "manual";
  createdAt: number;
  completedAt?: number;
}
const LS_REV = "anusandhan.compete.revqueue.v1";
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const addDays = (n: number) => dayKey(new Date(Date.now() + n * 86400_000));

export function loadRevisionQueue(): RevisionItem[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS_REV) || "[]"); } catch { return []; }
}
export function saveRevisionQueue(q: RevisionItem[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_REV, JSON.stringify(q));
}

// Auto-build from wrong rows (skip mastered + already queued).
export function autoSyncRevisionQueue() {
  const overlay = loadWrongOverlay();
  const existing = loadRevisionQueue();
  const knownQids = new Set(existing.map((r) => r.qid).filter(Boolean) as string[]);
  const wrong = collectWrongQuestions().filter((w) => !overlay.mastered[w.qid] && !knownQids.has(w.qid));
  const now = Date.now();
  const added: RevisionItem[] = wrong.slice(0, 30).map((w) => {
    const pri: Priority = w.difficulty === "hard" ? "high" : w.difficulty === "medium" ? "medium" : "low";
    const due = pri === "high" ? dayKey() : pri === "medium" ? addDays(1) : addDays(3);
    return {
      id: crypto.randomUUID(),
      qid: w.qid,
      chapter: w.chapter, subject: w.subject,
      title: `Revise: ${w.topic}`,
      dueDate: due, priority: pri,
      status: "pending", source: "auto_wrong",
      createdAt: now,
    };
  });
  if (!added.length) return existing;
  const next = [...added, ...existing];
  saveRevisionQueue(next);
  return next;
}

/* ---------- Coins / extended rewards ---------- */

export interface RewardLedger {
  coins: number;
  history: { at: number; reason: string; coins: number; xp: number }[];
}
const LS_COIN = "anusandhan.compete.rewards.v1";
export function loadRewards(): RewardLedger {
  if (typeof window === "undefined") return { coins: 0, history: [] };
  try { return { coins: 0, history: [], ...JSON.parse(localStorage.getItem(LS_COIN) || "{}") }; }
  catch { return { coins: 0, history: [] }; }
}
export function saveRewards(r: RewardLedger) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_COIN, JSON.stringify(r));
}

export function grantReward(reason: string, coins: number, xp: number) {
  const r = loadRewards();
  r.coins += coins;
  r.history = [{ at: Date.now(), reason, coins, xp }, ...r.history].slice(0, 100);
  saveRewards(r);
  if (xp > 0) {
    const g = loadGame();
    g.xp += xp;
    g.history = [...g.history.slice(-365), { d: dayKey(), xp: g.xp }];
    saveGame(g);
  }
}

/* ---------- Challenges progress overlay ---------- */

export interface ChallengeProgress {
  daily: Record<string, Record<string, number>>;   // dateKey -> challengeId -> n
  weekly: Record<string, Record<string, number>>;  // ISO week -> challengeId -> n
  claimed: Record<string, true>;                    // `${period}:${id}:${key}`
}
const LS_CH = "anusandhan.compete.challenges.v1";
export function loadChallenges(): ChallengeProgress {
  if (typeof window === "undefined") return { daily: {}, weekly: {}, claimed: {} };
  try { return { daily: {}, weekly: {}, claimed: {}, ...JSON.parse(localStorage.getItem(LS_CH) || "{}") }; }
  catch { return { daily: {}, weekly: {}, claimed: {} }; }
}
export function saveChallenges(c: ChallengeProgress) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_CH, JSON.stringify(c));
}
export function isoWeek(d = new Date()) {
  const onejan = new Date(d.getFullYear(), 0, 1);
  const wk = Math.ceil((((d.getTime() - onejan.getTime()) / 86400_000) + onejan.getDay() + 1) / 7);
  return `${d.getFullYear()}-W${String(wk).padStart(2, "0")}`;
}

// Derive daily/weekly progress live from attempts + game history.
export function deriveProgress(): { dailyXp: number; dailyMocks: number; dailyMin: number; dailyQuestions: number; weeklyMocks: number; weeklyHours: number; weeklyAcc: number } {
  const today = dayKey();
  const week = isoWeek();
  const attempts = loadAttempts().filter((a) => a.status === "submitted");
  let dailyMocks = 0, dailyMin = 0, dailyQuestions = 0;
  let weeklyMocks = 0, weeklyMin = 0, weeklyAccSum = 0, weeklyAccN = 0;
  const tests = loadTests();
  for (const a of attempts) {
    const d = dayKey(new Date(a.submittedAt || a.startedAt));
    const w = isoWeek(new Date(a.submittedAt || a.startedAt));
    const t = tests.find((x) => x.id === a.testId);
    const min = Math.round((a.durationUsedSec || 0) / 60);
    if (d === today) {
      dailyMocks++;
      dailyMin += min;
      dailyQuestions += (a.correct || 0) + (a.wrong || 0);
    }
    if (w === week) {
      weeklyMocks++;
      weeklyMin += min;
      if (a.accuracy != null) { weeklyAccSum += a.accuracy; weeklyAccN++; }
    }
    void t;
  }
  // daily xp from game history (today's row)
  const g = loadGame();
  const last = [...g.history].reverse().find((h) => h.d === today);
  const todayXp = last ? Math.max(0, last.xp - (g.history[0]?.xp || 0)) : 0;
  return {
    dailyXp: todayXp,
    dailyMocks, dailyMin, dailyQuestions,
    weeklyMocks, weeklyHours: Math.round((weeklyMin / 60) * 10) / 10,
    weeklyAcc: weeklyAccN ? Math.round(weeklyAccSum / weeklyAccN) : 0,
  };
}

/* ---------- Mock-test history overlays (rename/pin/favorite/archive) ---------- */

export interface HistoryOverlay {
  favorites: Record<string, true>;
}
const LS_HIST = "anusandhan.compete.history.v1";
export function loadHistoryOverlay(): HistoryOverlay {
  if (typeof window === "undefined") return { favorites: {} };
  try { return { favorites: {}, ...JSON.parse(localStorage.getItem(LS_HIST) || "{}") }; }
  catch { return { favorites: {} }; }
}
export function saveHistoryOverlay(h: HistoryOverlay) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_HIST, JSON.stringify(h));
}

export function renameTest(id: string, title: string) {
  const tests = loadTests();
  const next = tests.map((t) => t.id === id ? { ...t, title, updatedAt: Date.now() } : t);
  saveTests(next);
}
export function duplicateTest(id: string) {
  const tests = loadTests();
  const t = tests.find((x) => x.id === id);
  if (!t) return;
  const copy: MockTest = { ...t, id: crypto.randomUUID(), title: `${t.title} (copy)`, createdAt: Date.now(), updatedAt: Date.now(), pinned: false };
  saveTests([copy, ...tests]);
}
export function archiveTest(id: string, archived = true) {
  const tests = loadTests();
  saveTests(tests.map((t) => t.id === id ? { ...t, archived, updatedAt: Date.now() } : t));
}
export function deleteTest(id: string) {
  const tests = loadTests();
  saveTests(tests.filter((t) => t.id !== id));
  saveAttempts(loadAttempts().filter((a) => a.testId !== id));
}
export function pinTest(id: string, pinned = true) {
  const tests = loadTests();
  saveTests(tests.map((t) => t.id === id ? { ...t, pinned, updatedAt: Date.now() } : t));
}

/* ---------- Achievements catalog (extends gamification) ---------- */

export interface CompeteAchievement {
  key: string;
  name: string;
  desc: string;
  icon: string;
  xp: number;
  goal: number;
  metric: "mocks" | "perfects" | "streak" | "subjects_mastered" | "revisions" | "speed_master" | "accuracy_master";
}
export const COMPETE_ACHIEVEMENTS: CompeteAchievement[] = [
  { key: "mock_1",    name: "First Mock Test",        desc: "Complete your first mock test",     icon: "🎬", xp: 50,  goal: 1,   metric: "mocks" },
  { key: "mock_10",   name: "10 Mock Tests",          desc: "Complete 10 mock tests",            icon: "📚", xp: 150, goal: 10,  metric: "mocks" },
  { key: "mock_100",  name: "100 Mock Tests",         desc: "Complete 100 mock tests",           icon: "🏛️", xp: 800, goal: 100, metric: "mocks" },
  { key: "perfect",   name: "Perfect Score",          desc: "Score 100% on any mock",            icon: "💎", xp: 300, goal: 1,   metric: "perfects" },
  { key: "speed",     name: "Speed Master",           desc: "Average under 45s per question",    icon: "⚡", xp: 200, goal: 1,   metric: "speed_master" },
  { key: "acc",       name: "Accuracy Master",        desc: "Sustain 90%+ accuracy",             icon: "🎯", xp: 300, goal: 1,   metric: "accuracy_master" },
  { key: "rev10",     name: "Revision Champion",      desc: "Complete 10 revisions",             icon: "🔁", xp: 120, goal: 10,  metric: "revisions" },
  { key: "warrior",   name: "Study Warrior",          desc: "30 mocks within a month",           icon: "⚔️", xp: 400, goal: 30,  metric: "mocks" },
  { key: "s7",        name: "7-Day Streak",           desc: "Study 7 days in a row",             icon: "🔥", xp: 100, goal: 7,   metric: "streak" },
  { key: "s30",       name: "30-Day Streak",          desc: "Study 30 days in a row",            icon: "🔥", xp: 400, goal: 30,  metric: "streak" },
  { key: "s100",      name: "100-Day Streak",         desc: "Study 100 days in a row",           icon: "🔥", xp: 1500,goal: 100, metric: "streak" },
  { key: "expert",    name: "Subject Expert",         desc: "Master one full subject (80%+)",    icon: "🎓", xp: 500, goal: 1,   metric: "subjects_mastered" },
  { key: "marathon",  name: "Mock Marathon",          desc: "Complete 5 mocks in a single day",  icon: "🏃", xp: 250, goal: 1,   metric: "mocks" },
  { key: "explorer",  name: "Knowledge Explorer",     desc: "Attempt 1,000 questions",           icon: "🧭", xp: 350, goal: 1000,metric: "mocks" },
];

export function deriveAchievementProgress(): { key: string; cur: number; goal: number; unlockedAt?: number }[] {
  const attempts = loadAttempts().filter((a) => a.status === "submitted");
  const tests = loadTests();
  const game = loadGame();
  const rev = loadRevisionQueue().filter((r) => r.status === "done");
  const perfects = attempts.filter((a) => (a.accuracy || 0) === 100).length;
  const totalQ = attempts.reduce((s, a) => s + (a.correct || 0) + (a.wrong || 0), 0);
  const avgAcc = attempts.length ? attempts.reduce((s, a) => s + (a.accuracy || 0), 0) / attempts.length : 0;
  const avgSpeed = (() => {
    let q = 0, sec = 0;
    for (const a of attempts) {
      const t = tests.find((x) => x.id === a.testId);
      if (!t) continue;
      q += (a.correct || 0) + (a.wrong || 0);
      sec += a.durationUsedSec || 0;
    }
    return q ? sec / q : 0;
  })();
  // subjects mastered: subjects with 80%+ accuracy across 10+ questions
  const subjAgg = new Map<string, { c: number; t: number }>();
  for (const a of attempts) {
    const t = tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      const k = q.subject || "General";
      const r = subjAgg.get(k) || { c: 0, t: 0 };
      r.t++;
      const ans = a.answers[q.id];
      if (ans && isCorrect(q, ans)) r.c++;
      subjAgg.set(k, r);
    }
  }
  const mastered = Array.from(subjAgg.values()).filter((v) => v.t >= 10 && v.c / v.t >= 0.8).length;

  return COMPETE_ACHIEVEMENTS.map((a) => {
    let cur = 0;
    switch (a.metric) {
      case "mocks": cur = a.key === "explorer" ? totalQ : attempts.length; break;
      case "perfects": cur = perfects; break;
      case "streak": cur = game.streak; break;
      case "subjects_mastered": cur = mastered; break;
      case "revisions": cur = rev.length; break;
      case "speed_master": cur = avgSpeed > 0 && avgSpeed < 45 ? 1 : 0; break;
      case "accuracy_master": cur = avgAcc >= 90 ? 1 : 0; break;
    }
    return { key: a.key, cur, goal: a.goal, unlockedAt: cur >= a.goal ? Date.now() : undefined };
  });
}

/* ---------- Leaderboard placeholders ---------- */

export function fakeLeaderboard(scope: string, you: { name: string; xp: number; accuracy: number; hours: number; mocks: number; streak: number }) {
  const seeds = ["Aarav", "Diya", "Vihaan", "Ananya", "Arjun", "Saanvi", "Kabir", "Pari", "Ishaan", "Riya", "Aditya", "Mira"];
  const rows = seeds.map((name, i) => {
    const factor = 1 + (i - 5) * 0.06;
    return {
      name, scope,
      xp: Math.max(0, Math.round(you.xp * factor + (i * 37) % 250)),
      accuracy: Math.max(40, Math.min(99, Math.round(you.accuracy + (i - 5) * 2))),
      hours: Math.max(1, Math.round(you.hours * factor + (i % 4))),
      mocks: Math.max(1, Math.round(you.mocks * factor + (i % 5))),
      streak: Math.max(1, Math.round(you.streak + (i - 5))),
      isYou: false,
    };
  });
  rows.push({ ...you, scope, isYou: true });
  return rows.sort((a, b) => b.xp - a.xp).map((r, i) => ({ ...r, rank: i + 1 }));
}
