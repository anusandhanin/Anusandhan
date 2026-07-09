import type {
  ContractDefinition,
  MethodSchema,
  ValidationIssue,
  ValidationResult,
} from "./types";
import { isValidVersion } from "./version";

export function validateContract(definition: ContractDefinition): ValidationResult {
  const issues: ValidationIssue[] = [];

  if (!isValidVersion(definition.version)) {
    issues.push({
      path: "version",
      severity: "error",
      message: `Invalid semantic version "${definition.version}"`,
    });
  }
  if (!definition.name) {
    issues.push({
      path: "name",
      severity: "error",
      message: "Contract name is required",
    });
  }
  if (!definition.schema || !Array.isArray(definition.schema.methods)) {
    issues.push({
      path: "schema.methods",
      severity: "error",
      message: "Contract schema.methods is required",
    });
  } else {
    const seen = new Set<string>();
    for (const method of definition.schema.methods) {
      const path = `schema.methods.${method.name}`;
      if (!method.name) {
        issues.push({ path, severity: "error", message: "Method name is required" });
        continue;
      }
      if (seen.has(method.name)) {
        issues.push({
          path,
          severity: "error",
          message: `Duplicate method "${method.name}"`,
        });
      }
      seen.add(method.name);
      validateMethod(method, issues);
    }
  }

  return { valid: issues.every((i) => i.severity !== "error"), issues };
}

function validateMethod(method: MethodSchema, issues: ValidationIssue[]): void {
  if (!method.returnType) {
    issues.push({
      path: `schema.methods.${method.name}.returnType`,
      severity: "error",
      message: "Return type is required",
    });
  }
  const params = new Set<string>();
  for (const p of method.parameters ?? []) {
    const path = `schema.methods.${method.name}.parameters.${p.name}`;
    if (!p.name) {
      issues.push({ path, severity: "error", message: "Parameter name required" });
      continue;
    }
    if (params.has(p.name)) {
      issues.push({
        path,
        severity: "error",
        message: `Duplicate parameter "${p.name}"`,
      });
    }
    params.add(p.name);
    if (!p.type) {
      issues.push({ path, severity: "error", message: "Parameter type required" });
    }
  }
}

/**
 * Structural validation of a runtime value against a contract schema.
 * Non-strict — only verifies required top-level method presence.
 */
export function validateImplementation(
  definition: ContractDefinition,
  implementation: Record<string, unknown>,
): ValidationResult {
  const issues: ValidationIssue[] = [];
  for (const method of definition.schema.methods) {
    if (method.deprecated?.removeIn) continue;
    const value = implementation[method.name];
    if (typeof value !== "function") {
      issues.push({
        path: method.name,
        severity: "error",
        message: `Implementation missing method "${method.name}"`,
      });
    }
  }
  return { valid: issues.every((i) => i.severity !== "error"), issues };
}
