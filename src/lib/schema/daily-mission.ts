// Canonical schema for the Daily Mission Engine.
// Additive; existing modules unaffected. `.passthrough()` keeps
// forward compatibility for future fields.

import { z } from "zod";

export const DAILY_MISSION_SCHEMA_VERSION = "daily-mission/1.0.0";

export const MissionPriority = z.enum(["critical", "high", "medium", "low"]);
export type MissionPriority = z.infer<typeof MissionPriority>;

export const MissionDifficulty = z.enum([
  "easy", "easy_plus", "medium", "hard", "boss",
]);
export type MissionDifficulty = z.infer<typeof MissionDifficulty>;

export const MissionSource = z.enum([
  "daily_challenge", "classroom", "revision", "flashcards",
  "pyq_intelligence", "mock_architect", "exam_intelligence",
  "notification_watcher", "raman_mentor", "student_intelligence",
  "custom", "generated",
]);
export type MissionSource = z.infer<typeof MissionSource>;

export const MissionTaskType = z.enum([
  "daily_challenge", "revision", "flashcards", "read_notes",
  "classroom_lesson", "weak_topic_practice", "mini_mock", "pyq_practice",
  "current_affairs", "formula_revision", "vocabulary", "coding_practice",
  "essay_writing", "case_study", "mind_map_review", "mistake_review",
  "speed_revision", "concept_reinforcement", "ai_mentor_discussion",
  "resource_reading", "custom",
]);
export type MissionTaskType = z.infer<typeof MissionTaskType>;

export const MissionTimeBudget = z.enum([
  "10m", "20m", "30m", "45m", "60m", "90m", "120m", "180m", "unlimited",
]);
export type MissionTimeBudget = z.infer<typeof MissionTimeBudget>;

export const MissionMetadata = z.object({
  source: MissionSource.default("generated"),
  confidence: z.number().min(0).max(1).default(0.7),
  reason: z.string().optional(),
  generator_version: z.string().default(DAILY_MISSION_SCHEMA_VERSION),
  diagnostics: z.record(z.unknown()).optional(),
}).passthrough();
export type MissionMetadata = z.infer<typeof MissionMetadata>;

export const MissionStep = z.object({
  id: z.string(),
  label: z.string(),
  action: z.string().optional(),
  deepLink: z.string().optional(),
  completed: z.boolean().default(false),
}).passthrough();
export type MissionStep = z.infer<typeof MissionStep>;

export const MissionTask = z.object({
  id: z.string(),
  type: MissionTaskType,
  title: z.string(),
  description: z.string().optional(),
  source: MissionSource,
  source_ref: z.string().optional(), // e.g. challengeId, mockId, topicId
  priority: MissionPriority.default("medium"),
  difficulty: MissionDifficulty.default("medium"),
  estimated_minutes: z.number().int().positive(),
  reward_multiplier: z.number().positive().default(1),
  topics: z.array(z.string()).default([]),
  steps: z.array(MissionStep).default([]),
  deepLink: z.string().optional(),
  status: z.enum(["pending", "in_progress", "completed", "skipped"])
    .default("pending"),
  metadata: MissionMetadata.optional(),
}).passthrough();
export type MissionTask = z.infer<typeof MissionTask>;

export const MissionReward = z.object({
  xp: z.number().int().nonnegative().default(0),
  coins: z.number().int().nonnegative().default(0),
  badges: z.array(z.string()).default([]),
  combo_bonus: z.number().int().nonnegative().default(0),
  daily_bonus: z.number().int().nonnegative().default(0),
  mission_bonus: z.number().int().nonnegative().default(0),
  perfect_completion_bonus: z.number().int().nonnegative().default(0),
  early_completion_bonus: z.number().int().nonnegative().default(0),
  consistency_bonus: z.number().int().nonnegative().default(0),
  total_xp: z.number().int().nonnegative().default(0),
}).passthrough();
export type MissionReward = z.infer<typeof MissionReward>;

export const MissionProgress = z.object({
  completed_tasks: z.number().int().nonnegative().default(0),
  total_tasks: z.number().int().nonnegative(),
  completion_pct: z.number().min(0).max(100).default(0),
  time_spent_min: z.number().nonnegative().default(0),
  focus_score: z.number().min(0).max(1).default(0),
}).passthrough();
export type MissionProgress = z.infer<typeof MissionProgress>;

export const MissionAnalytics = z.object({
  completion_rate: z.number().min(0).max(100).default(0),
  avg_completion_time_min: z.number().nonnegative().default(0),
  task_completion: z.record(z.number()).default({}),
  preferred_study_time: z.string().optional(),
  most_skipped_tasks: z.array(z.string()).default([]),
  weakest_areas: z.array(z.string()).default([]),
  strongest_areas: z.array(z.string()).default([]),
  daily_consistency_pct: z.number().min(0).max(100).default(0),
  weekly_consistency_pct: z.number().min(0).max(100).default(0),
  knowledge_growth_pct: z.number().default(0),
  mission_effectiveness: z.number().min(0).max(1).default(0),
}).passthrough();
export type MissionAnalytics = z.infer<typeof MissionAnalytics>;

