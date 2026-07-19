/**
 * Live in-test signals. Pure functions of the current attempt state,
 * so the IntelligencePanel can compute them each render without extra
 * bookkeeping. Combined with the student's ExamMemory for personalised
 * pace targets and fatigue baselines.
 */

import type { MockTest, MockAnswerState } from "@/lib/mock-tests";
import type { ExamMemory } from "./exam-memory";

export type PaceState = "ahead" | "on-track" | "behind" | "unknown";
export type SaveHealth = "synced" | "buffered" | "stalled";

export interface LiveSignals {
  answered: number;
  marked: number;
  skipped: number;
  confidentAnswered: number;
  guessedAnswered: number;

  avgSecPerQ: number;              // this attempt so far
  personalBaselineSec: number;     // from memory (or estimate)
  paceState: PaceState;
  paceDeltaSec: number;            // + = behind, - = ahead vs baseline
  remainingSec: number;
  projectedFinishSec: number;      // sum of remaining × current avg

  estimatedAccuracyPct: number;    // from confidence calibration
  predictedScorePoints: number;
  predictedScoreMax: number;

  fatigueLevel: 0 | 1 | 2 | 3;     // 0 fresh, 3 heavy
  fatigueReason: string | null;

  saveHealth: SaveHealth;
  msSinceLastSave: number;

  activeTopic: string | null;
  topicAccuracySoFar: number | null;
}

export function computeLiveSignals(params: {
  test: MockTest;
  answers: Record<string, MockAnswerState>;
  elapsedSec: number;
  remainingSec: number;
  currentIdx: number;
  memory: ExamMemory;
  lastSaveAt: number;
  now: number;
}): LiveSignals {
  const { test, answers, elapsedSec, remainingSec, currentIdx, memory, lastSaveAt, now } = params;
  const total = test.questions.length;

  let answered = 0, marked = 0, confident = 0, guessed = 0;
  let confCorrectExpectation = 0;
  let earnedExpectation = 0;
  const totalMax = test.questions.reduce((s, q) => s + (q.marks || 0), 0);

  // Confidence calibration (from memory) as p(correct | confidence)
  const calibration: Record<string, number> = { high: 0.85, med: 0.6, low: 0.35 };
  for (const c of memory.confidenceCalibration) {
    if (c.count >= 5) calibration[c.level] = Math.max(0.1, Math.min(0.95, c.accuracy / 100));
  }

  const perQSec: number[] = [];
  for (const q of test.questions) {
    const a = answers[q.id];
    if (a?.marked) marked++;
    const isAns = !!a && (a.selected !== undefined || (!!a.text && a.text.length > 0));
    if (isAns) {
      answered++;
      const conf = a?.confidence ?? "med";
      if (conf === "high") confident++;
      if (conf === "low") guessed++;
      const p = calibration[conf] ?? 0.55;
      confCorrectExpectation += p;
      const marks = q.marks || 0;
      const neg = q.negative || 0;
      earnedExpectation += p * marks - (1 - p) * neg;
      perQSec.push(Math.max(0, Math.round((a?.timeSpentMs ?? 0) / 1000)));
    }
  }
  const skipped = total - answered;

  const avgSecPerQ = answered ? Math.round(elapsedSec / answered) : 0;
  const personalBaselineSec = memory.avgSecPerQ || Math.round(elapsedSec / Math.max(1, currentIdx + 1)) || 60;
  const remainingQs = Math.max(0, total - answered);
  const projectedFinishSec = remainingQs * avgSecPerQ;
  const paceDeltaSec = avgSecPerQ - personalBaselineSec;
  const paceState: PaceState = answered < 3
    ? "unknown"
    : paceDeltaSec > personalBaselineSec * 0.25 ? "behind"
    : paceDeltaSec < -personalBaselineSec * 0.15 ? "ahead"
    : "on-track";

  const estimatedAccuracyPct = answered ? Math.round((confCorrectExpectation / answered) * 100) : 0;
  const predictedScorePoints = Math.round(Math.max(0, earnedExpectation));

  // Fatigue detection — compare last 5 answered times to first 5
  let fatigueLevel: 0 | 1 | 2 | 3 = 0;
  let fatigueReason: string | null = null;
  if (perQSec.length >= 8) {
    const first = perQSec.slice(0, Math.min(5, Math.floor(perQSec.length / 2)));
    const last = perQSec.slice(-5);
    const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;
    const slowdown = avg(last) / Math.max(1, avg(first));
    if (slowdown >= 1.6) { fatigueLevel = 3; fatigueReason = "Recent questions taking much longer"; }
    else if (slowdown >= 1.3) { fatigueLevel = 2; fatigueReason = "Slowdown detected"; }
    else if (slowdown >= 1.15) { fatigueLevel = 1; fatigueReason = "Slight fatigue"; }
  }
  if (elapsedSec > 45 * 60 && fatigueLevel < 2) {
    fatigueLevel = Math.max(fatigueLevel, 1) as 0 | 1 | 2 | 3;
    fatigueReason = fatigueReason ?? "Long session — mind the focus";
  }

  const msSinceLastSave = Math.max(0, now - lastSaveAt);
  const saveHealth: SaveHealth = msSinceLastSave < 5_000 ? "synced" : msSinceLastSave < 20_000 ? "buffered" : "stalled";

  const activeQ = test.questions[currentIdx];
  const activeTopic = activeQ ? (activeQ.topic || activeQ.subject || null) : null;
  let topicAccuracySoFar: number | null = null;
  if (activeTopic) {
    const hit = memory.topics.find((t) => t.key.toLowerCase() === activeTopic.toLowerCase());
    if (hit && hit.attempts >= 2) topicAccuracySoFar = hit.accuracy;
  }

  return {
    answered, marked, skipped,
    confidentAnswered: confident, guessedAnswered: guessed,
    avgSecPerQ, personalBaselineSec, paceState, paceDeltaSec,
    remainingSec, projectedFinishSec,
    estimatedAccuracyPct, predictedScorePoints, predictedScoreMax: totalMax,
    fatigueLevel, fatigueReason,
    saveHealth, msSinceLastSave,
    activeTopic, topicAccuracySoFar,
  };
}

export function nudgesFromSignals(s: LiveSignals): { tone: "info" | "warn" | "good"; text: string }[] {
  const out: { tone: "info" | "warn" | "good"; text: string }[] = [];
  if (s.paceState === "behind") out.push({ tone: "warn", text: `Pace behind by ${Math.abs(s.paceDeltaSec)}s/Q — pick up on unfamiliar Qs.` });
  if (s.paceState === "ahead") out.push({ tone: "good", text: "Ahead of your usual pace — quality check before final submit." });
  if (s.fatigueLevel >= 2 && s.fatigueReason) out.push({ tone: "warn", text: `${s.fatigueReason} — mark hard Qs and move on.` });
  if (s.saveHealth === "stalled") out.push({ tone: "warn", text: "Save stalled — check connection; your work is buffered locally." });
  if (s.marked >= 4) out.push({ tone: "info", text: `${s.marked} marked — revisit before submit.` });
  if (s.topicAccuracySoFar !== null && s.topicAccuracySoFar < 45) {
    out.push({ tone: "info", text: `Weak topic (${s.activeTopic}, ${s.topicAccuracySoFar}% history) — read the stem twice.` });
  }
  return out.slice(0, 3);
}
