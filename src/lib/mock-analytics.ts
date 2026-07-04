// Premium Performance Analytics — derived from MockTest data + gamification.
// All "AI insight" outputs are deterministic placeholders that the GPT-5.5
// Responses API can later replace without changing the UI.

import type { MockTest, MockAttempt, MockQuestion } from "./mock-tests";
import { loadTests, loadAttempts } from "./mock-tests";
import { loadGame, levelForXp, xpForLevel } from "./gamification";

export type Range = "7d" | "30d" | "90d" | "all";

export interface AnalyticsSnapshot {
  tests: MockTest[];
  attempts: MockAttempt[];     // submitted only
  totals: {
    mockTests: number;
    questions: number;
    correct: number;
    wrong: number;
    skipped: number;
    negative: number;
    timeMinutes: number;
    accuracy: number;
    speedSecPerQ: number;
    consistencyPct: number;
    xp: number;
    level: number;
    streak: number;
    longestStreak: number;
    certificates: number;
  };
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
const answered = (a: MockAttempt["answers"][string] | undefined) =>
  !!a && (a.selected !== undefined || (a.text && a.text.length > 0));

const dayKey = (ts: number | string) =>
  new Date(typeof ts === "number" ? ts : Date.parse(ts)).toISOString().slice(0, 10);

function inRange(ts: number, r: Range) {
  if (r === "all") return true;
  const days = r === "7d" ? 7 : r === "30d" ? 30 : 90;
  return ts >= Date.now() - days * 86400_000;
}

export function loadSnapshot(range: Range = "all"): AnalyticsSnapshot {
  const tests = loadTests();
  const all = loadAttempts().filter((a) => a.status === "submitted");
  const attempts = all
    .filter((a) => inRange(a.submittedAt || a.startedAt, range))
    .sort((a, b) => (b.submittedAt || 0) - (a.submittedAt || 0));
  const game = loadGame();

  let q = 0, c = 0, w = 0, s = 0, neg = 0, time = 0;
  for (const a of attempts) {
    const t = tests.find((x) => x.id === a.testId);
    if (!t) continue;
    q += t.questions.length;
    c += a.correct ?? 0;
    w += a.wrong ?? 0;
    s += a.skipped ?? 0;
    neg += a.negative ?? 0;
    time += Math.round((a.durationUsedSec || 0) / 60);
  }
  const accuracy = c + w ? Math.round((c / (c + w)) * 100) : 0;
  const speed = c + w ? Math.round((time * 60) / Math.max(1, c + w)) : 0;
  const days = new Set(attempts.map((a) => dayKey(a.submittedAt || a.startedAt)));
  const horizon = range === "7d" ? 7 : range === "30d" ? 30 : range === "90d" ? 90 : Math.max(7, days.size);
  const consistency = Math.min(100, Math.round((days.size / horizon) * 100));

  return {
    tests, attempts,
    totals: {
      mockTests: attempts.length,
      questions: q, correct: c, wrong: w, skipped: s, negative: neg,
      timeMinutes: time,
      accuracy, speedSecPerQ: speed,
      consistencyPct: consistency,
      xp: game.xp,
      level: levelForXp(game.xp),
      streak: game.streak,
      longestStreak: game.longestStreak,
      certificates: 0, // wired in route from Supabase certificates query
    },
  };
}

// ---------------- Speed ----------------
export interface SpeedReport {
  avgSecPerQ: number;
  fastestSubject: { subject: string; sec: number } | null;
  slowestSubject: { subject: string; sec: number } | null;
  fastestCorrectSec: number;
  slowestCorrectSec: number;
  timeLostMin: number;     // time on wrong answers
  timeSavedMin: number;    // unused vs allotted
  byQuestion: { i: number; sec: number; correct: boolean }[];
  distribution: { bucket: string; count: number }[];
  trend: { date: string; secPerQ: number }[];
}

export function speedReport(snap: AnalyticsSnapshot): SpeedReport {
  const subjAgg = new Map<string, { sec: number; n: number }>();
  let lost = 0, allotted = 0, used = 0;
  let fastestC = Infinity, slowestC = 0;
  const byQ: SpeedReport["byQuestion"] = [];
  let idx = 0;
  const dist = { "<30s": 0, "30-60s": 0, "60-120s": 0, ">120s": 0 };
  const trendMap = new Map<string, { sec: number; n: number }>();

  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    allotted += t.durationMinutes;
    used += Math.round((a.durationUsedSec || 0) / 60);
    for (const q of t.questions) {
      const ans = a.answers[q.id];
      const sec = Math.max(1, Math.round((ans?.timeSpentMs || q.estimatedSeconds * 1000) / 1000));
      const subj = q.subject || "General";
      const s = subjAgg.get(subj) || { sec: 0, n: 0 };
      s.sec += sec; s.n++; subjAgg.set(subj, s);
      const correct = isCorrect(q, ans);
      if (!correct && answered(ans)) lost += sec / 60;
      if (correct) {
        if (sec < fastestC) fastestC = sec;
        if (sec > slowestC) slowestC = sec;
      }
      byQ.push({ i: ++idx, sec, correct });
      if (sec < 30) dist["<30s"]++;
      else if (sec < 60) dist["30-60s"]++;
      else if (sec < 120) dist["60-120s"]++;
      else dist[">120s"]++;
      const d = dayKey(a.submittedAt || a.startedAt);
      const tr = trendMap.get(d) || { sec: 0, n: 0 };
      tr.sec += sec; tr.n++; trendMap.set(d, tr);
    }
  }
  const subjArr = Array.from(subjAgg.entries()).map(([subject, v]) => ({ subject, sec: Math.round(v.sec / Math.max(1, v.n)) }));
  subjArr.sort((a, b) => a.sec - b.sec);