export const MissionRecommendation = z.object({
  task_type: MissionTaskType,
  reason: z.string(),
  priority: MissionPriority.default("medium"),
  estimated_minutes: z.number().int().positive(),
  topics: z.array(z.string()).default([]),
}).passthrough();
export type MissionRecommendation = z.infer<typeof MissionRecommendation>;

export const MissionGoal = z.object({
  label: z.string(),
  metric: z.string(),
  target: z.number(),
  current: z.number().default(0),
}).passthrough();
export type MissionGoal = z.infer<typeof MissionGoal>;

export const MissionStreak = z.object({
  current_days: z.number().int().nonnegative().default(0),
  best_days: z.number().int().nonnegative().default(0),
  last_completed_at: z.string().nullable().optional(),
}).passthrough();
export type MissionStreak = z.infer<typeof MissionStreak>;

export const MissionTimeline = z.object({
  planned_start: z.string(),
  planned_end: z.string(),
  segments: z.array(z.object({
    task_id: z.string(),
    start: z.string(),
    end: z.string(),
  })).default([]),
}).passthrough();
export type MissionTimeline = z.infer<typeof MissionTimeline>;

export const DailyMission = z.object({
  schema_version: z.string().default(DAILY_MISSION_SCHEMA_VERSION),
  mission_id: z.string(),
  student_id: z.string(),
  exam: z.string(),
  date: z.string(), // YYYY-MM-DD
  title: z.string(),
  template_id: z.string().optional(),
  time_budget: MissionTimeBudget.default("60m"),
  difficulty: MissionDifficulty.default("medium"),
  tasks: z.array(MissionTask),
  goals: z.array(MissionGoal).default([]),
  timeline: MissionTimeline.optional(),
  progress: MissionProgress,
  reward: MissionReward.optional(),
  metadata: MissionMetadata.optional(),
  generated_at: z.string(),
  expires_at: z.string().optional(),
}).passthrough();
export type DailyMission = z.infer<typeof DailyMission>;

export const MissionCompletion = z.object({
  mission_id: z.string(),
  student_id: z.string(),
  completed_at: z.string(),
  completion_pct: z.number().min(0).max(100),
  time_spent_min: z.number().nonnegative(),
  reward: MissionReward,
}).passthrough();
export type MissionCompletion = z.infer<typeof MissionCompletion>;

export const MissionFeedback = z.object({
  performance_summary: z.string(),
  mission_score: z.number().min(0).max(100),
  study_time_min: z.number().nonnegative(),
  focus_score: z.number().min(0).max(1),
  consistency_pct: z.number().min(0).max(100),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  revision_suggestions: z.array(z.string()).default([]),
  tomorrow_preview: z.string().optional(),
  motivational_message: z.string(),
}).passthrough();
export type MissionFeedback = z.infer<typeof MissionFeedback>;

export const MissionInsight = z.object({
  kind: z.string(),
  message: z.string(),
  data: z.record(z.unknown()).optional(),
}).passthrough();
export type MissionInsight = z.infer<typeof MissionInsight>;

export const MissionSummary = z.object({
  mission_id: z.string(),
  date: z.string(),
  completion_pct: z.number().min(0).max(100),
  reward_total_xp: z.number().int().nonnegative(),
  task_count: z.number().int().nonnegative(),
}).passthrough();
export type MissionSummary = z.infer<typeof MissionSummary>;

export const MissionHistory = z.object({
  mission_id: z.string(),
  student_id: z.string(),
  date: z.string(),
  tasks: z.array(z.object({
    id: z.string(), type: MissionTaskType,
    status: z.enum(["pending", "in_progress", "completed", "skipped"]),
    time_spent_min: z.number().nonnegative().default(0),
    accuracy_pct: z.number().min(0).max(100).optional(),
  })),
  completion_rate: z.number().min(0).max(100).default(0),
  time_spent_min: z.number().nonnegative().default(0),
  accuracy_pct: z.number().min(0).max(100).optional(),
  reward: MissionReward.optional(),
  streak: MissionStreak.optional(),
  skipped_tasks: z.array(z.string()).default([]),
  difficulty: MissionDifficulty,
  energy_estimate: z.number().min(0).max(1).optional(),
}).passthrough();
export type MissionHistory = z.infer<typeof MissionHistory>;

export const MissionSession = z.object({
  session_id: z.string(),
  mission: DailyMission,
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  status: z.enum(["active", "paused", "completed", "abandoned", "expired"]),
}).passthrough();
export type MissionSession = z.infer<typeof MissionSession>;

export const MissionEvent = z.object({
  type: z.string(),
  mission_id: z.string().optional(),
  student_id: z.string().optional(),
  at: z.string(),
  payload: z.record(z.unknown()).default({}),
}).passthrough();
export type MissionEvent = z.infer<typeof MissionEvent>;

// ---- Helper validators ----------------------------------------------------

export const validateDailyMission = (v: unknown) => DailyMission.parse(v);
export const validateMissionHistory = (v: unknown) => MissionHistory.parse(v);
export const safeParseDailyMission = (v: unknown) => DailyMission.safeParse(v);
