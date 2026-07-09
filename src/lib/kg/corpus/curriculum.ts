import type { KnowledgeGraph } from "../graph/knowledge-graph";
import type { EntityMetadata, KGEntity } from "../types";
import type { CurriculumNodeSpec } from "./types";

/** Materialize a curriculum tree into the graph, preserving provenance. */
export function buildCurriculum(
  graph: KnowledgeGraph,
  nodes: CurriculumNodeSpec[],
  ctx: { exam: string; metadata?: EntityMetadata },
): KGEntity[] {
  const created: KGEntity[] = [];
  const walk = (node: CurriculumNodeSpec, parent: KGEntity, meta: EntityMetadata) => {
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
    graph.connect("part_of", entity.id, parent.id, 0.99);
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
  return created;
}
