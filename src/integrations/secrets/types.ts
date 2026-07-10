export type SecretCategory =
  | "core"
  | "ai"
  | "auth"
  | "storage"
  | "payments"
  | "email"
  | "observability";

export type SecretSeverity = "required" | "recommended" | "optional";

export interface SecretRequirement {
  name: string;
  category: SecretCategory;
  severity: SecretSeverity;
  description: string;
  /** Optional format hint (regex string). Value is NEVER exposed. */
  pattern?: string;
}

export interface SecretStatus {
  name: string;
  category: SecretCategory;
  severity: SecretSeverity;
  configured: boolean;
  valid: boolean;
  reason?: string;
}

export interface SecretDiagnostics {
  generatedAt: string;
  ok: boolean;
  missingRequired: string[];
  missingRecommended: string[];
  invalid: string[];
  statuses: SecretStatus[];
}

export interface RotationRecord {
  name: string;
  rotatedAt: string;
  actor?: string;
  note?: string;
}
