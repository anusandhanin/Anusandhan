import type { KGEntity, EntityType } from "../types";
import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { RulePack, ValidationIssue, ValidationRule } from "./types";
import { stableId } from "../util";

const issue = (
  ruleId: string,
  entity: KGEntity | undefined,
  severity: ValidationIssue["severity"],
  category: ValidationIssue["category"],
  message: string,
  suggestion?: string,
): ValidationIssue => ({
  id: stableId("issue", ruleId, entity?.id ?? "", message),
  entityId: entity?.id,
  category,
  ruleId,
  severity,
  message,
  suggestion,
});

/** Structural + schema rules (pure per-entity). */
export const coreRules: ValidationRule[] = [
  {
    id: "structural.required-fields",
    category: "structural",
    severity: "error",
    description: "Entity must have id, type, title, slug, timestamps.",
    validate: (e) => {
      const out: ValidationIssue[] = [];
      if (!e.id) out.push(issue("structural.required-fields", e, "error", "structural", "missing id"));
      if (!e.title || e.title.trim().length === 0)
        out.push(issue("structural.required-fields", e, "error", "structural", "missing title"));
      if (!e.slug) out.push(issue("structural.required-fields", e, "error", "structural", "missing slug"));
      if (!e.createdAt || !e.updatedAt)
        out.push(issue("structural.required-fields", e, "error", "structural", "missing timestamps"));
      return out;
    },
  },
  {
    id: "structural.confidence-range",
    category: "structural",
    severity: "warn",
    description: "Confidence and quality scores must be within [0, 1].",
    validate: (e) => {
      const out: ValidationIssue[] = [];
      if (e.confidenceScore < 0 || e.confidenceScore > 1)
        out.push(issue("structural.confidence-range", e, "warn", "structural", `confidenceScore out of range: ${e.confidenceScore}`));
      if (e.qualityScore < 0 || e.qualityScore > 1)
        out.push(issue("structural.confidence-range", e, "warn", "structural", `qualityScore out of range: ${e.qualityScore}`));
      return out;
    },
  },
  {
    id: "semantic.low-confidence",
    category: "semantic",
    severity: "warn",
    description: "Entities with confidence < 0.4 should be reviewed.",
    validate: (e) =>
      e.confidenceScore < 0.4
        ? [issue("semantic.low-confidence", e, "warn", "semantic",
            `low confidence ${e.confidenceScore.toFixed(2)}`, "review or regenerate")]
        : [],
  },
  {
    id: "reference.missing-citation",
    category: "reference",
    severity: "warn",
    description: "Facts, formulas, PYQs, definitions must have citations.",
    appliesTo: ["Formula", "Definition", "PreviousYearQuestion", "Theorem", "Rule"],
    validate: (e) =>
      (e.citations?.length ?? 0) === 0
        ? [issue("reference.missing-citation", e, "warn", "reference",
            `${e.type} has no citation`, "attach source citation")]
        : [],
  },
  {
    id: "schema.metadata-language",
    category: "schema",
    severity: "info",
    description: "Language metadata is recommended.",
    validate: (e) =>
      !e.metadata?.language
        ? [issue("schema.metadata-language", e, "info", "schema", "missing metadata.language")]
        : [],
  },
  {
    id: "embedding.missing",
    category: "embedding",
    severity: "warn",
    description: "Semantic entities should carry an embedding.",
    appliesTo: ["Concept", "Definition", "Topic", "Chapter", "Formula"],
    validate: (e) =>
      !e.embeddingId
        ? [issue("embedding.missing", e, "warn", "embedding",
            `${e.type} missing embedding`, "queue embedding regeneration")]
        : [],
  },
];

export function buildRulePack(id: string, name: string, rules: ValidationRule[]): RulePack {
  return { id, name, rules };
}

export const defaultRulePacks: Record<string, RulePack> = {
  general: buildRulePack("general", "General", coreRules),
  jee: buildRulePack("jee", "JEE", coreRules),
  neet: buildRulePack("neet", "NEET", coreRules),
  gate: buildRulePack("gate", "GATE", coreRules),
  upsc: buildRulePack("upsc", "UPSC", coreRules),
  ssc: buildRulePack("ssc", "SSC", coreRules),
  cbse: buildRulePack("cbse", "CBSE", coreRules),
  university: buildRulePack("university", "University", coreRules),
};

/** Graph-scoped rule: relationship + coverage checks against a KnowledgeGraph. */
export function graphRules(graph: KnowledgeGraph): ValidationRule[] {
  const parentTypeFor: Partial<Record<EntityType, EntityType[]>> = {
    Subtopic: ["Topic"],
    Topic: ["Chapter"],
    Chapter: ["Subject", "Unit"],
    Unit: ["Subject"],
    Subject: ["Exam"],
    Concept: ["Topic", "Subtopic", "Chapter"],
    Formula: ["Concept", "Topic"],
    Flashcard: ["Concept", "Topic"],
    PreviousYearQuestion: ["Concept", "Topic"],
  };
  return [
    {
      id: "relationship.orphan",
      category: "relationship",
      severity: "warn",
      description: "Hierarchical entities must have a parent link.",
      validate: (e) => {
        const expected = parentTypeFor[e.type];
        if (!expected) return [];
        const neighbors = graph.neighbors(e.id, 1);
        const hasParent = neighbors.some((n) => expected.includes(n.type));
        return hasParent
          ? []
          : [issue("relationship.orphan", e, "warn", "relationship",
              `${e.type} has no parent of type ${expected.join("|")}`,
              "connect via part_of/belongs_to")];
      },
    },
  ];
}
