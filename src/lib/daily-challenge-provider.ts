// Daily Challenge Provider — swappable abstraction & default implementation
// backed by the existing daily-challenge-agent.server.ts. Additive: existing
// runDailyChallengeAgent continues to work unchanged.

import {
  DailyChallenge,
  ChallengeResult,
  ChallengeRecommendation,
  ChallengeHistory,
  ChallengeFeedback,
  ChallengeReward,
  ChallengePerformance,
  ChallengeAttempt,
  DAILY_CHALLENGE_SCHEMA_VERSION,
} from "@/lib/schema/daily-challenge";
import {
  computeDifficulty,
  type DifficultyProfile,
  type DifficultySignals,
} from "@/lib/daily-challenge/difficulty-engine";
import { calculateReward } from "@/lib/daily-challenge/reward-engine";
import {
  pickTemplateForDay,
  getTemplate,
  type ChallengeTemplate,
} from "@/lib/daily-challenge/challenge-template-library";
import {
  memoryHistoryStore,
  type HistoryStore,
} from "@/lib/daily-challenge/history-store";
import { emit } from "@/lib/daily-challenge/events";

export interface GenerateInput {
  now?: string;
  student: {
    id: string;
    exam: string;
    weak_topics?: string[];
    strong_topics?: string[];
    streak_days?: number;
    time_available_min?: number;
    [k: string]: unknown;
  };
  mode?: "quick" | "standard" | "deep";
  templateId?: string;
  signals?: DifficultySignals;
  apiKey?: string;
}

export interface EvaluateInput {
  challenge: DailyChallenge;
  attempts: ChallengeAttempt[];
  student_id: string;
  streak_days?: number;
  apiKey?: string;
}

export interface DailyChallengeProvider {
  readonly version: string;
  generateChallenge(input: GenerateInput): Promise<DailyChallenge>;
  evaluateChallenge(input: EvaluateInput): Promise<ChallengeResult>;
  getTodayChallenge(studentId: string): Promise<DailyChallenge | null>;
  getChallengeHistory(studentId: string, limit?: number): Promise<ChallengeHistory[]>;
  getRecommendations(studentId: string): Promise<ChallengeRecommendation[]>;
  calculateRewards(
    perf: ChallengePerformance,
    difficulty: DailyChallenge["difficulty"],
    ctx?: { streak_days?: number; is_daily?: boolean; combo?: number },
  ): ChallengeReward;
  getDifficultyProfile(signals: DifficultySignals): DifficultyProfile;
}

// ---- Default provider -----------------------------------------------------

const todayCache = new Map<string, DailyChallenge>();

function computePerformance(
  challenge: DailyChallenge,
  attempts: ChallengeAttempt[],
): ChallengePerformance {
  const total = challenge.questions.length || 1;
  const correct = attempts.filter((a) => a.correct).length;
  const accuracy = (correct / total) * 100;
  const avg =
    attempts.reduce((s, a) => s + a.time_ms, 0) / Math.max(attempts.length, 1);
  return {
    score: accuracy,
    accuracy,
    avg_response_time_ms: avg,
    correct,
    total,
    perfect: correct === total,
  };
}

function buildFeedback(
  challenge: DailyChallenge,
  perf: ChallengePerformance,
  attempts: ChallengeAttempt[],
): ChallengeFeedback {
  const missedTopics = attempts
    .map((a, i) => (!a.correct ? challenge.questions[i]?.topic : null))
    .filter((t): t is string => Boolean(t));
  const strongTopics = attempts
    .map((a, i) => (a.correct ? challenge.questions[i]?.topic : null))
    .filter((t): t is string => Boolean(t));

  return {
    performance_summary:
      `Scored ${perf.correct}/${perf.total} (${perf.accuracy.toFixed(0)}%) ` +
      `in avg ${(perf.avg_response_time_ms / 1000).toFixed(1)}s per question.`,
    strengths: [...new Set(strongTopics)].slice(0, 5),
    weaknesses: [...new Set(missedTopics)].slice(0, 5),
    knowledge_gaps: [...new Set(missedTopics)],
    revision_topics: [...new Set(missedTopics)],
    recommended_resources: [],
    estimated_readiness_pct: Math.round(perf.accuracy),
    next_challenge_recommendation:
      perf.accuracy >= 85 ? "boss_fight" : "mixed_revision",
    motivational_message: perf.perfect
      ? "Perfect run — level up unlocked!"
      : perf.accuracy >= 70
        ? "Great streak-worthy effort. Keep climbing."
        : "Every attempt sharpens recall. Back tomorrow — you've got this.",
    confidence_delta: (perf.accuracy - 60) / 100,
  };
}

export class DefaultDailyChallengeProvider implements DailyChallengeProvider {
  readonly version = DAILY_CHALLENGE_SCHEMA_VERSION;
  constructor(private history: HistoryStore = memoryHistoryStore) {}

  getDifficultyProfile(signals: DifficultySignals) {
    return computeDifficulty(signals);
  }

