import { isSecretConfigured, listRequirements } from "./manager";
import type { SecretDiagnostics, SecretStatus } from "./types";

function validateOne(req: ReturnType<typeof listRequirements>[number]): SecretStatus {
  const configured = isSecretConfigured(req.name);
  if (!configured) {
    return {
      name: req.name,
      category: req.category,
      severity: req.severity,
      configured: false,
      valid: false,
      reason: req.severity === "required" ? "not configured" : undefined,
    };
  }
  if (req.pattern) {
    const raw = process.env[req.name] ?? "";
    const rx = new RegExp(req.pattern);
    if (!rx.test(raw)) {
      return {
        name: req.name,
        category: req.category,
        severity: req.severity,
        configured: true,
        valid: false,
        reason: "value does not match expected format",
      };
    }
  }
  return {
    name: req.name,
    category: req.category,
    severity: req.severity,
    configured: true,
    valid: true,
  };
}

export function validateSecrets(): SecretDiagnostics {
  const statuses = listRequirements().map(validateOne);
  const missingRequired = statuses
    .filter((s) => s.severity === "required" && !s.configured)
    .map((s) => s.name);
  const missingRecommended = statuses
    .filter((s) => s.severity === "recommended" && !s.configured)
    .map((s) => s.name);
  const invalid = statuses.filter((s) => s.configured && !s.valid).map((s) => s.name);
  return {
    generatedAt: new Date().toISOString(),
    ok: missingRequired.length === 0 && invalid.length === 0,
    missingRequired,
    missingRecommended,
    invalid,
    statuses,
  };
}
