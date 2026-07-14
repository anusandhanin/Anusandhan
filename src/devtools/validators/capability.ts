/**
 * Capability validator.
 *
 * Inspects everything registered in the Learning Capability Registry and
 * reports on contract adherence. Read-only; never mutates the registry.
 */

import {
  learningCapabilityRegistry,
  type LearningCapability,
} from "@/lib/learning-capabilities";
import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

export interface CapabilityAudit {
  capability: string;
  passed: string[];
  missing: string[];
  findings: Finding[];
}

const REQUIRED_HOOKS: Array<{ key: keyof LearningCapability; label: string; severity: "warn" | "error" }> = [
  { key: "launch", label: "launch handler", severity: "error" },
  { key: "resume", label: "resume handler", severity: "warn" },
  { key: "recommend", label: "recommendation hook", severity: "warn" },
  { key: "analytics", label: "analytics snapshot", severity: "warn" },
  { key: "learningEvents", label: "learning events", severity: "warn" },
  { key: "searchIntents", label: "search intents", severity: "warn" },
];

export function auditCapability(cap: LearningCapability): CapabilityAudit {
  const passed: string[] = [];
  const missing: string[] = [];
  const findings: Finding[] = [];

  if (!cap.id) findings.push(finding("cap.id.missing", "capability", "error", "capability missing id"));
  if (!cap.title) findings.push(finding("cap.title.missing", "capability", "error", `${cap.id}: missing title`, { subject: cap.id }));
  if (!cap.workspace) findings.push(finding("cap.workspace.missing", "capability", "error", `${cap.id}: missing workspace`, { subject: cap.id }));

  for (const hook of REQUIRED_HOOKS) {
    if (typeof cap[hook.key] === "function") {
      passed.push(hook.label);
    } else {
      missing.push(hook.label);
      findings.push(
        finding(
          `cap.${String(hook.key)}.missing`,
          "capability",
          hook.severity,
          `${cap.id}: ${hook.label} not implemented`,
          { subject: cap.id, remediation: `Add \`${String(hook.key)}\` to the capability definition.` },
        ),
      );
    }
  }

  if (!cap.entryPoints?.length) {
    findings.push(finding("cap.entrypoints.missing", "capability", "warn",
      `${cap.id}: no entry points declared`, { subject: cap.id }));
  } else {
    passed.push("entry points");
  }

  if (!cap.supportedIntents?.length) {
    findings.push(finding("cap.intents.missing", "capability", "warn",
      `${cap.id}: no supported intents declared`, { subject: cap.id }));
  } else {
    passed.push("supported intents");
  }

  if (!cap.description) {
    findings.push(finding("cap.doc.missing", "documentation", "warn",
      `${cap.id}: missing description (documentation)`, { subject: cap.id }));
  } else {
    passed.push("documentation");
  }

  return { capability: cap.id, passed, missing, findings };
}

export function validateCapabilities(): CheckResult {
  const startedAt = now();
  const capabilities = learningCapabilityRegistry.list();
  const all: Finding[] = [];
  const seen = new Set<string>();
  for (const c of capabilities) {
    if (seen.has(c.id)) {
      all.push(finding("cap.duplicate.id", "capability", "error",
        `Duplicate capability id: ${c.id}`, { subject: c.id }));
    }
    seen.add(c.id);
    all.push(...auditCapability(c).findings);
  }
  if (capabilities.length === 0) {
    all.push(finding("cap.registry.empty", "capability", "warn",
      "Capability registry is empty — did bootstrap run?"));
  }
  return buildResult({
    id: "dpqt.capability.contract",
    name: "Capability contract",
    category: "capability",
    findings: all,
    startedAt,
    metadata: { count: capabilities.length },
  });
}
