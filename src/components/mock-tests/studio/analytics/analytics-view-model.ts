// Shared analytics view-model for MockTestStudio (Phase 5).
// Single source of truth: every analytics card / chart / recommendation
// (Analytics view, AI Review, Raman Mentor, Home Dashboard) consumes the
// same MockAnalyticsViewModel — no product surface recomputes on its own.

import type { MockTest, MockAttempt, MockAnswerState } from "@/lib/mock-tests";
import {
  buildMockDashboardMetrics,
  type MockDashboardMetrics,
  type MockRecommendation,
  type SubjectStat,
} from "../dashboard/metrics";

export type TrendPoint = {
  attemptId: string;
  index: number;                 // 1-based order (oldest -> newest)
  date: number;                  // ms since epoch
  accuracy: number;              // 0–100
  avgSecPerQ: number;
  score: number;
  maxScore: number;
  readiness: number;             // rolling readiness proxy
};

export type TopicHeatCell = {
  key: string;                   // "Subject / Topic"
  subject: string;
  topic: string;
  attempts: number;
  accuracy: number;              // 0–100
  status: "mastered" | "improving" | "struggling" | "untouched";
};

export type DifficultyStat = {
  level: "easy" | "medium" | "hard";
  attempts: number;
  accuracy: number;
  avgSecPerQ: number;
};

export type TimeManagementModel = {
  avgSecPerQ: number;
  fastestSection: { name: string; avgSecPerQ: number } | null;
  slowestSection: { name: string; avgSecPerQ: number } | null;
  timeLostSec: number;           // time on wrong + skipped-with-time
  paceTrend: "improving" | "steady" | "slowing";
};

export type MistakeBreakdown = {
  conceptual: number;
  careless: number;
  guessing: number;
  skipped: number;
  overconfident: number;
  total: number;
};

export type PredictionsModel = {
  expectedScorePct: number;      // 0–100
  expectedPercentile: number;    // 1–99
  readiness: number;             // 0–100
  examConfidence: "low" | "medium" | "high";
  prepDaysRemaining: number | null;
};

export type MockAnalyticsInsight = {
  id: string;
  tone: "positive" | "neutral" | "warning";
  title: string;
  detail: string;
};

export type DailyActivityPoint = { date: string; attempts: number; accuracy: number };

export type MockAnalyticsViewModel = {
  // Base dashboard metrics (reused, not recomputed).
  base: MockDashboardMetrics;

  // Counts
  totalTests: number;
  totalAttempts: number;
  submittedAttempts: MockAttempt[];

  // Performance
  overallAccuracy: number;
  avgSecPerQuestion: number;
  completionRate: number;        // % questions attempted across submitted attempts
  skippedRate: number;
  negativeMarksTotal: number;
  streakDays: number;
  studyTimeSec: number;
  consistencyScore: number;      // 0–100 (100 = perfectly consistent)
  confidenceScore: number;       // 0–100 (calibration proxy)
  readiness: number;
  percentileEstimate: number;
  trendDelta: number;

  // Segmentation
  subjectStats: SubjectStat[];
  strongSubjects: SubjectStat[];
  weakSubjects: SubjectStat[];
  topicHeatmap: TopicHeatCell[];
  difficultyStats: DifficultyStat[];

  // Trends
  trend: TrendPoint[];
  dailyActivity: DailyActivityPoint[];

  // Time / mistakes / predictions
  timeManagement: TimeManagementModel;
  mistakes: MistakeBreakdown;
  predictions: PredictionsModel;

  // Guidance
  recommendations: MockRecommendation[];
  insights: MockAnalyticsInsight[];
};

// ---------- helpers ----------

function norm(v: unknown): string {
  if (Array.isArray(v)) return [...v].map(String).sort().join("|");
  return String(v ?? "");
}

function isAnswered(a?: MockAnswerState): boolean {
  if (!a) return false;
  if (a.text && a.text.trim()) return true;
  const s = a.selected;
  if (s === undefined || s === null || s === "") return false;
  if (Array.isArray(s) && s.length === 0) return false;
  return true;
}

function safeDiv(n: number, d: number): number {
  return d > 0 ? n / d : 0;
}

