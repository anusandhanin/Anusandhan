// AI Consumer Integration Stubs — Exam Intelligence
// ---------------------------------------------------------------------------
// Standardized entry points for every AI capability that reasons about an
// exam. Each helper:
//   • loads the canonical context ONCE via loadExamContext (request-scoped
//     cache in the provider dedupes concurrent calls)
//   • declares the exact slices its consumer needs (books/resources/KG are
//     lazy-loaded only when listed in `include`)
//   • returns a typed, prompt-ready view of the context
//
// Consumers should import from here — never from `exam-context-provider`
// directly, and never touch `exam_intelligence` / exam-hierarchy tables.
//
// To flesh out a consumer: add prompt / selection logic where the file
// says `TODO(prompt)`. No new fetches, no new joins.

import {
  loadExamContext,
  pickRoadmap,
  type NormalizedExamContext,
  type KGEdge,
} from "./exam-context-provider.functions";

// Relation vocabulary used by mind-maps, revision, prerequisites, etc.
export const KG_RELATIONS = {
  PREREQUISITE: "PREREQUISITE",
  RELATED: "RELATED",
  BUILDS_ON: "BUILDS_ON",
  APPLICATION_OF: "APPLICATION_OF",
  COMMON_CONFUSION: "COMMON_CONFUSION",
  CURRENT_AFFAIRS: "CURRENT_AFFAIRS",
  BOOK_REFERENCE: "BOOK_REFERENCE",
} as const;
export type KGRelation = (typeof KG_RELATIONS)[keyof typeof KG_RELATIONS];

// --- Shared helpers ---------------------------------------------------------

/** Prerequisite chain for a given node from the knowledge graph. */
export function prerequisitesOf(kg: KGEdge[], nodeId: string): string[] {
  return kg
    .filter((e) => e.relation_type === KG_RELATIONS.PREREQUISITE && e.target_node_id === nodeId)
    .map((e) => e.source_node_id);
}

/** Direct neighbors in the KG, optionally filtered by relation type. */
export function neighborsOf(kg: KGEdge[], nodeId: string, rel?: KGRelation): KGEdge[] {
  return kg.filter(
    (e) => (e.source_node_id === nodeId || e.target_node_id === nodeId) && (!rel || e.relation_type === rel),
  );
}

// ============================================================================
// Phase 1 — Raman
// ============================================================================

export interface RamanContextView {
  ctx: NormalizedExamContext;
  mustDo: string[];
  quickWins: string[];
  highRisk: string[];
  studyOrder: string[];
  prerequisites: (topicId: string) => string[];
}

async function ramanBase(examId: string): Promise<RamanContextView> {
  const ctx = await loadExamContext(examId, ["knowledge_graph"], [KG_RELATIONS.PREREQUISITE]);
  const kg = ctx.knowledgeGraph ?? [];
  return {
    ctx,
    mustDo: ctx.analytics.mustDo,
    quickWins: ctx.analytics.lowEffortHighReturn,
    highRisk: ctx.analytics.highRiskTopics,
    studyOrder: ctx.recommendations.studyOrder,
    prerequisites: (id) => prerequisitesOf(kg, id),
  };
}

export const RamanTutorContext = {
  /** Load exam context for a tutoring session. */
  load: (examId: string) => ramanBase(examId),
  // TODO(prompt): compose tutor system prompt using ctx.syllabus,
  // ctx.topicMetadata, and prerequisites() before teaching a concept.
};

export const RamanMentorContext = {
  load: async (examId: string) => {
    const view = await ramanBase(examId);
    const withCA = await loadExamContext(examId, ["current_affairs"]);
    return { ...view, currentAffairs: withCA.currentAffairs ?? {} };
  },
  // TODO(prompt): mentor guidance blends analytics.highRiskTopics with
  // roadmaps and current affairs.
};

export const RamanPlannerContext = {
  load: async (examId: string, targetDays = 90) => {
    const view = await ramanBase(examId);
    const roadmap = pickRoadmap(view.ctx, targetDays);
    return { ...view, roadmap };
  },
  // TODO(prompt): personalize roadmap with student progress + weak topics.
};

