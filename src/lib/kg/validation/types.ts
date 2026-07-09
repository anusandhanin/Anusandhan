import type { KGEntity, EntityType } from "../types";

export type ValidationStatus =
  | "NEW" | "VALIDATING" | "PASSED" | "FAILED" | "WARNING"
  | "REQUIRES_REVIEW" | "APPROVED" | "REJECTED" | "PUBLISHED" | "ARCHIVED";

export type ValidationLevel =
  | "Field" | "Object" | "Topic" | "Chapter" | "Subject" | "Exam" | "Corpus" | "Graph";

export type ValidationCategory =
  | "structural" | "schema" | "relationship" | "coverage" | "semantic"
  | "duplicate" | "conflict" | "reference" | "embedding" | "ai";

export type Severity = "info" | "warn" | "error";

export interface ValidationIssue {
  id: string;
  entityId?: string;
  category: ValidationCategory;
  ruleId: string;
  severity: Severity;
  message: string;
  suggestion?: string;
  details?: Record<string, unknown>;
}

export interface QualityScores {
  structural: number;
  coverage: number;
  semantic: number;
  consistency: number;
  reference: number;
  embedding: number;
  overall: number;
}

export interface ValidationReport {
  id: string;
  runId: string;
  level: ValidationLevel;
  target: string;
  status: ValidationStatus;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  entitiesChecked: number;
  passedChecks: number;
  failedChecks: number;
  warnings: number;
  issues: ValidationIssue[];
  scores: QualityScores;
  recommendations: string[];
  duplicates: { canonicalId: string; duplicateIds: string[] }[];
  conflicts: { entityIds: string[]; reason: string }[];
}

export interface ValidationContext {
  runId: string;
  level: ValidationLevel;
  now: string;
  targetType?: EntityType;
  targetId?: string;
}

export interface ValidationRule {
  id: string;
  category: ValidationCategory;
  severity: Severity;
  description: string;
  appliesTo?: EntityType[];
  tags?: string[];
  priority?: number;
  when?: (entity: KGEntity) => boolean;
  validate: (
    entity: KGEntity,
    ctx: ValidationContext,
  ) => ValidationIssue[] | Promise<ValidationIssue[]>;
}

export interface RulePack {
  id: string;
  name: string;
  rules: ValidationRule[];
}
