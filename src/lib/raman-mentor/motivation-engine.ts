/**
 * Raman Mentor — Motivation Engine.
 * Deterministic tone selector + milestone celebrations.
 */
import { publishMentorEvent } from "./mentor-events";
import type { MotivationTone } from "./mentor-profile";

export type MilestoneKind =
  | "first-chapter" | "first-mock" | "flashcards-100"
  | "streak-7" | "streak-30" | "streak-90"
  | "syllabus-complete" | "readiness-70" | "readiness-90";

export interface Milestone {
  kind: MilestoneKind;
  label: string;
  message: string;
}

export interface MotivationMessage {
  tone: MotivationTone;
  message: string;
  encouragement: string;
  celebrate?: Milestone;
}

const TEMPLATES: Record<MotivationTone, string[]> = {
  gentle: [
    "Small steps today count more than perfect days later.",
    "One page, one card, one question — that's a win.",
  ],
  balanced: [
    "Ship one weak topic today. Momentum beats intensity.",
    "Consistent reps compound faster than heroic bursts.",
  ],
  intense: [
    "Every minute compounds. Own the next block.",
    "Discomfort is where mastery lives — push one level.",
  ],
};

function pick<T>(arr: T[], seed: number): T {
  return arr[Math.abs(seed) % arr.length];
}

const MILESTONE_MAP: Record<MilestoneKind, Milestone> = {
  "first-chapter":     { kind: "first-chapter",   label: "First chapter",      message: "The hardest chapter is the first one — done." },
  "first-mock":        { kind: "first-mock",      label: "First mock",         message: "Baseline captured. Now we improve on evidence." },
  "flashcards-100":    { kind: "flashcards-100",  label: "100 flashcards",     message: "100 cards reviewed — retention curve engaged." },
  "streak-7":          { kind: "streak-7",        label: "7-day streak",       message: "A week of consistency. Habit forming." },
  "streak-30":         { kind: "streak-30",       label: "30-day streak",      message: "30 days. Consistency is now identity." },
  "streak-90":         { kind: "streak-90",       label: "90-day streak",      message: "90 days. You've built compounding advantage." },
  "syllabus-complete": { kind: "syllabus-complete", label: "Syllabus complete", message: "Full coverage — from here it's sharpening." },
  "readiness-70":      { kind: "readiness-70",    label: "Readiness 70%",      message: "You've crossed the readiness threshold." },
  "readiness-90":      { kind: "readiness-90",    label: "Readiness 90%",      message: "Top-tier readiness. Protect and refine." },
};

export interface MotivationInput {
  user_id: string;
  tone: MotivationTone;
  streak_days: number;
  readiness: number;
  chapters_completed?: number;
  mocks_attempted?: number;
  flashcards_reviewed?: number;
  syllabus_completed?: boolean;
}

export function detectMilestones(input: MotivationInput): Milestone[] {
  const out: Milestone[] = [];
  if ((input.chapters_completed ?? 0) === 1)     out.push(MILESTONE_MAP["first-chapter"]);
  if ((input.mocks_attempted ?? 0) === 1)        out.push(MILESTONE_MAP["first-mock"]);
  if ((input.flashcards_reviewed ?? 0) >= 100)   out.push(MILESTONE_MAP["flashcards-100"]);
  if (input.streak_days === 7)                   out.push(MILESTONE_MAP["streak-7"]);
  if (input.streak_days === 30)                  out.push(MILESTONE_MAP["streak-30"]);
  if (input.streak_days === 90)                  out.push(MILESTONE_MAP["streak-90"]);
  if (input.syllabus_completed)                  out.push(MILESTONE_MAP["syllabus-complete"]);
  if (input.readiness >= 0.9)                    out.push(MILESTONE_MAP["readiness-90"]);
  else if (input.readiness >= 0.7)               out.push(MILESTONE_MAP["readiness-70"]);
  return out;
}

export function buildMotivation(input: MotivationInput): MotivationMessage {
  const seed = input.streak_days + Math.floor(input.readiness * 100);
  const message = pick(TEMPLATES[input.tone], seed);
  const milestones = detectMilestones(input);
  const celebrate = milestones[milestones.length - 1];

  const encouragement =
    input.readiness < 0.4 ? "Recovery mode: rebuild fundamentals this week." :
    input.readiness < 0.7 ? "Growth mode: push one weak topic per day." :
                            "Peak mode: protect consistency and sleep.";

  const result: MotivationMessage = { tone: input.tone, message, encouragement, celebrate };

  publishMentorEvent({
    user_id: input.user_id,
    name: "mentor.motivation.sent",
    payload: { tone: input.tone, milestone: celebrate?.kind ?? null },
  });

  return result;
}