  async generateChallenge(input: GenerateInput): Promise<DailyChallenge> {
    const now = input.now ?? new Date().toISOString();
    const dow = new Date(now).getUTCDay();
    const template: ChallengeTemplate =
      (input.templateId && getTemplate(input.templateId)) ||
      pickTemplateForDay(dow);

    const profile = computeDifficulty(input.signals ?? {});
    const fingerprints = await this.history.listQuestionFingerprints(
      input.student.id,
    );
    const past = await this.history.listByStudent(input.student.id, 30);

    // Reuse existing agent implementation to produce raw bundle.
    const { runDailyChallengeAgent } = await import(
      "@/lib/daily-challenge-agent.server"
    );
    const apiKey = input.apiKey ?? process.env.LOVABLE_API_KEY;
    if (!apiKey) throw new Error("LOVABLE_API_KEY not configured");

    const legacy = await runDailyChallengeAgent(
      {
        now,
        student: {
          id: input.student.id,
          exam: input.student.exam,
          weak_topics: input.student.weak_topics,
          strong_topics: input.student.strong_topics,
          streak_days: input.student.streak_days,
          time_available_min: input.student.time_available_min,
        } as never,
        history: {
          past_challenge_ids: past.map((h) => h.challenge_id),
          past_challenge_types: past.map((h) => h.challenge_type),
          past_question_fingerprints: fingerprints,
          recent_mistakes: [],
        },
        mode: input.mode ?? "standard",
      },
      apiKey,
    );

    const bundle = legacy.bundle;
    // Normalize into canonical DailyChallenge with template + profile info.
    const normalized: DailyChallenge = DailyChallenge.parse({
      ...bundle,
      schema_version: DAILY_CHALLENGE_SCHEMA_VERSION,
      difficulty: profile.bucket,
      templateId: template.id,
      challengeType: bundle.challengeType ?? template.challengeType,
      estimatedTime: bundle.estimatedTime ?? template.time_limit_min,
      questions: bundle.questions.map((q) => ({
        ...q,
        difficulty: profile.bucket,
        metadata: {
          source: "generated",
          confidence: 0.75,
          generator_version: DAILY_CHALLENGE_SCHEMA_VERSION,
          validation_status: "valid",
          citations: [],
        },
      })),
      metadata: {
        source: "generated",
        confidence: 0.75,
        generator_version: DAILY_CHALLENGE_SCHEMA_VERSION,
        validation_status: "valid",
        citations: [],
      },
      generated_at: bundle.generated_at ?? now,
    });

    todayCache.set(input.student.id, normalized);
    await emit({
      type: "ChallengeGenerated",
      challenge_id: normalized.challengeId,
      student_id: input.student.id,
      payload: { templateId: template.id, difficulty: profile.bucket },
    });
    return normalized;
  }

  calculateRewards(
    perf: ChallengePerformance,
    difficulty: DailyChallenge["difficulty"],
    ctx: { streak_days?: number; is_daily?: boolean; combo?: number } = {},
  ) {
    return calculateReward({
      difficulty,
      accuracy_pct: perf.accuracy,
      perfect: perf.perfect,
      avg_response_time_ms: perf.avg_response_time_ms,
      combo: ctx.combo,
      streak_days: ctx.streak_days,
      is_daily: ctx.is_daily ?? true,
    });
  }

  async evaluateChallenge(input: EvaluateInput): Promise<ChallengeResult> {
    const perf = computePerformance(input.challenge, input.attempts);
    const reward = this.calculateRewards(perf, input.challenge.difficulty, {
      streak_days: input.streak_days,
      is_daily: true,
    });
    const feedback = buildFeedback(input.challenge, perf, input.attempts);
    const completed_at = new Date().toISOString();

    await this.history.append({
      challenge_id: input.challenge.challengeId,
      student_id: input.student_id,
      exam_id: input.challenge.exam,
      date: completed_at.slice(0, 10),
      question_ids: input.challenge.questions.map((q) => q.id),
      topic_ids: [...new Set(input.challenge.questions.map((q) => q.topic))],
      difficulty: input.challenge.difficulty,
      challenge_type: input.challenge.challengeType,
      score: perf.score,
      accuracy: perf.accuracy,
      completion_status: "completed",
      response_time_ms: Math.round(perf.avg_response_time_ms),
      xp_awarded: reward.total_xp,
      coins_awarded: reward.coins,
      streak_delta: 1,
      completed_at,
    });

    await emit({
      type: "ChallengeCompleted",
      challenge_id: input.challenge.challengeId,
      student_id: input.student_id,
      payload: { perf, reward },
    });
    if (perf.perfect)
      await emit({
        type: "PerfectScore",
        challenge_id: input.challenge.challengeId,
        student_id: input.student_id,
        payload: { reward },
      });

    return {
      challengeId: input.challenge.challengeId,
      performance: perf,
      attempts: input.attempts,
      reward,
      feedback,
      completed_at,
    };
  }

  async getTodayChallenge(studentId: string) {
    return todayCache.get(studentId) ?? null;
  }

  async getChallengeHistory(studentId: string, limit = 50) {
    return this.history.listByStudent(studentId, limit);
  }

  async getRecommendations(studentId: string): Promise<ChallengeRecommendation[]> {
    const past = await this.history.listByStudent(studentId, 20);
    if (past.length === 0)
      return [{
        challengeType: "Rapid Fire",
        difficulty: "easy_plus",
        topics: [],
        reason: "warm-up recommended for new learners",
        priority: 0.8,
      }];
    const weak = past
      .filter((h) => h.accuracy < 60)
      .flatMap((h) => h.topic_ids);
    const topicCounts = new Map<string, number>();
    for (const t of weak) topicCounts.set(t, (topicCounts.get(t) ?? 0) + 1);
    const topWeak = [...topicCounts.entries()]
      .sort((a, b) => b[1] - a[1]).slice(0, 3).map(([t]) => t);
    return [
      {
        challengeType: "Mixed Revision",
        difficulty: "medium",
        topics: topWeak,
        reason: `Weak-topic reinforcement across ${topWeak.length} topics`,
        priority: 0.9,
      },
    ];
  }
}

// ---- Registry -------------------------------------------------------------

let activeProvider: DailyChallengeProvider = new DefaultDailyChallengeProvider();

export function setDailyChallengeProvider(p: DailyChallengeProvider) {
  activeProvider = p;
}
export function getDailyChallengeProvider(): DailyChallengeProvider {
  return activeProvider;
}
