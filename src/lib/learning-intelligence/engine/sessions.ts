/**
 * Adaptive Study Session Generator.
 *
 * Given time available + goal + exam + energy + difficulty preference,
 * pick a composition and trim/expand it to fit. Never launches anything
 * — pure data — so any surface (Planner, Home, Raman) can render it.
 */

import type { LearningIntent } from "@/lib/learning-capabilities";
import type { LearningState } from "./state";
import {
  compositions,
  type Composition,
  type CompositionStep,
} from "./compositions";

export interface SessionRequest {
  minutesAvailable: number;
  goal?: "revise" | "practice" | "sprint" | "mastery" | "recovery" | "warmup";
  energy?: "low" | "medium" | "high";
  difficulty?: "easy" | "medium" | "hard";
  intent?: LearningIntent;
}

export interface GeneratedSession {
  compositionId: string;
  title: string;
  description: string;
  totalMinutes: number;
  steps: CompositionStep[];
  rationale: string;
}

function pickTag(state: LearningState, req: SessionRequest): Composition["tags"][number] {
  if (req.goal === "recovery") return "recovery";
  if (req.goal === "sprint") return "sprint";
  if (req.goal === "mastery") return "mastery";
  if (req.goal === "warmup") return "warmup";
  if (req.goal === "revise") return "revision";
  if (state.examPressure === "imminent" || state.examPressure === "critical") return "sprint";
  if (state.revisionLoad > 0.6) return "recovery";
  if (state.momentum > 0.7) return "mastery";
  return "revision";
}

function trimToBudget(steps: CompositionStep[], minutes: number): CompositionStep[] {
  const required = steps.filter((s) => !s.optional);
  const optional = steps.filter((s) => s.optional);
  let running = required.reduce((a, s) => a + s.estimatedMinutes, 0);
  const kept = [...required];
  for (const s of optional) {
    if (running + s.estimatedMinutes <= minutes) {
      kept.push(s); running += s.estimatedMinutes;
    }
  }
  if (running > minutes) {
    const factor = minutes / running;
    return kept.map((s) => ({ ...s, estimatedMinutes: Math.max(3, Math.round(s.estimatedMinutes * factor)) }));
  }
  return kept;
}

export function generateSession(
  state: LearningState, req: SessionRequest,
): GeneratedSession | null {
  const tag = pickTag(state, req);
  const composition = compositions.bestFor(tag, req.minutesAvailable);
  if (!composition) return null;

  const steps = trimToBudget(composition.steps, req.minutesAvailable);
  const total = steps.reduce((a, s) => a + s.estimatedMinutes, 0);

  const rationaleParts = [
    `Optimized for ${tag}`,
    state.examPressure !== "none" ? `exam pressure: ${state.examPressure}` : "",
    req.energy ? `energy: ${req.energy}` : "",
    `momentum: ${(state.momentum * 100).toFixed(0)}%`,
  ].filter(Boolean);

  return {
    compositionId: composition.id,
    title: composition.title,
    description: composition.description,
    totalMinutes: total,
    steps,
    rationale: rationaleParts.join(" • "),
  };
}