// ============================================================================
// Phase 2 — Mock Studio
// ============================================================================

export const MockStudioContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId);
    return {
      ctx,
      pattern: ctx.pattern,
      topicMetadata: ctx.topicMetadata,
      pyq: ctx.pyq,
    };
  },
  // TODO(prompt): build blueprint from weightage/importance/difficulty/
  // pyq frequency/expected probability respecting official distribution.
};

// ============================================================================
// Phase 3 — Quiz Studio
// ============================================================================

export const QuizStudioContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId, ["knowledge_graph"], [KG_RELATIONS.PREREQUISITE]);
    return {
      ctx,
      kg: ctx.knowledgeGraph ?? [],
      studyOrder: ctx.recommendations.studyOrder,
      importance: (ctx.topicMetadata as any) ?? {},
    };
  },
  // TODO(prompt): pick questions honoring prerequisite ordering + weak topics.
};

// ============================================================================
// Phase 4 — Study Planner
// ============================================================================

export const StudyPlannerContext = {
  load: async (examId: string, targetDays: number) => {
    const ctx = await loadExamContext(examId);
    return { ctx, roadmap: pickRoadmap(ctx, targetDays) };
  },
  // TODO(prompt): extend roadmap with progress/hours/revision history.
};

// ============================================================================
// Phase 5 — Daily Challenge
// ============================================================================

export const DailyChallengeContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId, ["current_affairs"]);
    return {
      ctx,
      mustDo: ctx.analytics.mustDo,
      currentAffairs: ctx.currentAffairs ?? {},
    };
  },
  // TODO(prompt): combine must-do + revision queue + CA + PYQ trends.
};

// ============================================================================
// Phase 6 — Revision Engine
// ============================================================================

export const RevisionEngineContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(
      examId,
      ["knowledge_graph"],
      [KG_RELATIONS.PREREQUISITE, KG_RELATIONS.COMMON_CONFUSION, KG_RELATIONS.RELATED],
    );
    return { ctx, kg: ctx.knowledgeGraph ?? [] };
  },
  // TODO(prompt): group by KG neighborhoods; surface common confusions.
};

// ============================================================================
// Phase 7 — Flashcards
// ============================================================================

export const FlashcardsContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId, ["knowledge_graph"], [KG_RELATIONS.PREREQUISITE]);
    return {
      ctx,
      kg: ctx.knowledgeGraph ?? [],
      studyOrder: ctx.recommendations.studyOrder,
    };
  },
  // TODO(prompt): unlock cards along prerequisite chain, weighted by importance.
};

// ============================================================================
// Phase 8 — Mind Maps
// ============================================================================

export const MindMapContext = {
  load: async (examId: string, relations?: KGRelation[]) => {
    const ctx = await loadExamContext(
      examId,
      ["knowledge_graph"],
      relations ?? Object.values(KG_RELATIONS),
    );
    return { ctx, kg: ctx.knowledgeGraph ?? [] };
  },
  // TODO(prompt): render KG directly — do not rebuild relationships.
};

// ============================================================================
// Phase 9 — Document Reader
// ============================================================================

export const DocumentReaderContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId, ["knowledge_graph"]);
    return { ctx, kg: ctx.knowledgeGraph ?? [] };
  },
  // TODO(prompt): cross-reference extracted concepts → matched / missing /
  // related / suggested revision-quiz-mock-Raman follow-ups.
};

// ============================================================================
// Phase 10 — Analytics
// ============================================================================

export const AnalyticsContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId);
    return { ctx, analytics: ctx.analytics, topicMetadata: ctx.topicMetadata };
  },
  // TODO(prompt): join with Student Intelligence to compute coverage,
  // readiness, expected score, risk areas, revision backlog.
};

// ============================================================================
// Phase 11 — Recommendation Engine
// ============================================================================

export const RecommendationContext = {
  load: async (examId: string) => {
    const ctx = await loadExamContext(examId);
    return { ctx, recommendations: ctx.recommendations };
  },
  // TODO(prompt): all recommendations originate here + Student Intelligence.
};
