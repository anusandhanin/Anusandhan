/**
 * Developer Platform & Quality Toolkit (P30) — shared types.
 *
 * Developer-only. Consumed by validators, gates, reports, dashboard, and
 * scaffolding. NOT a runtime dependency of any student-facing surface.
 */

export type Severity = "info" | "warn" | "error";

export type ValidationCategory =
  | "capability"
  | "knowledge"
  | "journey"
  | "content"
  | "ai"
  | "search"
  | "analytics"
  | "planner"
  | "events"
  | "orchestrator"
  | "recommendation"
  | "documentation"
  | "performance"
  | "architecture";

export interface Finding {
  id: string;
  category: ValidationCategory;
  severity: Severity;
  subject?: string;         // capability id, concept id, journey id, etc.
  message: string;
  remediation?: string;
  details?: Record<string, unknown>;
}

export type CheckStatus = "pass" | "warn" | "fail" | "skipped";

export interface CheckResult {
  id: string;
  name: string;
  category: ValidationCategory;
  status: CheckStatus;
  score: number;            // 0..1
  durationMs: number;
  findings: Finding[];
  metadata?: Record<string, unknown>;
}

export interface ValidationReport {
  id: string;
  startedAt: string;
  finishedAt: string;
  durationMs: number;
  overallScore: number;     // 0..1
  status: CheckStatus;
  results: CheckResult[];
  findings: Finding[];      // flattened
  categoryScores: Record<ValidationCategory, number>;
  passCount: number;
  warnCount: number;
  failCount: number;
  skippedCount: number;
}

export interface IntegrationScoreBreakdown {
  registry: number;
  knowledge: number;
  analytics: number;
  events: number;
  search: number;
  planner: number;
  journeys: number;
  recommendations: number;
  documentation: number;
  developerExperience: number;
}

export interface IntegrationScore {
  capability: string;
  overall: number;                       // 0..1
  breakdown: IntegrationScoreBreakdown;
  missing: string[];                     // human-readable gap list
  strengths: string[];
}

export interface ArchitectureReport {
  generatedAt: string;
  capabilities: {
    total: number;
    enabled: number;
    byWorkspace: Record<string, number>;
    ids: string[];
  };
  journeys: {
    total: number;
    ids: string[];
    goals: Record<string, number>;
  };
  concepts: {
    total: number;
    withPrereqs: number;
    orphaned: number;
    sample: string[];
  };
  events: {
    known: string[];
  };
  integrationScores: IntegrationScore[];
  dependencyGraph: DependencyGraph;
}

export interface DependencyEdge {
  from: string;
  to: string;
  kind: "capability→capability" | "capability→concept" | "journey→capability" | "concept→concept";
}

export interface DependencyGraph {
  nodes: Array<{ id: string; kind: "capability" | "concept" | "journey" }>;
  edges: DependencyEdge[];
}

/** Return type of a scaffold generator. Purely in-memory; the caller writes files. */
export interface ScaffoldOutput {
  files: Array<{ path: string; contents: string }>;
  notes: string[];
}
