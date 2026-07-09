// Canonical Analytics & Readiness schema — frozen v1.0 public contract.
// Every consumer (Dashboard, Raman, Classroom, Exam Hub, Reports, Mobile,
// Parent Mode, Admin, Public APIs) MUST depend on this file, never on
// implementation details of the server module.
//
// Additive only. Use `.passthrough()` on object schemas so future fields
// don't break existing consumers. Bumping any field's shape requires a
// schema_version bump and a migration note in schema/README.md.

import { z } from "zod";

export const ReadinessBandSchema = z.enum(["critical", "weak", "needs_revision", "ready"]);
export const ProbabilityBandSchema = z.enum(["low", "moderate", "high"]);
export const PrioritySchema = z.enum(["critical", "high", "medium", "low"]);
export const TrendSchema = z.enum(["up", "flat", "down", "unknown"]);
export const DataSufficiencySchema = z.enum(["insufficient", "partial", "sufficient"]);

export const OverallReadinessSchema = z
  .object({
    score_pct: z.number().min(0).max(100),
    band: ReadinessBandSchema,
    factors: z
      .object({
        coverage_pct: z.number(),
        accuracy_pct: z.number(),
        consistency_pct: z.number(),
        revision_health_pct: z.number(),
        mock_performance_pct: z.number(),
        recent_trend_pct: z.number(),
        difficulty_handled_pct: z.number(),
        pyq_performance_pct: z.number(),
      })
      .passthrough(),
    explanations: z.array(z.string()),
    data_sufficiency: DataSufficiencySchema,
  })
  .passthrough();

export const SubjectReadinessSchema = z
  .object({
    subject: z.string(),
    readiness_pct: z.number(),
    reason: z.string(),
    topic_count: z.number(),
  })
  .passthrough();

export const TopicReadinessSchema = z
  .object({
    topic: z.string(),
    subject: z.string().nullable(),
    chapter: z.string().nullable(),
    status: ReadinessBandSchema,
    mastery: z.number().nullable(),
    reason: z.string(),
  })
  .passthrough();

export const ExamPredictionSchema = z
  .object({
    probability_pct: z.number(),
    band: ProbabilityBandSchema,
    disclaimer: z.string(),
    based_on: z.array(z.string()),
  })
  .passthrough();

export const RevisionPrioritySchema = z
  .object({
    topic: z.string(),
    priority: PrioritySchema,
    reason: z.string(),
    last_practiced_at: z.string().nullable(),
  })
  .passthrough();

export const PerformanceTrendSchema = z
  .object({
    weekly_accuracy_pct: z.number().nullable(),
    monthly_progress_pct: z.number().nullable(),
    mock_trend: TrendSchema,
    speed_trend: TrendSchema,
    study_time_min_avg: z.number().nullable(),
    consistency_pct: z.number(),
    retention_pct: z.number().nullable(),
    improvement_curve: z.number().nullable(),
  })
  .passthrough();

export const ErrorAnalysisSchema = z
  .object({
    conceptual: z.number(),
    calculation: z.number(),
    memory: z.number(),
    careless: z.number(),
    time_pressure: z.number(),
    guessing: z.number(),
    language: z.number(),
    suggestions: z.array(z.string()),
  })
  .passthrough();

export const ConfidenceAnalysisSchema = z
  .object({
    overconfidence: z.boolean(),
    low_confidence: z.boolean(),
    decision_uncertainty: z.boolean(),
    knowledge_gaps: z.boolean(),
    notes: z.array(z.string()),
  })
  .passthrough();

export const FocusScoreSchema = z
  .object({ score_pct: z.number(), suggestions: z.array(z.string()) })
  .passthrough();

export const BurnoutRiskSchema = z
  .object({
    band: z.enum(["low", "moderate", "high"]),
    signals: z.array(z.string()),
    recommendations: z.array(z.string()),
  })
  .passthrough();

export const NextBestActionSchema = z
  .object({
    action: z.enum([
      "critical_revision",
      "upcoming_exam_prep",
      "weak_topic_practice",
      "pending_mock",
      "daily_challenge",
      "pyq_practice",
      "flashcards",
      "ai_tutor",
    ]),
    title: z.string(),
    reason: z.string(),
  })
  .passthrough();

