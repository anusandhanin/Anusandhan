import type { Check, CheckContext } from "../types";
import { buildResult, clamp, finding, nowMs, skipped } from "../util";

const REQUIRED: Array<[keyof Awaited<ReturnType<NonNullable<CheckContext["probes"]["documentation"]>>>, string]> = [
  ["readme", "README"],
  ["architecture", "Architecture doc"],
  ["apiDocs", "API docs"],
  ["developerGuide", "Developer guide"],
  ["deploymentGuide", "Deployment guide"],
  ["envVars", "Environment variables"],
  ["providerSetup", "Provider setup"],
  ["workflowDocs", "Workflow docs"],
  ["knowledgeGraphDocs", "Knowledge Graph docs"],
  ["evaluationDocs", "Evaluation docs"],
  ["testingDocs", "Testing docs"],
  ["troubleshooting", "Troubleshooting"],
  ["changelog", "Changelog"],
];

export const documentationCheck: Check = {
  id: "check.documentation",
  name: "Documentation Review",
  category: "documentation",
  gates: ["gate.documentation"],
  async run(ctx: CheckContext) {
    if (!ctx.probes.documentation) return skipped(this.id, this.name, this.category);
    const startedAt = nowMs();
    const d = await ctx.probes.documentation();
    const findings = [];
    let present = 0;
    for (const [key, label] of REQUIRED) {
      if (d[key]) present++;
      else findings.push(finding(`docs.${String(key)}`, "medium", `${label} missing`));
    }
    const coverage = present / REQUIRED.length;
    return buildResult({
      id: this.id,
      name: this.name,
      category: this.category,
      findings,
      gates: this.gates,
      startedAt,
      scoreOverride: clamp(coverage),
      metadata: { coverage },
    });
  },
};