  return {
    avgSecPerQ: snap.totals.speedSecPerQ,
    fastestSubject: subjArr[0] || null,
    slowestSubject: subjArr[subjArr.length - 1] || null,
    fastestCorrectSec: fastestC === Infinity ? 0 : fastestC,
    slowestCorrectSec: slowestC,
    timeLostMin: Math.round(lost),
    timeSavedMin: Math.max(0, allotted - used),
    byQuestion: byQ.slice(-60),
    distribution: Object.entries(dist).map(([bucket, count]) => ({ bucket, count })),
    trend: Array.from(trendMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({ date, secPerQ: Math.round(v.sec / Math.max(1, v.n)) })),
  };
}

// ---------------- Accuracy ----------------
export interface AccuracyReport {
  overall: number;
  bySubject: { key: string; correct: number; total: number; accuracy: number }[];
  byChapter: { key: string; correct: number; total: number; accuracy: number }[];
  byTopic: { key: string; correct: number; total: number; accuracy: number }[];
  byDifficulty: { key: string; correct: number; total: number; accuracy: number; avgSec: number }[];
  trend: { date: string; accuracy: number }[];
  guessAccuracy: number; // placeholder
}

function aggBy(snap: AnalyticsSnapshot, by: (q: MockQuestion) => string) {
  const m = new Map<string, { correct: number; total: number; sec: number }>();
  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      const k = by(q) || "General";
      const row = m.get(k) || { correct: 0, total: 0, sec: 0 };
      row.total++;
      const ans = a.answers[q.id];
      row.sec += Math.max(1, Math.round((ans?.timeSpentMs || q.estimatedSeconds * 1000) / 1000));
      if (isCorrect(q, ans)) row.correct++;
      m.set(k, row);
    }
  }
  return Array.from(m.entries()).map(([key, v]) => ({
    key, correct: v.correct, total: v.total,
    accuracy: v.total ? Math.round((v.correct / v.total) * 100) : 0,
    avgSec: v.total ? Math.round(v.sec / v.total) : 0,
  }));
}

export function accuracyReport(snap: AnalyticsSnapshot): AccuracyReport {
  const subj = aggBy(snap, (q) => q.subject || "General").sort((a, b) => b.accuracy - a.accuracy);
  const chap = aggBy(snap, (q) => q.chapter || q.subject || "General").sort((a, b) => b.accuracy - a.accuracy);
  const topic = aggBy(snap, (q) => q.topic || q.subject || "General").sort((a, b) => b.accuracy - a.accuracy);
  const diff = aggBy(snap, (q) => q.difficulty).sort((a, b) => a.key.localeCompare(b.key));

  const tmap = new Map<string, { c: number; t: number }>();
  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    const d = dayKey(a.submittedAt || a.startedAt);
    const r = tmap.get(d) || { c: 0, t: 0 };
    for (const q of t.questions) {
      const ans = a.answers[q.id];
      if (!answered(ans)) continue;
      r.t++; if (isCorrect(q, ans)) r.c++;
    }
    tmap.set(d, r);
  }
  const trend = Array.from(tmap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, v]) => ({ date, accuracy: v.t ? Math.round((v.c / v.t) * 100) : 0 }));

  return {
    overall: snap.totals.accuracy,
    bySubject: subj,
    byChapter: chap.slice(0, 30),
    byTopic: topic.slice(0, 30),
    byDifficulty: diff,
    trend,
    guessAccuracy: Math.max(0, Math.min(100, snap.totals.accuracy - 12)), // placeholder
  };
}

