// Public contract for the Daily Challenge Engine.
// Consumers (Dashboard, Classroom, Mission Engine, Raman, Notifications,
// Achievements, Analytics, mobile widgets) import ONLY from this module.
// Everything else is implementation detail and may change.

import { getDailyChallengeProvider } from "@/lib/daily-challenge-provider";
import type {
  DailyChallenge,
  ChallengeResult,
  ChallengeAttempt,
  ChallengeHistory,
  ChallengeRecommendation,
} from "@/lib/schema/daily-challenge";
import { summarizeHistory } from "@/lib/daily-challenge/analytics";
import type { DifficultySignals } from "@/lib/daily-challenge/difficulty-engine";

export type {
  DailyChallenge,
  ChallengeResult,
  ChallengeAttempt,
  ChallengeHistory,
  ChallengeRecommendation,
};

export interface GenerateChallengeArgs {
  now?: string;
  student: {
    id: string;
    exam: string;
    weak_topics?: string[];
    strong_topics?: string[];
    streak_days?: number;
    time_available_min?: number;
  };
  mode?: "quick" | "standard" | "deep";
  templateId?: string;
  signals?: DifficultySignals;
}

export async function generateChallenge(args: GenerateChallengeArgs) {
  return getDailyChallengeProvider().generateChallenge(args);
}

export interface SubmitChallengeArgs {
  challenge: DailyChallenge;
  attempts: ChallengeAttempt[];
  student_id: string;
  streak_days?: number;
}

export async function submitChallenge(args: SubmitChallengeArgs) {
  return getDailyChallengeProvider().evaluateChallenge(args);
}

// Alias to satisfy the contract name in the spec.
export const evaluate = submitChallenge;

export async function getToday(studentId: string) {
  return getDailyChallengeProvider().getTodayChallenge(studentId);
}

export async function getHistory(studentId: string, limit?: number) {
  return getDailyChallengeProvider().getChallengeHistory(studentId, limit);
}

export async function getAnalytics(studentId: string) {
  const history = await getDailyChallengeProvider().getChallengeHistory(
    studentId,
    100,
  );
  return summarizeHistory(history);
}

export async function getRecommendations(studentId: string) {
  return getDailyChallengeProvider().getRecommendations(studentId);
}
