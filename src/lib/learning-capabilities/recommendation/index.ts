/**
 * Recommendation Engine (V4) — contract layer.
 *
 * Every capability contributes signals (prerequisites, difficulty,
 * artifacts produced/required, estimated time, exam relevance, revision
 * value). The engine ranks candidates and returns capability-typed
 * recommendations — never route strings.
 */

import type { ArtifactKind } from "../model";
import { listCapabilities } from "../registry/index";

export interface CapabilitySignals {
  capabilityId: string;
  prerequisites: string[]; // capability ids that should be done first
  difficulty: 1 | 2 | 3 | 4 | 5;
  produces: ArtifactKind[];
  requires: ArtifactKind[];
  estimatedMinutes: number;
  examRelevance: number; // 0..1
  revisionValue: number; // 0..1
}

export interface RecommendationContext {
  userId: string;
  masteredCapabilities?: string[];
  availableMinutes?: number;
  emphasise?: "learn" | "revise" | "practice" | "mock" | "explore";
}

export interface Recommendation {
  capabilityId: string;
  score: number;
  reason: string;
}

const SIGNALS = new Map<string, CapabilitySignals>();

export function registerSignals(s: CapabilitySignals): void {
  SIGNALS.set(s.capabilityId, s);
}

export function getSignals(id: string): CapabilitySignals | undefined {
  return SIGNALS.get(id);
}

export function recommend(
  ctx: RecommendationContext,
  limit = 5,
): Recommendation[] {
  const mastered = new Set(ctx.masteredCapabilities ?? []);
  const candidates: Recommendation[] = [];

  for (const cap of listCapabilities()) {
    if (!cap.supportsRecommendations) continue;
    const s = SIGNALS.get(cap.id);
    if (!s) continue;
    if (s.prerequisites.some((p) => !mastered.has(p))) continue;
    if (ctx.availableMinutes && s.estimatedMinutes > ctx.availableMinutes) continue;

    let score = s.examRelevance * 0.5 + s.revisionValue * 0.3;
    if (ctx.emphasise === "revise") score += s.revisionValue * 0.4;
    if (ctx.emphasise === "mock" && s.produces.includes("mock-attempt")) score += 0.3;
    if (ctx.emphasise === "practice" && s.produces.includes("quiz-attempt")) score += 0.25;
    score -= (s.difficulty - 3) * 0.02;

    candidates.push({
      capabilityId: cap.id,
      score,
      reason: describe(cap.id, s, ctx),
    });
  }

  return candidates.sort((a, b) => b.score - a.score).slice(0, limit);
}

function describe(
  id: string,
  s: CapabilitySignals,
  ctx: RecommendationContext,
): string {
  if (ctx.emphasise === "revise" && s.revisionValue > 0.6) {
    return `High revision value for ${id}`;
  }
  if (s.examRelevance > 0.7) return `Strong exam relevance`;
  return `${s.estimatedMinutes} min · difficulty ${s.difficulty}/5`;
}

export function __resetSignals(): void {
  SIGNALS.clear();
}