// ---------------- Subject / Chapter / Topic ----------------
export interface SubjectRow {
  subject: string;
  attempted: number; correct: number; wrong: number;
  accuracy: number; avgSec: number;
  strongChapters: string[]; weakChapters: string[];
  suggestion: string;
}
export function subjectReport(snap: AnalyticsSnapshot): SubjectRow[] {
  const subj = new Map<string, { c: number; w: number; t: number; sec: number; chapters: Map<string, { c: number; t: number }> }>();
  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      const s = q.subject || "General";
      const row = subj.get(s) || { c: 0, w: 0, t: 0, sec: 0, chapters: new Map() };
      row.t++;
      const ans = a.answers[q.id];
      row.sec += Math.max(1, Math.round((ans?.timeSpentMs || q.estimatedSeconds * 1000) / 1000));
      const ch = q.chapter || "General";
      const cRow = row.chapters.get(ch) || { c: 0, t: 0 };
      cRow.t++;
      if (isCorrect(q, ans)) { row.c++; cRow.c++; }
      else if (answered(ans)) row.w++;
      row.chapters.set(ch, cRow);
      subj.set(s, row);
    }
  }
  return Array.from(subj.entries()).map(([subject, v]) => {
    const chList = Array.from(v.chapters.entries()).map(([k, x]) => ({ k, acc: x.t ? x.c / x.t : 0, t: x.t }));
    chList.sort((a, b) => b.acc - a.acc);
    return {
      subject,
      attempted: v.t, correct: v.c, wrong: v.w,
      accuracy: v.t ? Math.round((v.c / v.t) * 100) : 0,
      avgSec: v.t ? Math.round(v.sec / v.t) : 0,
      strongChapters: chList.filter((x) => x.acc >= 0.7).slice(0, 3).map((x) => x.k),
      weakChapters: chList.filter((x) => x.acc < 0.5).slice(-3).map((x) => x.k),
      suggestion: chList[chList.length - 1]
        ? `Focus your next session on ${chList[chList.length - 1].k} — it has the largest accuracy gap.`
        : "Take a baseline mock to unlock recommendations.",
    };
  }).sort((a, b) => b.attempted - a.attempted);
}

export interface ChapterRow {
  chapter: string; subject: string;
  mastery: number; confidence: number;
  revisionStatus: "Not started" | "In progress" | "Mastered";
  mockTests: number; avgScore: number;
  weakConcepts: string[]; commonMistakes: string[];
}
export function chapterReport(snap: AnalyticsSnapshot): ChapterRow[] {
  const map = new Map<string, { subject: string; c: number; t: number; scoreSum: number; tests: Set<string>; topicMiss: Map<string, number> }>();
  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      const k = q.chapter || q.subject || "General";
      const row = map.get(k) || { subject: q.subject || "General", c: 0, t: 0, scoreSum: 0, tests: new Set(), topicMiss: new Map() };
      row.t++;
      row.tests.add(t.id);
      const ans = a.answers[q.id];
      if (isCorrect(q, ans)) { row.c++; row.scoreSum += q.marks; }
      else if (answered(ans)) {
        const tp = q.topic || "Core concept";
        row.topicMiss.set(tp, (row.topicMiss.get(tp) || 0) + 1);
      }
      map.set(k, row);
    }
  }
  return Array.from(map.entries()).map(([chapter, v]): ChapterRow => {
    const mastery = v.t ? Math.round((v.c / v.t) * 100) : 0;
    return {
      chapter, subject: v.subject,
      mastery,
      confidence: Math.max(10, Math.min(95, Math.round(mastery * 0.85 + 8))),
      revisionStatus: mastery >= 80 ? "Mastered" : mastery >= 40 ? "In progress" : "Not started",
      mockTests: v.tests.size,
      avgScore: v.tests.size ? Math.round(v.scoreSum / v.tests.size) : 0,
      weakConcepts: Array.from(v.topicMiss.entries()).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k),
      commonMistakes: Array.from(v.topicMiss.entries()).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([k, n]) => `Missed ${n}× — ${k}`),
    };
  }).sort((a, b) => a.mastery - b.mastery);
}

