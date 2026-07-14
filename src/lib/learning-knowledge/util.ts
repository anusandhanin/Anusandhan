import type { Concept, ConceptId } from "./types";

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export function conceptIdFromTitle(title: string): ConceptId {
  return `concept:${slugify(title)}`;
}

export function mergeConcept(prev: Concept, next: Partial<Concept>): Concept {
  const uniq = <T>(a: T[] = [], b: T[] = []) => Array.from(new Set([...(a ?? []), ...(b ?? [])]));
  return {
    ...prev,
    ...next,
    aliases: uniq(prev.aliases, next.aliases),
    prerequisites: uniq(prev.prerequisites, next.prerequisites),
    dependencies: uniq(prev.dependencies, next.dependencies),
    relatedConcepts: uniq(prev.relatedConcepts, next.relatedConcepts),
    learningOutcomes: uniq(prev.learningOutcomes, next.learningOutcomes),
    commonMisconceptions: uniq(prev.commonMisconceptions, next.commonMisconceptions),
    examples: uniq(prev.examples, next.examples),
    applications: uniq(prev.applications, next.applications),
    formulae: uniq(prev.formulae, next.formulae),
    units: uniq(prev.units, next.units),
    keywords: uniq(prev.keywords, next.keywords),
    examRelevance: mergeExamRelevance(prev.examRelevance, next.examRelevance ?? []),
    sourceRefs: dedupeSourceRefs([...(prev.sourceRefs ?? []), ...(next.sourceRefs ?? [])]),
    metadata: { ...(prev.metadata ?? {}), ...(next.metadata ?? {}) },
    updatedAt: new Date().toISOString(),
  };
}

function mergeExamRelevance(a: Concept["examRelevance"] = [], b: Concept["examRelevance"] = []) {
  const byExam = new Map<string, Concept["examRelevance"][number]>();
  for (const r of [...a, ...b]) {
    const existing = byExam.get(r.exam);
    if (!existing || (r.weight ?? 0) > (existing.weight ?? 0)) byExam.set(r.exam, r);
  }
  return [...byExam.values()];
}

function dedupeSourceRefs(refs: Concept["sourceRefs"]) {
  const seen = new Set<string>();
  const out: Concept["sourceRefs"] = [];
  for (const r of refs) {
    const key = `${r.system}::${r.id}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(r);
  }
  return out;
}

export function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}