export const RecommendationSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3)]),
    reason: z.string(),
  })
  .passthrough();

export const AchievementSchema = z
  .object({ id: z.string(), title: z.string(), earned: z.boolean() })
  .passthrough();

export const ChartSchema = z
  .object({
    id: z.string(),
    title: z.string(),
    kind: z.string(),
    data: z.array(
      z.union([z.number(), z.object({ label: z.string(), value: z.number() }).passthrough()]),
    ),
  })
  .passthrough();

export const ReportDownloadSchema = z
  .object({
    available: z.boolean(),
    formats: z.array(z.enum(["daily", "weekly", "monthly", "pre_exam"])),
  })
  .passthrough();

export const AnalyticsMetadataSchema = z
  .object({
    schema_version: z.literal("1.0"),
    generated_at: z.string(),
    student_snapshot_version: z.string().optional(),
    analytics_version: z.string(),
    confidence: z.number().min(0).max(1),
    data_window: z.string(),
  })
  .passthrough();

export const AnalyticsReadinessSchema = z
  .object({
    // Kept for backward compatibility with the pre-schema report shape.
    version: z.literal(1).optional(),
    generated_at: z.string().optional(),

    overall_readiness: OverallReadinessSchema,
    subject_scores: z.array(SubjectReadinessSchema),
    topic_status: z.array(TopicReadinessSchema),
    exam_prediction: ExamPredictionSchema,
    revision_priority: z.array(RevisionPrioritySchema),
    performance_trends: PerformanceTrendSchema,
    error_analysis: ErrorAnalysisSchema,
    confidence_analysis: ConfidenceAnalysisSchema,
    focus_score: FocusScoreSchema,
    burnout_risk: BurnoutRiskSchema,
    next_best_action: NextBestActionSchema,
    recommendations: z.array(RecommendationSchema),
    achievements: z.array(AchievementSchema),
    charts: z.array(ChartSchema),
    download_report: ReportDownloadSchema,
    meta: AnalyticsMetadataSchema,
  })
  .passthrough();

// Inferred types — consumers import these instead of hand-writing shapes.
export type ReadinessBand = z.infer<typeof ReadinessBandSchema>;
export type ProbabilityBand = z.infer<typeof ProbabilityBandSchema>;
export type Priority = z.infer<typeof PrioritySchema>;
export type Trend = z.infer<typeof TrendSchema>;
export type DataSufficiency = z.infer<typeof DataSufficiencySchema>;
export type OverallReadiness = z.infer<typeof OverallReadinessSchema>;
export type SubjectReadiness = z.infer<typeof SubjectReadinessSchema>;
export type TopicReadiness = z.infer<typeof TopicReadinessSchema>;
export type ExamPrediction = z.infer<typeof ExamPredictionSchema>;
export type RevisionPriorityItem = z.infer<typeof RevisionPrioritySchema>;
export type PerformanceTrend = z.infer<typeof PerformanceTrendSchema>;
export type ErrorAnalysis = z.infer<typeof ErrorAnalysisSchema>;
export type ConfidenceAnalysis = z.infer<typeof ConfidenceAnalysisSchema>;
export type FocusScore = z.infer<typeof FocusScoreSchema>;
export type BurnoutRisk = z.infer<typeof BurnoutRiskSchema>;
export type NextBestAction = z.infer<typeof NextBestActionSchema>;
export type Recommendation = z.infer<typeof RecommendationSchema>;
export type Achievement = z.infer<typeof AchievementSchema>;
export type Chart = z.infer<typeof ChartSchema>;
export type ReportDownload = z.infer<typeof ReportDownloadSchema>;
export type AnalyticsMetadata = z.infer<typeof AnalyticsMetadataSchema>;
export type AnalyticsReadiness = z.infer<typeof AnalyticsReadinessSchema>;

export const ANALYTICS_SCHEMA_VERSION = "1.0" as const;
export const ANALYTICS_ENGINE_VERSION = "1.0.0" as const;

// -----------------------------------------------------------------------
// Structural utilities — deterministic, side-effect free.
// -----------------------------------------------------------------------

export function validateAnalyticsReadiness(input: unknown): AnalyticsReadiness {
  return AnalyticsReadinessSchema.parse(input);
}