export interface TopicReport {
  best: { key: string; accuracy: number }[];
  weakest: { key: string; accuracy: number }[];
  frequentlyIncorrect: { key: string; wrong: number }[];
  improvement: { key: string; deltaPct: number }[];
  priority: { key: string; reason: string }[];
}
export function topicReport(snap: AnalyticsSnapshot): TopicReport {
  const all = aggBy(snap, (q) => q.topic || q.subject || "General");
  all.sort((a, b) => b.accuracy - a.accuracy);
  const wrongMap = new Map<string, number>();
  for (const a of snap.attempts) {
    const t = snap.tests.find((x) => x.id === a.testId);
    if (!t) continue;
    for (const q of t.questions) {
      if (answered(a.answers[q.id]) && !isCorrect(q, a.answers[q.id])) {
        const k = q.topic || q.subject || "General";
        wrongMap.set(k, (wrongMap.get(k) || 0) + 1);
      }
    }
  }
  // improvement: compare last attempt's topic accuracy to penultimate
  const last = snap.attempts[0]; const prev = snap.attempts[1];
  const improvement: TopicReport["improvement"] = [];
  if (last && prev) {
    const accFor = (att: typeof last) => {
      const t = snap.tests.find((x) => x.id === att.testId);
      const m = new Map<string, { c: number; t: number }>();
      if (!t) return m;
      for (const q of t.questions) {
        const k = q.topic || "General";
        const r = m.get(k) || { c: 0, t: 0 };
        r.t++; if (isCorrect(q, att.answers[q.id])) r.c++;
        m.set(k, r);
      }
      return m;
    };
    const a1 = accFor(last); const a2 = accFor(prev);
    for (const [k, v] of a1) {
      const p = a2.get(k);
      const cur = v.t ? (v.c / v.t) * 100 : 0;
      const old = p && p.t ? (p.c / p.t) * 100 : 0;
      improvement.push({ key: k, deltaPct: Math.round(cur - old) });
    }
    improvement.sort((a, b) => b.deltaPct - a.deltaPct);
  }
  const weakest = [...all].reverse().slice(0, 8);
  return {
    best: all.slice(0, 6).map(({ key, accuracy }) => ({ key, accuracy })),
    weakest: weakest.map(({ key, accuracy }) => ({ key, accuracy })),
    frequentlyIncorrect: Array.from(wrongMap.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([key, wrong]) => ({ key, wrong })),
    improvement: improvement.slice(0, 6),
    priority: weakest.slice(0, 5).map((w) => ({
      key: w.key,
      reason: `Accuracy ${w.accuracy}% — prioritise a focused revision block here.`,
    })),
  };
}

