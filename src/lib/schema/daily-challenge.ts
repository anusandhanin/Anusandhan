// Canonical schema for Daily Challenge platform service.
// Additive — existing daily-challenge-agent.server.ts continues to work.
// All schemas use .passthrough() so future fields don't break consumers.

import { z } from "zod";

export const DAILY_CHALLENGE_SCHEMA_VERSION = "daily-challenge/1.0.0";

export const ChallengeDifficulty = z.enum([
  "easy", "easy_plus", "medium", "hard", "boss",
]);
export type ChallengeDifficulty = z.infer<typeof ChallengeDifficulty>;

export const ChallengeSource = z.enum([
  "generated", "pyq_inspired", "current_affairs",
  "official_notification", "rag", "hybrid",
]);
export type ChallengeSource = z.infer<typeof ChallengeSource>;

export const ChallengeMetadata = z.object({
  source: ChallengeSource.default("generated"),
  confidence: z.number().min(0).max(1).default(0.7),
  reason: z.string().optional(),
  citations: z.array(z.string()).default([]),
  generator_version: z.string().default(DAILY_CHALLENGE_SCHEMA_VERSION),
  validation_status: z.enum(["valid", "warn", "invalid"]).default("valid"),
}).passthrough();
export type ChallengeMetadata = z.infer<typeof ChallengeMetadata>;

export const ChallengeOption = z.object({
  id: z.string(),
  text: z.string(),
  is_correct: z.boolean().default(false),
  explanation: z.string().optional(),
}).passthrough();
export type ChallengeOption = z.infer<typeof ChallengeOption>;

export const ChallengeQuestion = z.object({
  id: z.string(),
  type: z.string(),
  subject: z.string(),
  topic: z.string(),
  difficulty: ChallengeDifficulty.default("medium"),
  question: z.string(),
  options: z.array(ChallengeOption).optional(),
  correctAnswer: z.string(),
  explanation: z.string(),
  memoryTip: z.string().optional(),
  estimatedTime: z.number().int().positive().default(60),
  metadata: ChallengeMetadata.optional(),
}).passthrough();
export type ChallengeQuestion = z.infer<typeof ChallengeQuestion>;

export const ChallengeReward = z.object({
  xp: z.number().int().nonnegative().default(0),
  coins: z.number().int().nonnegative().default(0),
  badges: z.array(z.string()).default([]),
  combo_bonus: z.number().int().nonnegative().default(0),
  perfect_bonus: z.number().int().nonnegative().default(0),
  speed_bonus: z.number().int().nonnegative().default(0),
  streak_bonus: z.number().int().nonnegative().default(0),
  daily_bonus: z.number().int().nonnegative().default(0),
  total_xp: z.number().int().nonnegative().default(0),
}).passthrough();
export type ChallengeReward = z.infer<typeof ChallengeReward>;

export const ChallengeAnalytics = z.object({
  focusArea: z.array(z.string()).default([]),
  predictedAccuracy: z.number().min(0).max(100).default(50),
  revisionPriority: z.array(z.string()).default([]),
  confidenceGain: z.number().default(0),
}).passthrough();
export type ChallengeAnalytics = z.infer<typeof ChallengeAnalytics>;

export const DailyChallenge = z.object({
  schema_version: z.string().default(DAILY_CHALLENGE_SCHEMA_VERSION),
  challengeId: z.string(),
  exam: z.string(),
  title: z.string(),
  difficulty: ChallengeDifficulty.default("medium"),
  challengeType: z.string(),
  templateId: z.string().optional(),
  estimatedTime: z.number().int().positive(),
  reward: ChallengeReward.optional(),
  xpReward: z.number().int().nonnegative().default(0),
  streakBonus: z.number().int().nonnegative().default(0),
  questions: z.array(ChallengeQuestion),
  analytics: ChallengeAnalytics,
  specialTag: z.string().nullable().optional(),
  metadata: ChallengeMetadata.optional(),
  generated_at: z.string(),
}).passthrough();
export type DailyChallenge = z.infer<typeof DailyChallenge>;

