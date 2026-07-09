/**
 * Revision Engine — orchestration surface.
 *
 * Wires the planner + AI content generator + event bus. Reuses (via
 * injection) Flashcards, Practice Engine, Review Engine, Knowledge
 * Graph, and the Daily Mission engine. Never duplicates their logic.
 */

import type { RevisionItem, RevisionMode, RevisionPlan, PlanCandidate } from "./revision-planner";
import { adjustForExamCountdown, buildPlan } from "./revision-planner";
import { publishRevisionEvent, REVISION_EVENTS } from "./revision-events";

export type RevisionArtifactKind =
  | "revision_note" | "one_page_summary" | "formula_sheet"
  | "cheat_sheet"   | "memory_trick"     | "mnemonic"
  | "concept_map"   | "rapid_quiz";

export type RevisionArtifact = {
  id: string;
  kind: RevisionArtifactKind;
  title: string;
  markdown: string;
  concept_ids: string[];
  linked: { item_id?: string; note_id?: string; flashcard_ids?: string[] };
  metadata: { generator: "ai" | "template"; correlation_id: string; created_at: string };
};

export type ArtifactRequest = {
  user_id: string;
  correlation_id: string;
  item: RevisionItem;
  kinds: RevisionArtifactKind[];
};

export type AIRevisionGenerator = (req: ArtifactRequest) => Promise<RevisionArtifact[]>;

export type CandidateProvider = (input: {
  user_id: string;
  mode: RevisionMode;
  days_to_exam?: number;
}) => Promise<PlanCandidate[]> | PlanCandidate[];

let aiGen: AIRevisionGenerator | null = null;
let candidateProvider: CandidateProvider | null = null;

export function configureRevisionAIGenerator(fn: AIRevisionGenerator | null): void {
  aiGen = fn;
}
export function configureRevisionCandidateProvider(fn: CandidateProvider | null): void {
  candidateProvider = fn;
}

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function templateArtifacts(req: ArtifactRequest): RevisionArtifact[] {
  return req.kinds.map((kind) => ({
    id: genId("art"),
    kind,
    title: `${kind.replace(/_/g, " ")}: ${req.item.title}`,
    markdown: `# ${req.item.title}\n\n_Fallback ${kind} placeholder._\n`,
    concept_ids: req.item.concept_ids,
    linked: {
      item_id: req.item.id,
      note_id: req.item.ref?.note_id,
      flashcard_ids: req.item.ref?.flashcard_id ? [req.item.ref.flashcard_id] : undefined,
    },
    metadata: { generator: "template", correlation_id: req.correlation_id, created_at: new Date().toISOString() },
  }));
}

export async function generateArtifacts(req: ArtifactRequest): Promise<RevisionArtifact[]> {
  if (aiGen) {
    try { return await aiGen(req); } catch { /* fall through */ }
  }
  return templateArtifacts(req);
}

export async function generatePlan(input: {
  user_id: string;
  mode: RevisionMode;
  days_to_exam?: number;
  target_duration_seconds?: number;
  candidates?: PlanCandidate[];
  correlation_id?: string;
}): Promise<RevisionPlan> {
  const correlation_id = input.correlation_id ?? genId("cor");
  const adj = typeof input.days_to_exam === "number"
    ? adjustForExamCountdown(input.mode, input.days_to_exam)
    : { mode: input.mode, target_duration_seconds: input.target_duration_seconds, kind_filter: undefined };

  const candidates = input.candidates
    ?? (candidateProvider
      ? await candidateProvider({ user_id: input.user_id, mode: adj.mode, days_to_exam: input.days_to_exam })
      : []);

  const plan = buildPlan({
    user_id: input.user_id,
    mode: adj.mode,
    candidates,
    correlation_id,
    target_duration_seconds: adj.target_duration_seconds ?? input.target_duration_seconds,
    kind_filter: adj.kind_filter,
  });

  publishRevisionEvent({
    user_id: input.user_id,
    name: REVISION_EVENTS.PlanGenerated,
    correlation_id,
    payload: {
      plan_id: plan.id, mode: plan.mode, items: plan.metrics.item_count,
      total_seconds: plan.metrics.total_seconds, sources: plan.metrics.sources,
    },
  });
  return plan;
}
