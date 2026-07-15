/**
 * Goal → policy mapping. Pure.
 */
import type { SessionGoal, Difficulty } from "./types";

export interface GoalPolicy {
  label: string;
  tagline: string;
  startDifficulty: Difficulty;
  allowHints: boolean;
  spacingSec: number;
  reviewFrequency: "low" | "medium" | "high";
  encouragement: string;
}

const POLICIES: Record<SessionGoal, GoalPolicy> = {
  learn:         { label: "Learn this chapter",   tagline: "Understand it end-to-end.",       startDifficulty: "easy",   allowHints: true,  spacingSec: 6, reviewFrequency: "high",   encouragement: "Take your time — depth beats speed today." },
  memorize:      { label: "Memorize everything",  tagline: "Lock it into long-term memory.",  startDifficulty: "easy",   allowHints: true,  spacingSec: 4, reviewFrequency: "high",   encouragement: "Small reps, big recall." },
  "quick-revise":{ label: "Quick revision",       tagline: "10-minute refresh.",              startDifficulty: "medium", allowHints: false, spacingSec: 3, reviewFrequency: "low",    encouragement: "Fast pass — trust what you know." },
  practice:      { label: "Practice questions",   tagline: "Build fluency.",                  startDifficulty: "medium", allowHints: true,  spacingSec: 4, reviewFrequency: "medium", encouragement: "Reps make it automatic." },
  "exam-prep":   { label: "Prepare for exam",     tagline: "Exam-level rigour.",              startDifficulty: "hard",   allowHints: false, spacingSec: 3, reviewFrequency: "medium", encouragement: "Bring your A-game." },
  "fix-weak":    { label: "Fix weak areas",       tagline: "Target the gaps.",                startDifficulty: "easy",   allowHints: true,  spacingSec: 5, reviewFrequency: "high",   encouragement: "The gap is exactly where growth happens." },
  "last-minute": { label: "Last-minute revision", tagline: "Highest-yield only.",             startDifficulty: "medium", allowHints: false, spacingSec: 2, reviewFrequency: "low",    encouragement: "Recall the essentials — you've done the work." },
  confidence:    { label: "Build confidence",     tagline: "Stack small wins.",               startDifficulty: "easy",   allowHints: true,  spacingSec: 5, reviewFrequency: "medium", encouragement: "Every correct answer is a brick." },
};

export function policyFor(goal: SessionGoal): GoalPolicy {
  return POLICIES[goal];
}

export const ALL_GOALS: SessionGoal[] = [
  "learn", "memorize", "quick-revise", "practice",
  "exam-prep", "fix-weak", "last-minute", "confidence",
];