export const ChallengeAttempt = z.object({
  question_id: z.string(),
  selected: z.string().nullable(),
  correct: z.boolean(),
  time_ms: z.number().int().nonnegative(),
  confidence: z.number().min(0).max(1).optional(),
}).passthrough();
export type ChallengeAttempt = z.infer<typeof ChallengeAttempt>;

export const ChallengePerformance = z.object({
  score: z.number().min(0).max(100),
  accuracy: z.number().min(0).max(100),
  avg_response_time_ms: z.number().nonnegative(),
  correct: z.number().int().nonnegative(),
  total: z.number().int().positive(),
  perfect: z.boolean().default(false),
}).passthrough();
export type ChallengePerformance = z.infer<typeof ChallengePerformance>;

export const ChallengeFeedback = z.object({
  performance_summary: z.string(),
  strengths: z.array(z.string()).default([]),
  weaknesses: z.array(z.string()).default([]),
  knowledge_gaps: z.array(z.string()).default([]),
  revision_topics: z.array(z.string()).default([]),
  recommended_resources: z.array(z.object({
    title: z.string(), url: z.string().optional(), kind: z.string().optional(),
  })).default([]),
  estimated_readiness_pct: z.number().min(0).max(100).default(0),
  next_challenge_recommendation: z.string().optional(),
  motivational_message: z.string(),
  confidence_delta: z.number().default(0),
}).passthrough();
export type ChallengeFeedback = z.infer<typeof ChallengeFeedback>;

export const ChallengeResult = z.object({
  challengeId: z.string(),
  performance: ChallengePerformance,
  attempts: z.array(ChallengeAttempt),
  reward: ChallengeReward,
  feedback: ChallengeFeedback,
  completed_at: z.string(),
}).passthrough();
export type ChallengeResult = z.infer<typeof ChallengeResult>;

export const ChallengeHistory = z.object({
  challenge_id: z.string(),
  student_id: z.string(),
  exam_id: z.string(),
  date: z.string(),
  question_ids: z.array(z.string()).default([]),
  topic_ids: z.array(z.string()).default([]),
  difficulty: ChallengeDifficulty,
  challenge_type: z.string(),
  score: z.number().min(0).max(100).default(0),
  accuracy: z.number().min(0).max(100).default(0),
  completion_status: z.enum(["pending", "completed", "skipped", "expired"]),
  response_time_ms: z.number().int().nonnegative().default(0),
  xp_awarded: z.number().int().nonnegative().default(0),
  coins_awarded: z.number().int().nonnegative().default(0),
  streak_delta: z.number().int().default(0),
  completed_at: z.string().nullable().optional(),
}).passthrough();
export type ChallengeHistory = z.infer<typeof ChallengeHistory>;

export const ChallengeRecommendation = z.object({
  challengeType: z.string(),
  difficulty: ChallengeDifficulty,
  topics: z.array(z.string()).default([]),
  reason: z.string(),
  priority: z.number().min(0).max(1).default(0.5),
}).passthrough();
export type ChallengeRecommendation = z.infer<typeof ChallengeRecommendation>;

export const ChallengeSession = z.object({
  session_id: z.string(),
  student_id: z.string(),
  challenge: DailyChallenge,
  started_at: z.string(),
  ended_at: z.string().nullable().optional(),
  status: z.enum(["active", "completed", "abandoned", "expired"]),
}).passthrough();
export type ChallengeSession = z.infer<typeof ChallengeSession>;

// ---- Helper validators ----------------------------------------------------

export const validateDailyChallenge = (v: unknown) => DailyChallenge.parse(v);
export const validateChallengeResult = (v: unknown) => ChallengeResult.parse(v);
export const validateChallengeHistory = (v: unknown) =>
  ChallengeHistory.parse(v);
export const safeParseDailyChallenge = (v: unknown) =>
  DailyChallenge.safeParse(v);
