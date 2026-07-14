/**
 * Next Best Learning Action — the central decision API.
 *
 * Every surface (Home, Raman, Search, Classroom, Exam Hub, Planner,
 * Notifications, Daily Mission) calls this instead of running its own
 * heuristics. It fans out to the Learning Capability Registry for
 * candidates, ranks them with the priority scorer against the unified
 * LearningState, applies memory-driven freshness, and returns a
 * transparent, launchable payload.
 *
 * Additive: does not replace `recommendCapabilities`; layers on top.
 */

import {
  recommendCapabilities,
  type CapabilityRecommendation,
  type LearningContext,
  type CapabilityId,
  type LearningIntent,
  type LearningLaunchPayload,
} from "@/lib/learning-capabilities";
import { buildLearningState, type LearningState } from "./state";
import { scorePriority } from "./scoring";
import { freshnessFor, recordRecommendation } from "./memory";
import { budgetFor, type LearningHorizon } from "./horizons";
import { generateSession, type GeneratedSession } from "./sessions";
import { getPersonaSnapshot } from "@/lib/learning-persona";


export interface NextBestActionOptions {
  horizon?: LearningHorizon;
  only?: CapabilityId[];
  intent?: LearningIntent;
  minutesAvailable?: number;
  goal?: "revise" | "practice" | "sprint" | "mastery" | "recovery" | "warmup";
}

export interface NextBestAction {
  id: string;
  capability: CapabilityId;
  intent?: LearningIntent;
  title: string;
  reason: string;
  reasons: string[];
  priority: number;
  estimatedMinutes: number;
  expectedBenefit: string;
  confidence: number;
  horizon: LearningHorizon;
  payload: LearningLaunchPayload;
  composition?: GeneratedSession;
}

function benefitFor(state: LearningState, rec: CapabilityRecommendation): string {
  if (state.examPressure === "critical" || state.examPressure === "imminent")
    return "Directly lifts exam readiness";
  if (rec.intent === "revise" || rec.intent === "review")
    return "Slows retention decay on recent material";
  if (rec.intent === "practice" || rec.intent === "weak-topic")
    return "Closes a mastery gap";
  if (rec.intent === "mock" || rec.intent === "exam-readiness")
    return "Calibrates readiness under real conditions";
  return "Advances current learning goal";
}

function explanations(state: LearningState, rec: CapabilityRecommendation): string[] {
  const out: string[] = [];
  if (state.examPressure === "critical") out.push(`Exam in ${state.daysToExam} day(s).`);
  else if (state.examPressure === "imminent") out.push(`Exam approaching (${state.daysToExam}d).`);
  if (state.retention < 0.5) out.push("Retention dropped.");
  if (state.forgotten.length) out.push(`${state.forgotten.length} concept(s) fading.`);
  if (state.weaknesses.length) out.push(`${state.weaknesses.length} weak topic(s) open.`);
  if (state.fatigue === "burnt") out.push("You've been at it a while — keep it light.");
  if (rec.reason) out.push(rec.reason);
  return out;
}

function stableId(rec: CapabilityRecommendation, horizon: LearningHorizon): string {
  return `nba_${rec.capability}_${rec.intent ?? "any"}_${horizon}_${Math.floor(Date.now() / (60 * 1000))}`;
}

export async function nextBestLearningAction(
  user_id: string,
  ctx: LearningContext = {},
  opts: NextBestActionOptions = {},
): Promise<NextBestAction | null> {
  const list = await rankLearningQueue(user_id, ctx, opts);
  return list[0] ?? null;
}

export async function rankLearningQueue(
  user_id: string,
  ctx: LearningContext = {},
  opts: NextBestActionOptions = {},
): Promise<NextBestAction[]> {
  const horizon: LearningHorizon = opts.horizon ?? "today";
  const state = buildLearningState(user_id, ctx);
  const persona = getPersonaSnapshot(user_id);
  const budget = budgetFor(horizon, state.daysToExam);
  const personaMinutes = persona.disabled ? undefined : persona.recommended.sessionMinutes;
  const minutes = opts.minutesAvailable
    ?? personaMinutes
    ?? Math.round((budget.minMinutes + budget.maxMinutes) / 2);

  const contextForRecs: LearningContext = {
    ...ctx,
    intent: opts.intent ?? ctx.intent,
    timeAvailableMin: minutes,
    examCountdownDays: state.daysToExam ?? ctx.examCountdownDays,
  };

  const raw = await recommendCapabilities(contextForRecs, { only: opts.only });

  const personaBoost = (capability: string, intent?: string): number => {
    if (persona.disabled) return 0;
    const r = persona.recommended;
    let b = 0;
    if (capability === "notes" && r.surfaceReading) b += 0.08;
    if (capability === "flashcards" && (r.surfaceRevision || r.reinforcementBoost > 0.5)) b += 0.08;
    if (capability === "revision" && r.surfaceRevision) b += 0.1;
    if (capability === "mock-tests" && r.surfaceMock) b += 0.08;
    if (capability === "quizzes" && r.surfacePractice) b += 0.06;
    if (intent === "practice" && r.surfacePractice) b += 0.04;
    if (intent === "review" && r.surfaceRevision) b += 0.04;
    return b;
  };

  const ranked = raw
    .map((rec) => {
      const fresh = freshnessFor(user_id, rec.capability, rec.intent);
      const score = scorePriority(state, {
        importance: rec.priority,
        urgency: state.examPressure === "critical" ? 0.95 :
                 state.examPressure === "imminent" ? 0.75 :
                 state.examPressure === "approaching" ? 0.5 : 0.3,
        freshness: fresh,
      });
      const reasons = explanations(state, rec);
      if (!persona.disabled) reasons.push(...persona.reasoning);
      const composition = budget.preferComposition
        ? generateSession(state, { minutesAvailable: minutes, intent: rec.intent, goal: opts.goal })
        : null;

      const id = stableId(rec, horizon);
      const boost = personaBoost(rec.capability, rec.intent);
      const action: NextBestAction = {
        id,
        capability: rec.capability,
        intent: rec.intent,
        title: rec.title,
        reason: reasons[0] ?? rec.reason,
        reasons,
        priority: Math.min(1, score.score + boost),
        estimatedMinutes: composition?.totalMinutes ?? Math.min(minutes, budget.maxMinutes),
        expectedBenefit: benefitFor(state, rec),
        confidence: Math.min(1, 0.5 + score.components.freshness * 0.25 + score.components.streakBoost * 0.25),
        horizon,
        payload: {
          ...rec.payload,
          intent: rec.intent ?? rec.payload.intent,
          context: { ...(rec.payload.context ?? {}), ...contextForRecs },
          recommendationId: id,
        },
        composition: composition ?? undefined,
      };
      return action;
    })
    .sort((a, b) => b.priority - a.priority);


  // Record shown recommendations so freshness ages over time.
  for (const a of ranked.slice(0, 5)) {
    recordRecommendation(user_id, {
      id: a.id,
      capability: a.capability,
      intent: a.intent,
      reason: a.reason,
    });
  }

  if (budget.preferSingleAction) return ranked.slice(0, 1);
  return ranked;
}
