// Analytics & Readiness Agent — pure derivation over Student Intelligence
// and other agents' outputs. Additive: no schema, no new tables, no writes.
// Emits the structured JSON contract described in the agent spec.

import type { StudentIntelligence } from "@/lib/student-intelligence.functions";
import {
  AnalyticsReadinessSchema,
  ANALYTICS_SCHEMA_VERSION,
  ANALYTICS_ENGINE_VERSION,
  type AnalyticsMetadata,
} from "@/lib/schema/analytics-readiness";

export type ReadinessBand = "critical" | "weak" | "needs_revision" | "ready";
export type ProbabilityBand = "low" | "moderate" | "high";

export type TopicStatus = {
  topic: string;
  subject: string | null;
  chapter: string | null;
  status: ReadinessBand;
  mastery: number | null;
  reason: string;
};

export type SubjectScore = {
  subject: string;
  readiness_pct: number;
  reason: string;
  topic_count: number;
};

export type RevisionPriorityItem = {
  topic: string;
  priority: "critical" | "high" | "medium" | "low";
  reason: string;
  last_practiced_at: string | null;
};

export type AnalyticsRecommendation = {
  id: string;
  title: string;
  priority: 1 | 2 | 3;
  reason: string;
};

export type NextBestAction = {
  action:
    | "critical_revision"
    | "upcoming_exam_prep"
    | "weak_topic_practice"
    | "pending_mock"
    | "daily_challenge"
    | "pyq_practice"
    | "flashcards"
    | "ai_tutor";
  title: string;
  reason: string;
};

export type AnalyticsReadinessReport = {
  version: 1;
  generated_at: string;
  overall_readiness: {
    score_pct: number;
    band: ReadinessBand;
    factors: {
      coverage_pct: number;
      accuracy_pct: number;
      consistency_pct: number;
      revision_health_pct: number;
      mock_performance_pct: number;
      recent_trend_pct: number;
      difficulty_handled_pct: number;
      pyq_performance_pct: number;
    };
    explanations: string[];
    data_sufficiency: "insufficient" | "partial" | "sufficient";
  };
  subject_scores: SubjectScore[];
  topic_status: TopicStatus[];
  exam_prediction: {
    probability_pct: number;
    band: ProbabilityBand;
    disclaimer: string;
    based_on: string[];
  };
  revision_priority: RevisionPriorityItem[];
  performance_trends: {
    weekly_accuracy_pct: number | null;
    monthly_progress_pct: number | null;
    mock_trend: "up" | "flat" | "down" | "unknown";
    speed_trend: "up" | "flat" | "down" | "unknown";
    study_time_min_avg: number | null;
    consistency_pct: number;
    retention_pct: number | null;
    improvement_curve: number | null;
  };
  error_analysis: {
    conceptual: number;
    calculation: number;
    memory: number;
    careless: number;
    time_pressure: number;
    guessing: number;
    language: number;
    suggestions: string[];
  };
  confidence_analysis: {
    overconfidence: boolean;
    low_confidence: boolean;
    decision_uncertainty: boolean;
    knowledge_gaps: boolean;
    notes: string[];
  };
  focus_score: { score_pct: number; suggestions: string[] };
  burnout_risk: {
    band: "low" | "moderate" | "high";
    signals: string[];
    recommendations: string[];
  };
  next_best_action: NextBestAction;
  recommendations: AnalyticsRecommendation[];
  achievements: { id: string; title: string; earned: boolean }[];
  charts: { id: string; title: string; kind: string; data: (number | { label: string; value: number })[] }[];
  meta: AnalyticsMetadata;
  download_report: {
    available: boolean;
    formats: ("daily" | "weekly" | "monthly" | "pre_exam")[];
  };
};

export type AnalyticsInputs = {
  si: StudentIntelligence;
  mocks?: { score_pct: number; attempted_at: string; avg_time_sec?: number }[];
  daily_challenge_history?: { accuracy_pct: number; completed_at: string }[];
  pyq_sessions?: { accuracy_pct: number; year?: number }[];
  focus_signals?: {
    avg_session_min?: number;
    interruptions_per_hour?: number;
    late_night_sessions?: number;
  };
  upcoming_exam_in_days?: number | null;
};

const clamp = (v: number, min = 0, max = 100) => Math.max(min, Math.min(max, v));
const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

function band(score: number): ReadinessBand {
  if (score >= 80) return "ready";
  if (score >= 60) return "needs_revision";
  if (score >= 40) return "weak";
  return "critical";
}

