/**
 * Knowledge validator.
 *
 * Inspects the Unified Learning Knowledge Layer registry for duplicates,
 * orphans, broken references, and cyclic prerequisites.
 */

import { conceptRegistry } from "@/lib/learning-knowledge";
import type { Concept } from "@/lib/learning-knowledge";
import type { CheckResult, Finding } from "../types";
import { buildResult, finding, now } from "../util";

function detectCycles(concepts: Concept[]): string[][] {
  const idx = new Map(concepts.map((c) => [c.id, c]));
  const cycles: string[][] = [];
  const visited = new Set<string>();
  const stack = new Set<string>();
  const path: string[] = [];

  function dfs(id: string) {
    if (stack.has(id)) {
      const start = path.indexOf(id);
      if (start >= 0) cycles.push(path.slice(start).concat(id));
      return;
    }
    if (visited.has(id)) return;
    visited.add(id);
    stack.add(id);
    path.push(id);
    const c = idx.get(id);
    if (c) for (const p of c.prerequisites ?? []) dfs(p);
    path.pop();
    stack.delete(id);
  }
  for (const c of concepts) dfs(c.id);
  return cycles;
}

export function validateKnowledge(): CheckResult {
  const startedAt = now();
  const concepts = typeof conceptRegistry?.list === "function"
    ? (conceptRegistry.list() as Concept[])
    : [];
  const findings: Finding[] = [];

  if (concepts.length === 0) {
    findings.push(finding("knowledge.empty", "knowledge", "warn",
      "Concept registry is empty; knowledge validation skipped substantive checks."));
    return buildResult({
      id: "dpqt.knowledge.integrity",
      name: "Knowledge integrity",
      category: "knowledge",
      findings,
      startedAt,
      metadata: { concepts: 0 },
    });
  }

  const byId = new Map<string, Concept>();
  const slugs = new Map<string, string>();
  const titles = new Map<string, string>();

  for (const c of concepts) {
    if (byId.has(c.id)) {
      findings.push(finding("knowledge.duplicate.id", "knowledge", "error",
        `Duplicate concept id: ${c.id}`, { subject: c.id }));
    }
    byId.set(c.id, c);
    if (c.slug) {
      if (slugs.has(c.slug)) {
        findings.push(finding("knowledge.duplicate.slug", "knowledge", "error",
          `Duplicate concept slug '${c.slug}' (ids ${slugs.get(c.slug)}, ${c.id})`, { subject: c.id }));
      }
      slugs.set(c.slug, c.id);
    }
    const titleKey = (c.title ?? "").trim().toLowerCase();
    if (titleKey) {
      if (titles.has(titleKey)) {
        findings.push(finding("knowledge.duplicate.title", "knowledge", "warn",
          `Duplicate concept title '${c.title}' (ids ${titles.get(titleKey)}, ${c.id})`, { subject: c.id }));
      }
      titles.set(titleKey, c.id);
    }
    if (!c.summary) findings.push(finding("knowledge.summary.missing", "knowledge", "warn",
      `Concept '${c.id}' missing summary`, { subject: c.id }));
    if (!c.learningOutcomes?.length) findings.push(finding("knowledge.outcomes.missing", "knowledge", "warn",
      `Concept '${c.id}' missing learning outcomes`, { subject: c.id }));
    if (!c.aliases?.length) findings.push(finding("knowledge.aliases.missing", "knowledge", "info",
      `Concept '${c.id}' has no aliases; search coverage reduced`, { subject: c.id }));
  }

  for (const c of concepts) {
    for (const p of c.prerequisites ?? []) {
      if (!byId.has(p)) {
        findings.push(finding("knowledge.ref.broken", "knowledge", "error",
          `Concept '${c.id}' references missing prerequisite '${p}'`, { subject: c.id }));
      }
    }
    for (const r of c.relatedConcepts ?? []) {
      if (!byId.has(r)) {
        findings.push(finding("knowledge.related.broken", "knowledge", "warn",
          `Concept '${c.id}' references missing related concept '${r}'`, { subject: c.id }));
      }
    }
  }

  // Orphans: no prereqs & nothing depends on it & no exam relevance.
  const referenced = new Set<string>();
  for (const c of concepts) {
    for (const p of c.prerequisites ?? []) referenced.add(p);
    for (const r of c.relatedConcepts ?? []) referenced.add(r);
  }
  for (const c of concepts) {
    const isolated =
      (c.prerequisites?.length ?? 0) === 0 &&
      !referenced.has(c.id) &&
      (c.examRelevance?.length ?? 0) === 0;
    if (isolated) {
      findings.push(finding("knowledge.orphan", "knowledge", "warn",
        `Orphan concept '${c.id}' — no prereqs, no dependents, no exam relevance`, { subject: c.id }));
    }
  }

  const cycles = detectCycles(concepts);
  for (const cyc of cycles.slice(0, 10)) {
    findings.push(finding("knowledge.prereq.cycle", "knowledge", "error",
      `Cyclic prerequisite chain: ${cyc.join(" → ")}`, { details: { cycle: cyc } }));
  }

  return buildResult({
    id: "dpqt.knowledge.integrity",
    name: "Knowledge integrity",
    category: "knowledge",
    findings,
    startedAt,
    metadata: { concepts: concepts.length, cycles: cycles.length },
  });
}
