/**
 * Canonical types for the Raman Platform Contract Freeze & Versioning System.
 *
 * This layer is fully additive. It does NOT replace any existing interface —
 * it wraps and describes them so they can be versioned, validated, and
 * evolved safely across the platform.
 */

export type SemVer = `${number}.${number}.${number}`;

export type ContractName =
  | "ai-provider"
  | "knowledge-graph"
  | "evaluation"
  | "workflow-engine"
  | "workflow-pipeline"
  | "event-bus"
  | "workflow-events"
  | "knowledge-graph-api"
  | "platform"
  | "ai-orchestrator"
  | "evaluation-orchestrator"
  | "worker-registry"
  | "dashboard-api";

export type ChangeLevel = "patch" | "minor" | "major";

export type DeprecationStatus =
  | "active"
  | "deprecated"
  | "sunset"
  | "removed";

export interface ParsedVersion {
  major: number;
  minor: number;
  patch: number;
  raw: SemVer;
}

export interface FieldSchema {
  name: string;
  type: string;
  required: boolean;
  description?: string;
  deprecated?: DeprecationInfo;
}

export interface MethodSchema {
  name: string;
  parameters: FieldSchema[];
  returnType: string;
  description?: string;
  deprecated?: DeprecationInfo;
}

export interface ContractSchema {
  methods: MethodSchema[];
  events?: FieldSchema[];
  capabilities?: string[];
}

export interface DeprecationInfo {
  since: SemVer;
  removeIn?: SemVer;
  replacement?: string;
  reason?: string;
}

export interface ContractDefinition<Schema extends ContractSchema = ContractSchema> {
  name: ContractName;
  version: SemVer;
  status: DeprecationStatus;
  releasedAt: string;
  description: string;
  schema: Schema;
  deprecation?: DeprecationInfo;
  changelog?: string[];
}

export interface RegistryEntry {
  name: ContractName;
  versions: Map<SemVer, ContractDefinition>;
  latest: SemVer;
}

export interface BreakingChange {
  kind:
    | "method-removed"
    | "method-renamed"
    | "parameter-changed"
    | "return-changed"
    | "field-removed"
    | "field-required"
    | "type-changed"
    | "behavior-changed";
  path: string;
  before?: string;
  after?: string;
  message: string;
}

export interface CompatibilityReport {
  compatible: boolean;
  level: ChangeLevel;
  breaking: BreakingChange[];
  additions: string[];
  removals: string[];
  requiresMigration: boolean;
}

export interface MigrationStep<From = unknown, To = unknown> {
  from: SemVer;
  to: SemVer;
  description: string;
  upgrade: (input: From) => To | Promise<To>;
  downgrade?: (input: To) => From | Promise<From>;
}

export interface MigrationPlan {
  contract: ContractName;
  from: SemVer;
  to: SemVer;
  steps: Array<{ from: SemVer; to: SemVer; description: string }>;
  reversible: boolean;
}

export interface ValidationIssue {
  path: string;
  message: string;
  severity: "error" | "warning";
}

export interface ValidationResult {
  valid: boolean;
  issues: ValidationIssue[];
}