function trend(nums: number[]): "up" | "flat" | "down" | "unknown" {
  if (nums.length < 2) return "unknown";
  const first = avg(nums.slice(0, Math.ceil(nums.length / 2)));
  const last = avg(nums.slice(Math.ceil(nums.length / 2)));
  const delta = last - first;
  if (delta > 3) return "up";
  if (delta < -3) return "down";
  return "flat";
}

export function generateAnalyticsReadinessReport(
  inputs: AnalyticsInputs,
): AnalyticsReadinessReport {
  const { si } = inputs;
  const p = si.performance;

  const coverage = clamp(
    ((p.mastery?.mastered ?? 0) + (p.mastery?.progressing ?? 0) * 0.5) /
      Math.max(1, (p.mastery?.mastered ?? 0) + (p.mastery?.progressing ?? 0) + (p.mastery?.weak ?? 0)) *
      100,
  );
  const accuracy = clamp(p.overall_accuracy ?? 0);
  const streak = p.streak?.current ?? 0;
  const consistency = clamp(Math.min(100, streak * 4));
  const revisionHealth = clamp(
    100 - Math.min(100, (si.revision.overdue.length * 10 + si.revision.due_today.length * 5)),
  );
  const mockScores = (inputs.mocks ?? []).map((m) => m.score_pct);
  const mockPerf = mockScores.length ? clamp(avg(mockScores)) : accuracy;
  const dcScores = (inputs.daily_challenge_history ?? []).map((d) => d.accuracy_pct);
  const recentTrendScore = clamp(50 + (trend(dcScores) === "up" ? 30 : trend(dcScores) === "down" ? -30 : 0));
  const difficultyHandled = clamp((accuracy + mockPerf) / 2);
  const pyqPerf = inputs.pyq_sessions?.length
    ? clamp(avg(inputs.pyq_sessions.map((s) => s.accuracy_pct)))
    : accuracy;

  const factors = {
    coverage_pct: Math.round(coverage),
    accuracy_pct: Math.round(accuracy),
    consistency_pct: Math.round(consistency),
    revision_health_pct: Math.round(revisionHealth),
    mock_performance_pct: Math.round(mockPerf),
    recent_trend_pct: Math.round(recentTrendScore),
    difficulty_handled_pct: Math.round(difficultyHandled),
    pyq_performance_pct: Math.round(pyqPerf),
  };

  const weights = {
    coverage_pct: 0.15,
    accuracy_pct: 0.15,
    consistency_pct: 0.1,
    revision_health_pct: 0.1,
    mock_performance_pct: 0.2,
    recent_trend_pct: 0.1,
    difficulty_handled_pct: 0.1,
    pyq_performance_pct: 0.1,
  } as const;
  const overallScore = Math.round(
    (Object.keys(weights) as (keyof typeof weights)[]).reduce(
      (s, k) => s + factors[k] * weights[k],
      0,
    ),
  );

  const dataPoints =
    (mockScores.length >= 2 ? 1 : 0) +
    (dcScores.length >= 3 ? 1 : 0) +
    (si.mastery.weak.length + si.mastery.strong.length >= 5 ? 1 : 0);
  const dataSufficiency: "insufficient" | "partial" | "sufficient" =
    dataPoints >= 3 ? "sufficient" : dataPoints >= 1 ? "partial" : "insufficient";

  const explanations: string[] = [];
  explanations.push(`${factors.coverage_pct}% syllabus covered`);
  explanations.push(
    `Accuracy ${trend(dcScores) === "up" ? "improving" : trend(dcScores) === "down" ? "dropping" : "stable"}`,
  );
  if (factors.revision_health_pct < 70) explanations.push("Revision slightly weak");
  if (factors.mock_performance_pct >= 60) explanations.push("Mock scores stable");
  if (dataSufficiency === "insufficient")
    explanations.push("Not enough data yet. Complete 2 more mocks for reliable analysis.");

  // Subject aggregation from mastery topics.
  const subjectMap = new Map<string, { sum: number; n: number; strong: string[]; weak: string[] }>();
  for (const t of [...si.mastery.strong, ...si.mastery.weak]) {
    const key = t.subject ?? "General";
    const s = subjectMap.get(key) ?? { sum: 0, n: 0, strong: [], weak: [] };
    const m = (t.mastery ?? 0) * 100;
    s.sum += m;
    s.n += 1;
    if (m >= 70) s.strong.push(t.title);
    else s.weak.push(t.title);
    subjectMap.set(key, s);
  }
  const subject_scores: SubjectScore[] = Array.from(subjectMap.entries()).map(([subject, v]) => ({
    subject,
    readiness_pct: Math.round(v.sum / Math.max(1, v.n)),
    topic_count: v.n,
    reason: [
      v.strong.slice(0, 2).map((s) => `${s} strong`).join(", "),
      v.weak.slice(0, 2).map((s) => `${s} weak`).join(", "),
    ]
      .filter(Boolean)
      .join(" · ") || "Baseline from mastery signals",
  }));

  const topic_status: TopicStatus[] = [...si.mastery.weak, ...si.mastery.strong].map((t) => {
    const m = (t.mastery ?? 0) * 100;
    let status: ReadinessBand = "ready";
    if (m < 40) status = "critical";
    else if (m < 55) status = "weak";
    else if (m < 75) status = "needs_revision";
    return {
      topic: t.title,
      subject: t.subject,
      chapter: t.chapter,
      status,
      mastery: t.mastery,
      reason:
        status === "ready"
          ? "Consistent accuracy across recent attempts"
          : status === "needs_revision"
            ? "Mastery slipping — schedule spaced revision"
            : status === "weak"
              ? "Accuracy below threshold — needs focused practice"
              : "Critical gap — start from fundamentals",
    };
  });

  const probability_pct = Math.round(overallScore * 0.9 + factors.recent_trend_pct * 0.1);
  const probBand: ProbabilityBand = probability_pct >= 75 ? "high" : probability_pct >= 50 ? "moderate" : "low";

  const revision_priority: RevisionPriorityItem[] = [
    ...si.revision.overdue.map((r) => ({
      topic: r.title,
      priority: "critical" as const,
      reason: `Overdue for revision. Last practiced ${r.last_practiced_at ?? "long ago"}.`,
      last_practiced_at: r.last_practiced_at,
    })),
    ...si.revision.due_today.map((r) => ({
      topic: r.title,
      priority: "high" as const,
      reason: "Due today per spaced repetition schedule.",
      last_practiced_at: r.last_practiced_at,
    })),
    ...si.revision.due_tomorrow.map((r) => ({
      topic: r.title,
      priority: "medium" as const,
      reason: "Coming up tomorrow — pre-load memory.",
      last_practiced_at: r.last_practiced_at,
    })),
  ].slice(0, 15);

  // Confidence heuristics from focus/mocks.
  const avgTime = avg((inputs.mocks ?? []).map((m) => m.avg_time_sec ?? 0).filter((n) => n > 0));
  const confidence_analysis = {
    overconfidence: accuracy < 55 && avgTime > 0 && avgTime < 30,
    low_confidence: avgTime > 90,
    decision_uncertainty: false,
    knowledge_gaps: si.mastery.weak.length >= 5,
    notes: [] as string[],
  };
  if (confidence_analysis.overconfidence)
    confidence_analysis.notes.push("Answering fast but low accuracy — slow down and verify.");
  if (confidence_analysis.low_confidence)
    confidence_analysis.notes.push("Spending too long per question — build recall speed with flashcards.");
  if (confidence_analysis.knowledge_gaps)
    confidence_analysis.notes.push("Multiple weak topics detected — prioritize focused study blocks.");

  const focus = inputs.focus_signals ?? {};
  const focusScore = clamp(
    100 -
      (focus.interruptions_per_hour ?? 0) * 8 -
      (focus.late_night_sessions ?? 0) * 5 -
      ((focus.avg_session_min ?? 30) < 15 ? 20 : 0),
  );

  const burnoutSignals: string[] = [];
  if ((focus.late_night_sessions ?? 0) >= 3) burnoutSignals.push("Frequent late-night study sessions");
  if (trend(dcScores) === "down") burnoutSignals.push("Recent accuracy trending down");
  if ((focus.avg_session_min ?? 30) > 180) burnoutSignals.push("Very long study sessions without breaks");
  const burnoutBand: "low" | "moderate" | "high" =
    burnoutSignals.length >= 2 ? "high" : burnoutSignals.length === 1 ? "moderate" : "low";

  const next_best_action: NextBestAction = si.revision.overdue.length
    ? {
        action: "critical_revision",
        title: `Revise ${si.revision.overdue[0].title}`,
        reason: "Overdue revision — highest impact on retention right now.",
      }
    : inputs.upcoming_exam_in_days && inputs.upcoming_exam_in_days <= 7
      ? {
          action: "upcoming_exam_prep",
          title: "Run a full-length mock",
          reason: `Exam in ${inputs.upcoming_exam_in_days} days — simulate the real paper.`,
        }
      : si.mastery.weak.length
        ? {
            action: "weak_topic_practice",
            title: `Practice ${si.mastery.weak[0].title}`,
            reason: "Weakest topic based on recent mastery signals.",
          }
        : mockScores.length < 2
          ? { action: "pending_mock", title: "Take a diagnostic mock", reason: "More mock data unlocks reliable readiness." }
          : { action: "daily_challenge", title: "Complete today's challenge", reason: "Maintain streak and adaptive difficulty." };

  const recommendations: AnalyticsRecommendation[] = si.recommendations.slice(0, 5).map((r, i) => ({
    id: `sil_${i}`,
    title: r.title,
    priority: (r.priority as 1 | 2 | 3) ?? 2,
    reason: r.reason,
  }));

  const achievements = [
    { id: "streak_7", title: "7-day streak", earned: streak >= 7 },
    { id: "accuracy_90", title: "Accuracy 90+", earned: accuracy >= 90 },
    { id: "mock_warrior", title: "Mock Warrior", earned: mockScores.length >= 5 },
    { id: "revision_master", title: "Revision Master", earned: si.revision.queue_size === 0 },
    { id: "pyq_champion", title: "PYQ Champion", earned: (inputs.pyq_sessions?.length ?? 0) >= 5 },
  ];

  const charts = [
    { id: "weekly_accuracy", title: "Weekly Accuracy", kind: "line", data: dcScores.slice(-14) },
    { id: "mock_trend", title: "Mock Trend", kind: "line", data: mockScores.slice(-10) },
    {
      id: "subject_heatmap",
      title: "Subject Heatmap",
      kind: "heatmap",
      data: subject_scores.map((s) => ({ label: s.subject, value: s.readiness_pct })),
    },
  ];

  const generatedAt = new Date().toISOString();
  const dataWindowParts = [
    mockScores.length ? `${mockScores.length} mocks` : null,
    dcScores.length ? `${dcScores.length} daily challenges` : null,
    inputs.pyq_sessions?.length ? `${inputs.pyq_sessions.length} pyq sessions` : null,
  ].filter(Boolean);
  const confidenceScore =
    dataSufficiency === "sufficient" ? 0.9 : dataSufficiency === "partial" ? 0.6 : 0.2;

  const report = {
    version: 1 as const,
    generated_at: generatedAt,
    overall_readiness: {
      score_pct: overallScore,
      band: band(overallScore),
      factors,
      explanations,
      data_sufficiency: dataSufficiency,
    },
    subject_scores,
    topic_status,
    exam_prediction: {
      probability_pct,
      band: probBand,
      disclaimer: "Based on current preparation data. Not a guarantee of results.",
      based_on: ["mock performance", "recent accuracy trend", "syllabus coverage", "revision health"],
    },
    revision_priority,
    performance_trends: {
      weekly_accuracy_pct: dcScores.length ? Math.round(avg(dcScores.slice(-7))) : null,
      monthly_progress_pct: dcScores.length ? Math.round(avg(dcScores.slice(-30))) : null,
      mock_trend: trend(mockScores),
      speed_trend: "unknown",
      study_time_min_avg: focus.avg_session_min ?? null,
      consistency_pct: Math.round(consistency),
      retention_pct: revisionHealth,
      improvement_curve:
        dcScores.length >= 4 ? Math.round(avg(dcScores.slice(-3)) - avg(dcScores.slice(0, 3))) : null,
    },
    error_analysis: {
      conceptual: 0,
      calculation: 0,
      memory: 0,
      careless: 0,
      time_pressure: 0,
      guessing: 0,
      language: 0,
      suggestions: [
        "Log wrong answers with a reason tag to unlock deeper error analysis.",
      ],
    },
    confidence_analysis,
    focus_score: {
      score_pct: Math.round(focusScore),
      suggestions:
        focusScore < 70
          ? ["Use focus mode for 25-minute Pomodoro blocks.", "Silence notifications during study sessions."]
          : ["Great focus — keep session length between 45-90 min."],
    },
    burnout_risk: {
      band: burnoutBand,
      signals: burnoutSignals,
      recommendations:
        burnoutBand === "high"
          ? ["Take a lighter revision day.", "Sleep by 11pm for the next 3 days."]
          : ["Maintain current rhythm."],
    },
    next_best_action,
    recommendations,
    achievements,
    charts,
    download_report: {
      available: dataSufficiency !== "insufficient",
      formats: ["daily", "weekly", "monthly", "pre_exam"] as ("daily" | "weekly" | "monthly" | "pre_exam")[],
    },
    meta: {
      schema_version: ANALYTICS_SCHEMA_VERSION,
      generated_at: generatedAt,
      analytics_version: ANALYTICS_ENGINE_VERSION,
      confidence: confidenceScore,
      data_window: dataWindowParts.length ? dataWindowParts.join(", ") : "baseline",
    } satisfies AnalyticsMetadata,
  };

  // Validate against the frozen canonical contract before returning.
  AnalyticsReadinessSchema.parse(report);
  return report as AnalyticsReadinessReport;
}
