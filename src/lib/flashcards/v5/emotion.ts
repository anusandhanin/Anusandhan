/**
 * Flashcards V5 — emotional design.
 *
 * The interface reacts emotionally to progress. Messages are short,
 * genuine, and never exclamatory. One message per session milestone,
 * never stacked. Consumers should render at most one per interaction.
 */

export type EmotionMilestone =
  | "first_mastered_concept"
  | "recovered_forgotten"
  | "seven_day_streak"
  | "perfect_session"
  | "long_session";

export interface EmotionMessage {
  milestone: EmotionMilestone;
  message: string;
}

export interface EmotionInput {
  isFirstConceptMastered: boolean;
  recoveredForgottenCount: number;
  streakDays: number;
  perfectSession: boolean;
  ratedInSession: number;
}

export function deriveEmotion(input: EmotionInput): EmotionMessage | null {
  if (input.isFirstConceptMastered) {
    return {
      milestone: "first_mastered_concept",
      message: "Nice. You've truly learned this.",
    };
  }
  if (input.recoveredForgottenCount >= 1) {
    return { milestone: "recovered_forgotten", message: "Good recovery." };
  }
  if (input.streakDays === 7) {
    return {
      milestone: "seven_day_streak",
      message: "Consistency beats intensity.",
    };
  }
  if (input.perfectSession && input.ratedInSession >= 8) {
    return { milestone: "perfect_session", message: "Effortless run." };
  }
  if (input.ratedInSession >= 30) {
    return {
      milestone: "long_session",
      message: "That was a real sitting. Rest — memory sets while you're away.",
    };
  }
  return null;
}
