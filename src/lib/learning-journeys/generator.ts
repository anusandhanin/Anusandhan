/**
 * Journey Generator — turns a (state, persona, request) triple into a
 * fresh JourneyInstance. Uses the library first; falls back to a synth
 * built from LIE compositions when no template fits.
 */

import type {
  LearningContext,
  LearningLaunchSource,
} from "@/lib/learning-capabilities";
import { buildLearningState } from "@/lib/learning-intelligence/engine/state";
import { generateSession } from "@/lib/learning-intelligence/engine/sessions";
import { getPersonaSnapshot } from "@/lib/learning-persona";
import { journeyLibrary } from "./library";
import { getJourneyStats } from "./memory";
import type {
  JourneyDefinition,
  JourneyEnergy,
  JourneyGoal,
  JourneyInstance,
  JourneyStep,
} from "./types";

export interface GenerateJourneyRequest {
  userId: string;
  minutesAvailable?: number;
  goal?: JourneyGoal;
  energy?: JourneyEnergy;
  context?: LearningContext;
  source?: LearningLaunchSource;
}

function newId(prefix = "j"): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function scoreDefinition(
  def: JourneyDefinition,
  minutes: number,
  ctx: {
    examPressure: string;
    revisionLoad: number;
    momentum: number;
    confidence: number;
    fatigue: string;
  },
): number {
  const [lo, hi] = def.estimatedMinutes;
  const mid = (lo + hi) / 2;
  let s = 1 - Math.min(1, Math.abs(minutes - mid) / Math.max(mid, 1));
  s *= 0.6;
  s += (def.recommendationPriority ?? 0.4) * 0.4;

  const e = def.entry;
  if (e?.minMinutesAvailable && minutes < e.minMinutesAvailable) s -= 0.4;
  if (e?.maxMinutesAvailable && minutes > e.maxMinutesAvailable) s -= 0.2;
  if (e?.requiresExamPressure && e.requiresExamPressure !== "any") {
    const rank = { approaching: 1, imminent: 2, critical: 3 } as const;
    const need = rank[e.requiresExamPressure as keyof typeof rank] ?? 0;
    const have = rank[ctx.examPressure as keyof typeof rank] ?? 0;
    if (have < need) s -= 0.3;
  }
  if (e?.requiresRevisionLoad && ctx.revisionLoad < e.requiresRevisionLoad) s -= 0.25;
  if (e?.requiresLowConfidence && ctx.confidence > 0.5) s -= 0.2;
  if (e?.requiresMomentum && ctx.momentum < e.requiresMomentum) s -= 0.2;
  if (ctx.fatigue === "burnt" && def.energy === "high") s -= 0.3;

  return s;
}

function fitStepsToMinutes(steps: JourneyStep[], minutes: number): JourneyStep[] {
  const required = steps.filter((s) => !s.optional);
  const optional = steps.filter((s) => s.optional);
  let running = required.reduce((a, s) => a + s.estimatedMinutes, 0);
  const kept: JourneyStep[] = [...required];
  for (const s of optional) {
    if (running + s.estimatedMinutes <= minutes) { kept.push(s); running += s.estimatedMinutes; }
  }
  if (running > minutes) {
    const factor = minutes / running;
    return kept.map((s) => ({ ...s, estimatedMinutes: Math.max(3, Math.round(s.estimatedMinutes * factor)) }));
  }
  return kept;
}