// ---------------- Timeline + comparison ----------------
export interface TimelinePoint {
  date: string;
  attempts: number;
  accuracy: number;
  xp: number;
  studyMin: number;
}
export function timeline(snap: AnalyticsSnapshot, granularity: "day" | "week" | "month"): TimelinePoint[] {
  const game = loadGame();
  const xpByDay = new Map<string, number>();
  for (const h of game.history) xpByDay.set(h.d, (xpByDay.get(h.d) || 0) + 0); // baseline
  // build cumulative-by-day from history
  const map = new Map<string, TimelinePoint>();
  for (const a of snap.attempts) {
    const d = dayKey(a.submittedAt || a.startedAt);
    const k = bucketKey(d, granularity);
    const row = map.get(k) || { date: k, attempts: 0, accuracy: 0, xp: 0, studyMin: 0 };
    row.attempts++;
    row.accuracy += a.accuracy || 0;
    row.studyMin += Math.round((a.durationUsedSec || 0) / 60);
    map.set(k, row);
  }
  for (const h of game.history) {
    const k = bucketKey(h.d, granularity);
    const row = map.get(k) || { date: k, attempts: 0, accuracy: 0, xp: 0, studyMin: 0 };
    row.xp = Math.max(row.xp, h.xp);
    map.set(k, row);
  }
  return Array.from(map.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((r) => ({ ...r, accuracy: r.attempts ? Math.round(r.accuracy / r.attempts) : 0 }));
}

function bucketKey(d: string, g: "day" | "week" | "month") {
  if (g === "day") return d;
  const dt = new Date(d);
  if (g === "month") return d.slice(0, 7);
  // ISO week
  const onejan = new Date(dt.getFullYear(), 0, 1);
  const week = Math.ceil((((dt.getTime() - onejan.getTime()) / 86400_000) + onejan.getDay() + 1) / 7);
  return `${dt.getFullYear()}-W${String(week).padStart(2, "0")}`;
}

export interface Comparison {
  label: string;
  current: number;
  previous: number;
  deltaPct: number;
}
export function compareWindow(snap: AnalyticsSnapshot, days: number, metric: "accuracy" | "attempts" | "studyMin"): Comparison {
  const now = Date.now();
  const curStart = now - days * 86400_000;
  const prevStart = curStart - days * 86400_000;
  const inRng = (ts: number, a: number, b: number) => ts >= a && ts < b;
  let curAcc = 0, curN = 0, curMin = 0, prevAcc = 0, prevN = 0, prevMin = 0;
  for (const a of snap.attempts) {
    const ts = a.submittedAt || a.startedAt;
    if (inRng(ts, curStart, now)) { curAcc += a.accuracy || 0; curN++; curMin += Math.round((a.durationUsedSec || 0) / 60); }
    else if (inRng(ts, prevStart, curStart)) { prevAcc += a.accuracy || 0; prevN++; prevMin += Math.round((a.durationUsedSec || 0) / 60); }
  }
  const pick = (acc: number, n: number, min: number) =>
    metric === "accuracy" ? (n ? Math.round(acc / n) : 0)
    : metric === "attempts" ? n : min;
  const cur = pick(curAcc, curN, curMin);
  const prev = pick(prevAcc, prevN, prevMin);
  const delta = prev ? Math.round(((cur - prev) / prev) * 100) : cur ? 100 : 0;
  return { label: metric, current: cur, previous: prev, deltaPct: delta };
}

// ---------------- Heatmap ----------------
export interface HeatCell { date: string; value: number }
export function studyHeatmap(snap: AnalyticsSnapshot, days = 90): HeatCell[] {
  const map = new Map<string, number>();
  for (const a of snap.attempts) {
    const d = dayKey(a.submittedAt || a.startedAt);
    map.set(d, (map.get(d) || 0) + Math.round((a.durationUsedSec || 0) / 60));
  }
  const out: HeatCell[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = dayKey(Date.now() - i * 86400_000);
    out.push({ date: d, value: map.get(d) || 0 });
  }
  return out;
}

// ---------------- AI insight placeholders ----------------
export interface InsightCards {
  biggestStrength: string;
  biggestWeakness: string;
  mostImprovedSubject: string;
  mostDifficultChapter: string;
  recommendedNextChapter: string;
  predictedImprovementPct: number;
  suggestedDailyMinutes: number;
  estimatedReadinessPct: number;
}
export function insightCards(snap: AnalyticsSnapshot): InsightCards {
  const subj = subjectReport(snap);
  const ch = chapterReport(snap);
  const top = [...subj].sort((a, b) => b.accuracy - a.accuracy)[0];
  const low = [...subj].sort((a, b) => a.accuracy - b.accuracy)[0];
  const hardest = ch[0];
  const recommended = ch.find((c) => c.mastery < 60) || ch[0];
  const minutes = snap.totals.accuracy < 50 ? 120 : snap.totals.accuracy < 70 ? 90 : 60;
  return {
    biggestStrength: top ? `${top.subject} (${top.accuracy}%)` : "—",
    biggestWeakness: low ? `${low.subject} (${low.accuracy}%)` : "—",
    mostImprovedSubject: top?.subject || "—",
    mostDifficultChapter: hardest ? `${hardest.chapter} (${hardest.mastery}%)` : "—",
    recommendedNextChapter: recommended?.chapter || "Start a baseline mock",
    predictedImprovementPct: Math.min(40, 6 + snap.attempts.length * 2),
    suggestedDailyMinutes: minutes,
    estimatedReadinessPct: Math.round(snap.totals.accuracy * 0.6 + Math.min(snap.attempts.length, 20) * 2),
  };
}

// Level progress helper
export function levelProgress(xp: number) {
  const lvl = levelForXp(xp);
  const cur = xpForLevel(lvl);
  const next = xpForLevel(lvl + 1);
  const pct = next > cur ? Math.round(((xp - cur) / (next - cur)) * 100) : 100;
  return { lvl, cur, next, pct };
}
