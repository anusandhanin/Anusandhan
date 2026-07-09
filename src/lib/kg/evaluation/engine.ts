import type { EvaluationResult, KGEntity, KGRelation } from "../types";
import { KnowledgeGraph } from "../graph/knowledge-graph";

export interface EvaluationConfig {
  minConfidence?: number;
  minCitations?: number;
  requireDescriptionForTypes?: KGEntity["type"][];
}

const DEFAULTS: Required<EvaluationConfig> = {
  minConfidence: 0.6,
  minCitations: 1,
  requireDescriptionForTypes: ["Definition", "Theorem", "Formula", "Explanation"],
};

export class EvaluationEngine {
  constructor(private graph: KnowledgeGraph, private cfg: EvaluationConfig = {}) {}
  private c(): Required<EvaluationConfig> { return { ...DEFAULTS, ...this.cfg }; }

  evaluate(entity: KGEntity): EvaluationResult {
    const cfg = this.c();
    const issues: EvaluationResult["issues"] = [];
    if (entity.confidenceScore < cfg.minConfidence)
      issues.push({ kind: "low_confidence", severity: "warn", message: `confidence ${entity.confidenceScore} < ${cfg.minConfidence}` });
    if ((entity.citations?.length ?? 0) < cfg.minCitations)
      issues.push({ kind: "missing_citation", severity: "error", message: "no citation attached" });
    if (cfg.requireDescriptionForTypes.includes(entity.type) && !(entity.description ?? "").trim())
      issues.push({ kind: "incomplete_metadata", severity: "warn", message: `${entity.type} requires description` });
    if (entity.type === "Formula" && !/[=+\-*/\\^_]/.test(entity.title))
      issues.push({ kind: "incorrect_formula", severity: "warn", message: "formula lacks operators" });
    const score = Math.max(0, 1 - issues.reduce((s, i) => s + (i.severity === "error" ? 0.4 : 0.15), 0));
    return { entityId: entity.id, passed: !issues.some((i) => i.severity === "error"), score, issues };
  }

  evaluateRelation(rel: KGRelation): EvaluationResult {
    const issues: EvaluationResult["issues"] = [];
    if (!this.graph.get(rel.fromId) || !this.graph.get(rel.toId))
      issues.push({ kind: "broken_relationship", severity: "error", message: "dangling endpoint" });
    if (rel.confidence < this.c().minConfidence)
      issues.push({ kind: "low_confidence", severity: "warn", message: `rel confidence ${rel.confidence}` });
    return { entityId: rel.id, passed: !issues.some((i) => i.severity === "error"), score: rel.confidence, issues };
  }

  evaluateAll() {
    const entities = this.graph.allEntities().map((e) => this.evaluate(e));
    const relations = this.graph.allRelations().map((r) => this.evaluateRelation(r));
    return { entities, relations };
  }
}