function synthesize(
  userId: string,
  ctx: LearningContext,
  minutes: number,
  goal: JourneyGoal | undefined,
  source?: LearningLaunchSource,
): JourneyInstance | null {
  const state = buildLearningState(userId, ctx);
  const session = generateSession(state, {
    minutesAvailable: minutes,
    goal:
      goal === "quick-revision" ? "revise" :
      goal === "exam-sprint"    ? "sprint" :
      goal === "recovery"       ? "recovery" :
      goal === "concept-mastery"? "mastery" :
      goal === "confidence-builder" ? "warmup" :
      undefined,
  });
  if (!session) return null;

  const steps: JourneyStep[] = session.steps.map((cs, i) => ({
    id: `synth_${i}`,
    capability: cs.capability,
    intent: cs.intent,
    title: cs.reason ?? cs.capability,
    estimatedMinutes: cs.estimatedMinutes,
    optional: cs.optional,
    payload: { capability: cs.capability, intent: cs.intent },
  }));

  const total = steps.reduce((a, s) => a + s.estimatedMinutes, 0);
  return {
    id: newId("jsyn"),
    userId,
    definitionId: `synth.${session.compositionId}`,
    title: session.title,
    goal: goal ?? "custom",
    status: "generated",
    createdAt: new Date().toISOString(),
    totalEstimatedMinutes: total,
    minutesSpent: 0,
    currentStepIndex: 0,
    steps,
    progress: steps.map((s) => ({ stepId: s.id, status: "pending" })),
    context: ctx,
    rationale: session.rationale,
    reasons: [session.description],
    adaptationsApplied: [],
    source,
  };
}

function fromDefinition(
  def: JourneyDefinition,
  userId: string,
  minutes: number,
  ctx: LearningContext | undefined,
  reasons: string[],
  source?: LearningLaunchSource,
): JourneyInstance {
  const steps = fitStepsToMinutes(def.steps, minutes);
  const total = steps.reduce((a, s) => a + s.estimatedMinutes, 0);
  return {
    id: newId("jinst"),
    userId,
    definitionId: def.id,
    title: def.title,
    goal: def.goal,
    status: "generated",
    createdAt: new Date().toISOString(),
    totalEstimatedMinutes: total,
    minutesSpent: 0,
    currentStepIndex: 0,
    steps,
    progress: steps.map((s) => ({ stepId: s.id, status: "pending" })),
    context: ctx,
    rationale: def.description,
    reasons,
    adaptationsApplied: [],
    successMetrics: def.successMetrics,
    source,
  };
}

export function generateJourney(req: GenerateJourneyRequest): JourneyInstance | null {
  const persona = getPersonaSnapshot(req.userId);
  const state = buildLearningState(req.userId, req.context);
  const stats = getJourneyStats(req.userId);

  const minutes = req.minutesAvailable
    ?? stats.preferredMinutes
    ?? (persona.disabled ? 30 : persona.recommended.sessionMinutes)
    ?? 30;

  const candidates = journeyLibrary
    .list()
    .filter((d) => (req.goal ? d.goal === req.goal : true))
    .map((d) => ({
      def: d,
      score: scoreDefinition(d, minutes, {
        examPressure: state.examPressure,
        revisionLoad: state.revisionLoad,
        momentum: state.momentum,
        confidence: state.confidence,
        fatigue: state.fatigue,
      }),
    }))
    .sort((a, b) => b.score - a.score);

  const reasons: string[] = [];
  if (state.examPressure === "critical") reasons.push(`Exam in ${state.daysToExam} day(s).`);
  else if (state.examPressure === "imminent") reasons.push(`Exam approaching (${state.daysToExam}d).`);
  if (state.retention < 0.5) reasons.push("Retention dropping.");
  if (state.revisionLoad > 0.5) reasons.push(`${state.forgotten.length} concepts fading.`);
  if (state.confidence < 0.45) reasons.push("Confidence low — starting easy.");
  if (state.fatigue === "tired" || state.fatigue === "burnt") reasons.push("Kept short — you've been at it.");
  if (!persona.disabled) reasons.push(...persona.reasoning.slice(0, 2));

  if (candidates[0] && candidates[0].score > 0.15) {
    return fromDefinition(candidates[0].def, req.userId, minutes, req.context, reasons, req.source);
  }
  return synthesize(req.userId, req.context ?? {}, minutes, req.goal, req.source);
}