export function safeParseAnalyticsReadiness(input: unknown) {
  return AnalyticsReadinessSchema.safeParse(input);
}

export function createEmptyAnalyticsReport(): AnalyticsReadiness {
  const now = new Date().toISOString();
  return {
    overall_readiness: {
      score_pct: 0,
      band: "critical",
      factors: {
        coverage_pct: 0,
        accuracy_pct: 0,
        consistency_pct: 0,
        revision_health_pct: 0,
        mock_performance_pct: 0,
        recent_trend_pct: 0,
        difficulty_handled_pct: 0,
        pyq_performance_pct: 0,
      },
      explanations: ["Not enough data yet."],
      data_sufficiency: "insufficient",
    },
    subject_scores: [],
    topic_status: [],
    exam_prediction: {
      probability_pct: 0,
      band: "low",
      disclaimer: "Based on current preparation data. Not a guarantee of results.",
      based_on: [],
    },
    revision_priority: [],
    performance_trends: {
      weekly_accuracy_pct: null,
      monthly_progress_pct: null,
      mock_trend: "unknown",
      speed_trend: "unknown",
      study_time_min_avg: null,
      consistency_pct: 0,
      retention_pct: null,
      improvement_curve: null,
    },
    error_analysis: {
      conceptual: 0, calculation: 0, memory: 0, careless: 0,
      time_pressure: 0, guessing: 0, language: 0,
      suggestions: [],
    },
    confidence_analysis: {
      overconfidence: false, low_confidence: false,
      decision_uncertainty: false, knowledge_gaps: false, notes: [],
    },
    focus_score: { score_pct: 0, suggestions: [] },
    burnout_risk: { band: "low", signals: [], recommendations: [] },
    next_best_action: {
      action: "daily_challenge",
      title: "Complete today's challenge",
      reason: "Start building signal for personalised analytics.",
    },
    recommendations: [],
    achievements: [],
    charts: [],
    download_report: { available: false, formats: [] },
    meta: {
      schema_version: ANALYTICS_SCHEMA_VERSION,
      generated_at: now,
      analytics_version: ANALYTICS_ENGINE_VERSION,
      confidence: 0,
      data_window: "empty",
    },
  };
}

/**
 * Merge two reports, preferring the newer one for scalars and unioning
 * arrays by a stable id/topic key. Used when composing partial snapshots
 * (e.g. offline cache + fresh fetch).
 */
export function mergeAnalyticsReports(
  base: AnalyticsReadiness,
  incoming: AnalyticsReadiness,
): AnalyticsReadiness {
  const byKey = <T>(arr: T[], key: (t: T) => string) => {
    const map = new Map<string, T>();
    for (const t of arr) map.set(key(t), t);
    return map;
  };
  const uniq = <T>(a: T[], b: T[], key: (t: T) => string) =>
    Array.from(byKey([...a, ...b], key).values());

  return {
    ...base,
    ...incoming,
    subject_scores: uniq(base.subject_scores, incoming.subject_scores, (s) => s.subject),
    topic_status: uniq(base.topic_status, incoming.topic_status, (t) => t.topic),
    revision_priority: uniq(base.revision_priority, incoming.revision_priority, (r) => r.topic),
    recommendations: uniq(base.recommendations, incoming.recommendations, (r) => r.id),
    achievements: uniq(base.achievements, incoming.achievements, (a) => a.id),
    charts: uniq(base.charts, incoming.charts, (c) => c.id),
    meta: { ...base.meta, ...incoming.meta },
  };
}

export function isTopicReady(topic: TopicReadiness): boolean {
  return topic.status === "ready";
}

export function isRevisionCritical(item: RevisionPriorityItem): boolean {
  return item.priority === "critical";
}

/** Coverage = (mastered + 0.5*progressing) / total, expressed as 0..100. */
export function calculateCoverage(topics: TopicReadiness[]): number {
  if (topics.length === 0) return 0;
  const mastered = topics.filter((t) => t.status === "ready").length;
  const progressing = topics.filter((t) => t.status === "needs_revision").length;
  return Math.round(((mastered + 0.5 * progressing) / topics.length) * 100);
}
