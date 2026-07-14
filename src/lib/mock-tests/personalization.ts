/**
 * Personalization — derive tuning signals for the adaptive mock layer
 * from data the platform *already* stores. No new tables, no duplicate
 * analytics: read from the shared mock-test store and expose a small
 * typed snapshot presets and recommendations can consult.
 */

import {
  loadAttempts,
  loadTests,
  type MockAttempt,
  type MockTest,
} from "@/lib/mock-tests";

export type LearningMomentum = "low" | "steady" | "high" | "peak";

export interface Personalization {
  attempts: number;
  accuracyPct: number | null;
  averageSpeedSecPerQ: number | null;
  recentScorePct: number | null;
  weakTopics: string[];
  strongTopics: string[];
  incorrectQuestionIds: string[];
  daysSinceLastAttempt: number | null;
  momentum: LearningMomentum;
}

export interface PersonalizationScope {
  examName?: string;
  subject?: string;
  chapter?: string;
  now?: number;
}

export function computePersonalization(scope: PersonalizationScope = {}): Personalization {
  const tests = safeLoad(loadTests);
  const attempts = safeLoad(loadAttempts);
  const testById = new Map(tests.map((t) => [t.id, t]));
  const now = scope.now ?? Date.now();

  const scoped = attempts
    .filter((a) => a.status === "submitted")
    .filter((a) => matchScope(testById.get(a.testId), scope));

  const scored = scoped
    .filter((a) => typeof a.score === "number" && (a.maxScore ?? 0) > 0)
    .map((a) => Math.round(((a.score as number) / (a.maxScore as number)) * 100));
  const accs = scoped
    .filter((a) => typeof a.accuracy === "number")
    .map((a) => Math.round((a.accuracy as number) * 100));
  const speeds = scoped
    .filter((a) => typeof a.durationUsedSec === "number" && a.durationUsedSec > 0)
    .map((a) => {
      const t = testById.get(a.testId);
      const q = t?.questions.length ?? 0;
      return q > 0 ? (a.durationUsedSec as number) / q : null;
    })
    .filter((n): n is number => n != null);

  const recent = scoped.sort((a, b) => (b.submittedAt ?? 0) - (a.submittedAt ?? 0))[0] ?? null;
  const recentPct = recent && recent.maxScore
    ? Math.round(((recent.score ?? 0) / recent.maxScore) * 100)
    : null;

  const { weakTopics, strongTopics } = classifyTopics(scoped, testById);
  const incorrectQuestionIds = collectIncorrect(scoped, testById);
  const lastAt = recent?.submittedAt ?? null;
  const daysSinceLastAttempt = lastAt ? Math.floor((now - lastAt) / 86_400_000) : null;

  return {
    attempts: scoped.length,
    accuracyPct: accs.length ? Math.round(accs.reduce((s, v) => s + v, 0) / accs.length) : null,
    averageSpeedSecPerQ: speeds.length ? Math.round(speeds.reduce((s, v) => s + v, 0) / speeds.length) : null,
    recentScorePct: recentPct,
    weakTopics,
    strongTopics,
    incorrectQuestionIds,
    daysSinceLastAttempt,
    momentum: deriveMomentum(scoped, now),
  };
}

function safeLoad<T>(fn: () => T[]): T[] {
  try { return fn(); } catch { return []; }
}

function matchScope(t: MockTest | undefined, scope: PersonalizationScope): boolean {
  if (!t) return false;
  if (scope.examName && t.exam !== scope.examName) return false;
  if (scope.subject && t.subject !== scope.subject) return false;
  if (scope.chapter && !(t.chapters ?? []).includes(scope.chapter)) return false;
  return true;
}

function classifyTopics(attempts: MockAttempt[], testById: Map<string, MockTest>) {
  const tally = new Map<string, { attempts: number; strongHits: number; weakHits: number }>();
  attempts.forEach((a) => {
    const t = testById.get(a.testId);
    if (!t) return;
    (t.chapters ?? []).forEach((ch) => {
      const cur = tally.get(ch) ?? { attempts: 0, strongHits: 0, weakHits: 0 };
      cur.attempts += 1;
      if ((a.accuracy ?? 0) >= 0.8) cur.strongHits += 1;
      else if ((a.accuracy ?? 1) < 0.6) cur.weakHits += 1;
      tally.set(ch, cur);
    });
  });
  const weakTopics = [...tally.entries()]
    .filter(([, v]) => v.attempts >= 2 && v.weakHits / v.attempts >= 0.5)
    .sort((a, b) => b[1].weakHits - a[1].weakHits)
    .slice(0, 5)
    .map(([k]) => k);
  const strongTopics = [...tally.entries()]
    .filter(([, v]) => v.attempts >= 2 && v.strongHits / v.attempts >= 0.6)
    .sort((a, b) => b[1].strongHits - a[1].strongHits)
    .slice(0, 5)
    .map(([k]) => k);
  return { weakTopics, strongTopics };
}

function collectIncorrect(attempts: MockAttempt[], testById: Map<string, MockTest>): string[] {
  const ids = new Set<string>();
  attempts.slice(0, 5).forEach((a) => {
    const t = testById.get(a.testId);
    if (!t) return;
    t.questions.forEach((q) => {
      const ans = a.answers?.[q.id];
      if (!ans) return;
      const student = ans.selected ?? ans.text ?? null;
      const norm = (v: unknown) => Array.isArray(v) ? [...v].sort().join("|") : String(v ?? "");
      if (student !== null && norm(student) !== norm(q.answer)) ids.add(q.id);
    });
  });
  return [...ids];
}

function deriveMomentum(attempts: MockAttempt[], now: number): LearningMomentum {
  const week = 7 * 86_400_000;
  const recentCount = attempts.filter((a) => (a.submittedAt ?? 0) > now - week).length;
  if (recentCount === 0) return "low";
  if (recentCount <= 2) return "steady";
  if (recentCount <= 5) return "high";
  return "peak";
}
