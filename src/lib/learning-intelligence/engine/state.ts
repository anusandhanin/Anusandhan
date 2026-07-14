/**
 * Unified Learning State — the single snapshot the Intelligence Engine
 * reasons over. Derived, never persisted here; combines the existing
 * LearningSignals + LearningProfile (which themselves aggregate upstream
 * mastery / practice / revision engines).
 *
 * Additive: no signal is recomputed. This is a *view*, not a source.
 */

import type { LearningSignals } from "../learning-signals";
import type { LearningProfile } from "../learning-profile";
import { getSignals, getProfile } from "../learning-state";
import type { LearningContext } from "@/lib/learning-capabilities";

export type StudyFatigue = "fresh" | "warm" | "tired" | "burnt";
export type ExamPressure = "none" | "distant" | "approaching" | "imminent" | "critical";

export interface LearningState {
  user_id: string;
  captured_at: string;

  focus?: { subject?: string; chapter?: string; concept?: string };
  goal?: string;

  confidence: number;
  readiness: number;
  retention: number;
  consistency: number;
  velocity: number;

  weaknesses: string[];
  forgotten: string[];
  mastered: string[];

  momentum: number;        // 0..1
  fatigue: StudyFatigue;
  revisionLoad: number;    // 0..1 — how much revision is queued
  plannerLoad: number;     // 0..1 — how packed the planner is
  examPressure: ExamPressure;
  daysToExam?: number;

  signals: LearningSignals;
  profile: LearningProfile;
}

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }

function fatigueFrom(sessionMin: number): StudyFatigue {
  if (sessionMin <= 0) return "fresh";
  if (sessionMin < 30) return "fresh";
  if (sessionMin < 60) return "warm";
  if (sessionMin < 100) return "tired";
  return "burnt";
}

function pressureFrom(days?: number): ExamPressure {
  if (typeof days !== "number") return "none";
  if (days <= 2) return "critical";
  if (days <= 7) return "imminent";
  if (days <= 21) return "approaching";
  return "distant";
}

export function buildLearningState(
  user_id: string,
  ctx?: LearningContext,
): LearningState {
  const signals = getSignals(user_id);
  const profile = getProfile(user_id);

  const momentum = clamp01(
    0.5 * profile.consistency + 0.3 * profile.retention + 0.2 * profile.confidence,
  );
  const revisionLoad = clamp01(
    profile.forgotten_concepts.length / 10 +
    (1 - signals.revision.retention_index) * 0.4,
  );
  const plannerLoad = clamp01(signals.habits.session_length_min / 120);
  const days = signals.exam.days_to_exam ?? ctx?.examCountdownDays;

  return {
    user_id,
    captured_at: new Date().toISOString(),
    focus: {
      subject: ctx?.subject ?? signals.exam.subject,
      chapter: ctx?.chapter,
      concept: ctx?.concept,
    },
    goal: ctx?.student?.goals?.[0],
    confidence: profile.confidence,
    readiness: profile.exam_readiness,
    retention: profile.retention,
    consistency: profile.consistency,
    velocity: profile.learning_velocity,
    weaknesses: profile.weak_concepts.slice(),
    forgotten: profile.forgotten_concepts.slice(),
    mastered: profile.mastered_concepts.slice(),
    momentum,
    fatigue: fatigueFrom(signals.habits.session_length_min),
    revisionLoad,
    plannerLoad,
    examPressure: pressureFrom(days),
    daysToExam: days,
    signals,
    profile,
  };
}