function stddev(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = xs.reduce((s, x) => s + x, 0) / xs.length;
  const v = xs.reduce((s, x) => s + (x - m) * (x - m), 0) / xs.length;
  return Math.sqrt(v);
}

// ---------- builder ----------

export function buildMockAnalyticsViewModel(input: {
  tests: MockTest[];
  attempts: MockAttempt[];
  continueId: string | null;
  upcomingExamInDays?: number | null;
}): MockAnalyticsViewModel {
  const { tests, attempts, continueId } = input;
  const base = buildMockDashboardMetrics({ tests, attempts, continueId });
  const submitted = base.submittedAttempts;

  const testById = new Map(tests.map((t) => [t.id, t]));

  // Per-question walkthrough (single pass for all per-question metrics).
  let totalQuestions = 0;
  let attemptedCount = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let skippedCount = 0;
  let timeOnCorrect = 0;
  let timeOnWrong = 0;
  let timeOnSkipped = 0;
  let negativeMarksTotal = 0;

  const topicAgg = new Map<string, { subj: string; topic: string; total: number; correct: number }>();
  const diffAgg: Record<"easy" | "medium" | "hard", { total: number; correct: number; timeSec: number }> = {
    easy: { total: 0, correct: 0, timeSec: 0 },
    medium: { total: 0, correct: 0, timeSec: 0 },
    hard: { total: 0, correct: 0, timeSec: 0 },
  };
  const sectionAgg = new Map<string, { name: string; total: number; timeSec: number }>();

  const mistakes: MistakeBreakdown = {
    conceptual: 0, careless: 0, guessing: 0, skipped: 0, overconfident: 0, total: 0,
  };

  for (const a of submitted) {
    const t = testById.get(a.testId);
    if (!t) continue;
    negativeMarksTotal += a.negative || 0;

    const sectionByQ = new Map<string, string>();
    for (const sec of t.sections || []) {
      for (const qid of sec.questionIds) sectionByQ.set(qid, sec.name);
    }

    for (const q of t.questions) {
      totalQuestions++;
      const ans = a.answers[q.id];
      const answered = isAnswered(ans);
      const correct = answered && norm(ans!.selected ?? ans!.text) === norm(q.answer);
      const tSec = Math.max(0, Math.round((ans?.timeSpentMs ?? 0) / 1000));

      if (answered) {
        attemptedCount++;
        if (correct) { correctCount++; timeOnCorrect += tSec; }
        else { wrongCount++; timeOnWrong += tSec; }
      } else {
        skippedCount++;
        timeOnSkipped += tSec;
      }

      const subj = q.subject || "General";
      const topic = q.topic || q.chapter || "Untagged";
      const tk = `${subj} / ${topic}`;
      const bucket = topicAgg.get(tk) ?? { subj, topic, total: 0, correct: 0 };
      bucket.total++;
      if (correct) bucket.correct++;
      topicAgg.set(tk, bucket);

      const d = (q.difficulty as "easy" | "medium" | "hard") || "medium";
      const db = diffAgg[d] ?? diffAgg.medium;
      db.total++;
      db.timeSec += tSec;
      if (correct) db.correct++;

      const sName = sectionByQ.get(q.id) || "Main";
      const sb = sectionAgg.get(sName) ?? { name: sName, total: 0, timeSec: 0 };
      sb.total++;
      sb.timeSec += tSec;
      sectionAgg.set(sName, sb);

      // Mistake classification (heuristic; reuses fields we already have)
      if (!answered) {
        mistakes.skipped++;
      } else if (!correct) {
        const conf = ans?.confidence;
        if (conf === "high") mistakes.overconfident++;
        else if (tSec > 0 && tSec < 15) mistakes.careless++;
        else if (conf === "low") mistakes.guessing++;
        else mistakes.conceptual++;
      }
    }
  }
  mistakes.total =
    mistakes.conceptual + mistakes.careless + mistakes.guessing +
    mistakes.skipped + mistakes.overconfident;

  const overallAccuracy = safeDiv(correctCount, totalQuestions) * 100;
  const completionRate = safeDiv(attemptedCount, totalQuestions) * 100;
  const skippedRate = safeDiv(skippedCount, totalQuestions) * 100;
  const totalTimeSec = timeOnCorrect + timeOnWrong + timeOnSkipped;
  const avgSecPerQuestion = safeDiv(totalTimeSec, totalQuestions);

  // Topic heatmap
  const topicHeatmap: TopicHeatCell[] = Array.from(topicAgg.values()).map((v) => {
    const acc = v.total ? (v.correct / v.total) * 100 : 0;
    const status: TopicHeatCell["status"] =
      v.total === 0 ? "untouched"
      : acc >= 80 ? "mastered"
      : acc >= 55 ? "improving"
      : "struggling";
    return {
      key: `${v.subj} / ${v.topic}`,
      subject: v.subj,
      topic: v.topic,
      attempts: v.total,
      accuracy: Math.round(acc),
      status,
    };
  }).sort((a, b) => a.accuracy - b.accuracy);

  const difficultyStats: DifficultyStat[] = (["easy", "medium", "hard"] as const).map((level) => {
    const d = diffAgg[level];
    return {
      level,
      attempts: d.total,
      accuracy: Math.round(safeDiv(d.correct, d.total) * 100),
      avgSecPerQ: Math.round(safeDiv(d.timeSec, d.total)),
    };
  });

  // Trend (oldest -> newest)
  const ordered = [...submitted].sort(
    (a, b) => (a.submittedAt || a.startedAt) - (b.submittedAt || b.startedAt),
  );
  const trend: TrendPoint[] = ordered.map((a, i) => {
    const t = testById.get(a.testId);
    const qs = t?.questions.length ?? 0;
    const avgSec = qs ? (a.durationUsedSec || 0) / qs : 0;
    const acc = a.accuracy ?? 0;
    const readiness = Math.min(100, Math.round(acc * 0.7 + Math.min(i + 1, 20) * 1.5));
    return {
      attemptId: a.id,
      index: i + 1,
      date: a.submittedAt || a.startedAt,
      accuracy: Math.round(acc),
      avgSecPerQ: Math.round(avgSec),
      score: a.score ?? 0,
      maxScore: a.maxScore ?? 0,
      readiness,
    };
  });

  // Daily activity — last 14 days
  const dailyActivity: DailyActivityPoint[] = (() => {
    const out: DailyActivityPoint[] = [];
    const map = new Map<string, { attempts: number; accSum: number }>();
    for (const a of submitted) {
      const d = new Date(a.submittedAt || a.startedAt);
      const key = d.toISOString().slice(0, 10);
      const cur = map.get(key) ?? { attempts: 0, accSum: 0 };
      cur.attempts++;
      cur.accSum += a.accuracy || 0;
      map.set(key, cur);
    }
    const cursor = new Date();
    for (let i = 13; i >= 0; i--) {
      const dt = new Date(cursor);
      dt.setDate(dt.getDate() - i);
      const key = dt.toISOString().slice(0, 10);
      const v = map.get(key);
      out.push({
        date: key,
        attempts: v?.attempts ?? 0,
        accuracy: v ? Math.round(v.accSum / v.attempts) : 0,
      });
    }
    return out;
  })();

  // Consistency / confidence
  const consistencyScore = (() => {
    const accs = submitted.map((a) => a.accuracy || 0);
    if (accs.length < 2) return submitted.length ? 60 : 0;
    const sd = stddev(accs);
    return Math.max(0, Math.min(100, Math.round(100 - sd * 2)));
  })();

  const confidenceScore = (() => {
    // Correct answers with meaningful time = calibrated.
    const denom = correctCount + wrongCount;
    if (!denom) return 0;
    return Math.round(safeDiv(correctCount, denom) * 100);
  })();

  // Time management
  const sections = Array.from(sectionAgg.values()).map((s) => ({
    name: s.name,
    avgSecPerQ: Math.round(safeDiv(s.timeSec, s.total)),
  })).filter((s) => s.avgSecPerQ > 0);

  const fastestSection = sections.length ? sections.reduce((m, s) => s.avgSecPerQ < m.avgSecPerQ ? s : m) : null;
  const slowestSection = sections.length ? sections.reduce((m, s) => s.avgSecPerQ > m.avgSecPerQ ? s : m) : null;

  const paceTrend: TimeManagementModel["paceTrend"] = (() => {
    if (trend.length < 4) return "steady";
    const half = Math.floor(trend.length / 2);
    const early = trend.slice(0, half).map((p) => p.avgSecPerQ);
    const late = trend.slice(half).map((p) => p.avgSecPerQ);
    const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / (xs.length || 1);
    const delta = avg(late) - avg(early);
    if (delta <= -3) return "improving";
    if (delta >= 3) return "slowing";
    return "steady";
  })();

  const timeManagement: TimeManagementModel = {
    avgSecPerQ: Math.round(avgSecPerQuestion),
    fastestSection,
    slowestSection,
    timeLostSec: timeOnWrong + timeOnSkipped,
    paceTrend,
  };

  // Predictions
  const predictions: PredictionsModel = (() => {
    const readiness = base.readiness;
    const expectedScorePct = Math.round(overallAccuracy * 0.75 + readiness * 0.25);
    const expectedPercentile = Math.min(99, Math.max(1, Math.round(readiness * 0.95 + 5)));
    const examConfidence: PredictionsModel["examConfidence"] =
      readiness >= 75 ? "high" : readiness >= 50 ? "medium" : "low";
    return {
      expectedScorePct,
      expectedPercentile,
      readiness,
      examConfidence,
      prepDaysRemaining: input.upcomingExamInDays ?? null,
    };
  })();

  // Insights (reused by Raman / AI Review)
  const insights: MockAnalyticsInsight[] = [];
  if (base.trendDelta >= 5) {
    insights.push({
      id: "trend-up", tone: "positive",
      title: "Accuracy trending up",
      detail: `Your last 3 mocks are ${base.trendDelta}% points above the previous 3.`,
    });
  } else if (base.trendDelta <= -5) {
    insights.push({
      id: "trend-down", tone: "warning",
      title: "Accuracy slipping",
      detail: `Down ${Math.abs(base.trendDelta)}% points across your last 3 mocks — revise before adding new topics.`,
    });
  }
  if (base.weakSubjects[0]) {
    const w = base.weakSubjects[0];
    insights.push({
      id: `weak-${w.key}`, tone: "warning",
      title: `Focus on ${w.key}`,
      detail: `Accuracy is ${Math.round(w.accuracy)}% — a targeted mini-mock will move this fastest.`,
    });
  }
  if (mistakes.careless > mistakes.conceptual && mistakes.total >= 5) {
    insights.push({
      id: "careless", tone: "warning",
      title: "Careless mistakes dominate",
      detail: "Slow down on the first read — most wrong answers are rushed, not unknown.",
    });
  }
  if (timeManagement.paceTrend === "improving") {
    insights.push({
      id: "pace-up", tone: "positive",
      title: "Pace is improving",
      detail: `Average question time is dropping across recent mocks — good exam-day sign.`,
    });
  }
  if (consistencyScore >= 75 && submitted.length >= 3) {
    insights.push({
      id: "consistent", tone: "positive",
      title: "Consistent performer",
      detail: "Your scores vary very little — you're building a reliable baseline.",
    });
  }

  return {
    base,
    totalTests: base.totalTests,
    totalAttempts: base.totalAttempts,
    submittedAttempts: submitted,

    overallAccuracy: Math.round(overallAccuracy),
    avgSecPerQuestion: Math.round(avgSecPerQuestion),
    completionRate: Math.round(completionRate),
    skippedRate: Math.round(skippedRate),
    negativeMarksTotal: Math.round(negativeMarksTotal * 10) / 10,
    streakDays: base.streakDays,
    studyTimeSec: base.studyTimeSec,
    consistencyScore,
    confidenceScore,
    readiness: base.readiness,
    percentileEstimate: base.percentileEstimate,
    trendDelta: base.trendDelta,

    subjectStats: [...base.strongSubjects, ...base.weakSubjects]
      .filter((v, i, arr) => arr.findIndex((x) => x.key === v.key) === i),
    strongSubjects: base.strongSubjects,
    weakSubjects: base.weakSubjects,
    topicHeatmap,
    difficultyStats,

    trend,
    dailyActivity,

    timeManagement,
    mistakes,
    predictions,

    recommendations: base.recommendations,
    insights,
  };
}
