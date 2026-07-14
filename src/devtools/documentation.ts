/**
 * Auto-generated developer documentation. Pure functions returning
 * markdown strings; the caller decides where to persist them.
 */

import { learningCapabilityRegistry } from "@/lib/learning-capabilities";
import { journeyLibrary } from "@/lib/learning-journeys";
import { conceptRegistry } from "@/lib/learning-knowledge";
import { generateArchitectureReport } from "./architecture-report";

export function generateCapabilityReference(): string {
  const lines: string[] = ["# Capability Reference", ""];
  for (const c of learningCapabilityRegistry.list()) {
    lines.push(`## ${c.title} \`${c.id}\``);
    lines.push(`- Workspace: \`${c.workspace}\``);
    if (c.description) lines.push(`- Description: ${c.description}`);
    if (c.entryPoints?.length) lines.push(`- Entry points: ${c.entryPoints.join(", ")}`);
    if (c.supportedIntents?.length) lines.push(`- Intents: ${c.supportedIntents.join(", ")}`);
    if (c.dependencies?.length) lines.push(`- Depends on: ${c.dependencies.join(", ")}`);
    const hooks = [
      c.launch && "launch", c.resume && "resume", c.recommend && "recommend",
      c.analytics && "analytics", c.learningEvents && "events", c.searchIntents && "search",
    ].filter(Boolean).join(", ");
    lines.push(`- Hooks: ${hooks || "(none)"}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function generateJourneyReference(): string {
  const lines: string[] = ["# Journey Reference", ""];
  for (const j of journeyLibrary?.list?.() ?? []) {
    lines.push(`## ${j.title} \`${j.id}\``);
    lines.push(`- Goal: ${j.goal}`);
    lines.push(`- Estimated: ${j.estimatedMinutes?.join("–")} min`);
    lines.push(`- Steps: ${j.steps?.map((s) => s.capability).filter(Boolean).join(" → ") || "(none)"}`);
    if (j.tags?.length) lines.push(`- Tags: ${j.tags.join(", ")}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function generateConceptReference(limit = 200): string {
  const lines: string[] = ["# Concept Reference", ""];
  const concepts = (conceptRegistry?.list?.() ?? []).slice(0, limit);
  for (const c of concepts) {
    lines.push(`## ${c.title} \`${c.id}\``);
    if (c.summary) lines.push(c.summary);
    if (c.prerequisites?.length) lines.push(`- Prerequisites: ${c.prerequisites.join(", ")}`);
    if (c.learningOutcomes?.length) lines.push(`- Outcomes: ${c.learningOutcomes.join("; ")}`);
    lines.push("");
  }
  return lines.join("\n");
}

export function generateArchitectureOverview(): string {
  const report = generateArchitectureReport();
  const lines: string[] = [
    "# Learning Operating System — Architecture Overview",
    "",
    `Generated: ${report.generatedAt}`,
    "",
    `- Capabilities: ${report.capabilities.total} (${report.capabilities.enabled} enabled)`,
    `- Journeys: ${report.journeys.total}`,
    `- Concepts: ${report.concepts.total} (${report.concepts.orphaned} orphaned)`,
    `- Known events: ${report.events.known.length}`,
    "",
    "## Capabilities by workspace",
    ...Object.entries(report.capabilities.byWorkspace).map(([w, n]) => `- ${w}: ${n}`),
    "",
    "## Integration scores",
    ...report.integrationScores
      .sort((a, b) => a.overall - b.overall)
      .map((s) => `- \`${s.capability}\`: ${(s.overall * 100).toFixed(0)}% — missing: ${s.missing.join(", ") || "none"}`),
  ];
  return lines.join("\n");
}

export function generateOnboardingGuide(): string {
  return [
    "# Anusandhan Developer Onboarding",
    "",
    "## Runtime layers (do not duplicate)",
    "- Learning Capability Registry (LCR)",
    "- Learning Persona Engine (LPE)",
    "- Learning Intelligence Engine (LIE)",
    "- Adaptive Learning Journey Engine (ALJE)",
    "- Learning Effectiveness Framework (LEF)",
    "- Unified Learning Knowledge Layer (ULKL)",
    "- Learning Orchestrator",
    "",
    "## Adding a new capability",
    "1. Use `scaffoldCapability` from `src/devtools/scaffolds`.",
    "2. Register concepts via `scaffoldConcept` if new.",
    "3. Add journey support via `scaffoldJourney` if applicable.",
    "4. Run `runValidation()` and `runQualityGates()`.",
    "",
    "## What NOT to do",
    "- Do not create parallel orchestrators, registries, or analytics.",
    "- Do not import capabilities directly — go through the registry.",
    "- Do not add runtime dependencies on `src/devtools/`.",
  ].join("\n");
}
