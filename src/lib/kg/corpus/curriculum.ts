import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { EntityMetadata, KGEntity, RelationType } from "../types";
import type { CurriculumNodeSpec } from "./types";

const CONTAINS: Record<CurriculumNodeSpec["level"], RelationType> = {
  Exam: "contains" as RelationType,
  Subject: "contains" as RelationType,
  Unit: "part_of",
  Chapter: "part_of",
  Topic: "part_of",
  Subtopic: "part_of",
};

/** Materialize a curriculum tree into the graph, preserving provenance. */
export function buildCurriculum(
  graph: KnowledgeGraph,
  nodes: CurriculumNodeSpec[],
  ctx: { exam: string; metadata?: EntityMetadata },
): KGEntity[] {
  const created: KGEntity[] = [];
  const walk = (node: CurriculumNodeSpec, parent: KGEntity | null, meta: EntityMetadata) => {
    const nextMeta: EntityMetadata = {
      ...meta,
      exam: ctx.exam,
      ...(node.level === "Subject" ? { subject: node.title } : {}),
      ...(node.level === "Chapter" ? { chapter: node.title } : {}),
      ...(node.level === "Topic" || node.level === "Subtopic" ? { topic: node.title } : {}),
      tags: [...(meta.tags ?? []), ...(node.aliases ?? [])],
      extra: { ...(meta.extra ?? {}), official: node.official ?? {} },
    };
    const { entity } = graph.upsert({
      type: node.level,
      title: node.title,
      metadata: nextMeta,
      qualityScore: 0.9,
      confidenceScore: 0.95,
    });
    created.push(entity);
    if (parent) {
      // child part_of parent; parent contains child
      graph.connect("part_of", entity.id, parent.id, 0.99);
    }
    for (const child of node.children ?? []) walk(child, entity, nextMeta);
  };
  const rootMeta: EntityMetadata = { exam: ctx.exam, ...(ctx.metadata ?? {}) };
  const examNode = graph.upsert({
    type: "Exam",
    title: ctx.exam,
    metadata: rootMeta,
    qualityScore: 0.95,
    confidenceScore: 0.99,
  }).entity;
  created.push(examNode);
  for (const n of nodes) walk(n, examNode, rootMeta);
  // Suppress unused-const warning while keeping the map exported semantically.
  void CONTAINS;
  return created;
}
