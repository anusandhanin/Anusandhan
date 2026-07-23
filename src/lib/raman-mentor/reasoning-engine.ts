// Raman Mentor — Reasoning Engine.
//
// Before Raman answers, this composes a compact "mental model" of the
// student: current surface, weak concepts, recent semantics, relevant
// misconceptions, mentor insights, and the adaptive teaching style.
// The output is prompt-ready but callers are free to use fragments.

import { listWeakConcepts, loadProfile } from "./knowledge-profile";
import { summarizeRecent } from "./semantic-memory";
import { relevantMisconceptions } from "./misconceptions";
import { insightsNarrative } from "./mentor-insights";
import { styleDirective } from "./teaching-style";
import { currentSurface, surfaceNarrative } from "./cross-feature";
import { rankRecommendations } from "./recommendations";
import type { UniversalContext } from "@/lib/raman-everywhere/context-bus";

export type ReasoningInputs = {
  question?: string;
  concept?: string;
  subject?: string;
  chapter?: string;
  context?: UniversalContext | null;
  timeAvailableMin?: number;
};

export type ReasoningContext = {
  surface: string;
  subject?: string;
  chapter?: string;
  concept?: string;
  weakConcepts: { title: string; mastery: number }[];
  recentLearning: string[];
  misconceptions: { belief: string; correction: string }[];
  insights: string;
  style: string;
  nextBest: { title: string; action: string; reasons: string[] }[];
  systemFragment: string; // ready to append to a system prompt
};

export function buildReasoningContext(input: ReasoningInputs = {}): ReasoningContext {
  const surface = currentSurface(input.context ?? null);
  const subject = input.subject ?? surface.subject;
  const chapter = input.chapter ?? surface.chapter;
  const concept = input.concept ?? surface.concept;
  const p = loadProfile();

  const weak = listWeakConcepts(5).map((c) => ({ title: c.title, mastery: c.mastery }));
  const recent = summarizeRecent(6);
  const mis = relevantMisconceptions(input.question ?? "", concept, subject)
    .map((m) => ({ belief: m.belief, correction: m.correction }));
  const insights = insightsNarrative(3);
  const style = styleDirective(concept);
  const recs = rankRecommendations({ timeAvailableMin: input.timeAvailableMin })
    .slice(0, 3)
    .map((r) => ({ title: r.title, action: r.action, reasons: r.reasons }));

  const bits: string[] = [];
  bits.push(`Student context: ${surfaceNarrative(surface)}.`);
  if (subject) bits.push(`Subject: ${subject}.`);
  if (chapter) bits.push(`Chapter: ${chapter}.`);
  if (concept) bits.push(`Concept: ${concept}.`);
  if (weak.length) bits.push(`Known weak areas: ${weak.map((w) => w.title).join(", ")}.`);
  if (recent.length) bits.push(`Recently in memory: ${recent.slice(0, 3).join("; ")}.`);
  if (mis.length) bits.push(`Prior misconception to reference: "${mis[0].belief}" → ${mis[0].correction}.`);
  if (insights) bits.push(`Longitudinal pattern:\n${insights}`);
  bits.push(style);
  if (p.totals.sessions > 5) bits.push(`You have been studying with this student for ${p.totals.sessions} sessions — speak like a mentor who knows their history, not a first-time chatbot.`);

  return {
    surface: surface.surface,
    subject, chapter, concept,
    weakConcepts: weak,
    recentLearning: recent,
    misconceptions: mis,
    insights,
    style,
    nextBest: recs,
    systemFragment: bits.join(" "),
  };
}
