import type { Citation, EntityMetadata, ExtractionOutput, KGEntity, KGRelation, EntityType, RelationType } from "../types";
import { nowIso, slugify, stableId } from "../util";

export interface UpsertResult { entity: KGEntity; created: boolean; merged: boolean; }

export class KnowledgeGraph {
  private entities = new Map<string, KGEntity>();
  private relations = new Map<string, KGRelation>();
  private slugIndex = new Map<string, string>();
  private outgoing = new Map<string, Set<string>>();
  private incoming = new Map<string, Set<string>>();

  upsert(input: {
    type: EntityType;
    title: string;
    summary?: string;
    description?: string;
    metadata?: EntityMetadata;
    source?: string;
    author?: string;
    citations?: Citation[];
    confidenceScore?: number;
    qualityScore?: number;
  }): UpsertResult {
    const slug = slugify(`${input.type}-${input.metadata?.exam ?? ""}-${input.title}`);
    const existingId = this.slugIndex.get(slug);
    if (existingId) {
      const prev = this.entities.get(existingId)!;
      const merged: KGEntity = {
        ...prev,
        summary: input.summary ?? prev.summary,
        description: input.description ?? prev.description,
        metadata: { ...prev.metadata, ...input.metadata },
        citations: dedupeCitations([...(prev.citations ?? []), ...(input.citations ?? [])]),
        confidenceScore: Math.max(prev.confidenceScore, input.confidenceScore ?? 0),
        qualityScore: Math.max(prev.qualityScore, input.qualityScore ?? 0),
        updatedAt: nowIso(),
        version: prev.version + 1,
      };
      this.entities.set(existingId, merged);
      return { entity: merged, created: false, merged: true };
    }
    const id = stableId(input.type, slug);
    const entity: KGEntity = {
      id, type: input.type, title: input.title, slug,
      summary: input.summary, description: input.description,
      metadata: input.metadata ?? {},
      source: input.source, author: input.author,
      createdAt: nowIso(), updatedAt: nowIso(),
      qualityScore: input.qualityScore ?? 0.5,
      confidenceScore: input.confidenceScore ?? 0.5,
      version: 1,
      citations: input.citations ?? [],
    };
    this.entities.set(id, entity);
    this.slugIndex.set(slug, id);
    return { entity, created: true, merged: false };
  }

  connect(type: RelationType, fromId: string, toId: string, confidence = 0.8, metadata?: Record<string, unknown>): KGRelation {
    if (!this.entities.has(fromId) || !this.entities.has(toId)) throw new Error("relation endpoints must exist");
    const id = stableId("rel", type, fromId, toId);
    const existing = this.relations.get(id);
    if (existing) {
      existing.confidence = Math.max(existing.confidence, confidence);
      return existing;
    }
    const rel: KGRelation = { id, type, fromId, toId, confidence, metadata, createdAt: nowIso() };
    this.relations.set(id, rel);
    (this.outgoing.get(fromId) ?? this.outgoing.set(fromId, new Set()).get(fromId)!).add(id);
    (this.incoming.get(toId) ?? this.incoming.set(toId, new Set()).get(toId)!).add(id);
    return rel;
  }

  get(id: string) { return this.entities.get(id); }
  bySlug(slug: string) { const id = this.slugIndex.get(slug); return id ? this.entities.get(id) : undefined; }
  neighbors(id: string, depth = 1): KGEntity[] {
    const seen = new Set<string>([id]);
    let frontier = new Set<string>([id]);
    for (let d = 0; d < depth; d++) {
      const next = new Set<string>();
      for (const nodeId of frontier) {
        for (const relId of this.outgoing.get(nodeId) ?? []) next.add(this.relations.get(relId)!.toId);
        for (const relId of this.incoming.get(nodeId) ?? []) next.add(this.relations.get(relId)!.fromId);
      }
      for (const n of next) if (!seen.has(n)) seen.add(n);
      frontier = next;
    }
    seen.delete(id);
    return [...seen].map((eid) => this.entities.get(eid)!).filter(Boolean);
  }

  stats() {
    return { entities: this.entities.size, relations: this.relations.size };
  }
  allEntities() { return [...this.entities.values()]; }
  allRelations() { return [...this.relations.values()]; }
}

function dedupeCitations(cs: Citation[]): Citation[] {
  const seen = new Set<string>();
  const out: Citation[] = [];
  for (const c of cs) {
    const key = `${c.sourceId}|${c.page ?? ""}|${c.section ?? ""}|${c.quote ?? ""}`;
    if (!seen.has(key)) { seen.add(key); out.push(c); }
  }
  return out;
}

/** Materialize a chunk's extraction output into graph nodes + relations. */
export function populateFromExtraction(
  graph: KnowledgeGraph,
  extraction: ExtractionOutput,
  ctx: { sourceId: string; metadata: EntityMetadata; citations: Citation[] },
): { entities: KGEntity[]; relations: KGRelation[] } {
  const created: KGEntity[] = [];
  const relations: KGRelation[] = [];
  const conf = extraction.confidence;

  const chunkNode = graph.upsert({
    type: "Document",
    title: extraction.title ?? `Chunk ${extraction.chunkId}`,
    summary: extraction.summary,
    metadata: ctx.metadata,
    citations: ctx.citations,
    confidenceScore: conf,
    qualityScore: conf,
  }).entity;
  created.push(chunkNode);

  const link = (type: RelationType, from: KGEntity, to: KGEntity, c: number) =>
    relations.push(graph.connect(type, from.id, to.id, c));

  for (const c of extraction.concepts) {
    const e = graph.upsert({ type: "Concept", title: c.title, summary: c.definition, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: c.confidence }).entity;
    created.push(e); link("explains", chunkNode, e, c.confidence);
  }
  for (const d of extraction.definitions) {
    const e = graph.upsert({ type: "Definition", title: d.term, description: d.definition, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: d.confidence }).entity;
    created.push(e); link("explains", chunkNode, e, d.confidence);
  }
  for (const f of extraction.formulas) {
    const e = graph.upsert({ type: "Formula", title: f.latex, description: f.description, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: f.confidence }).entity;
    created.push(e); link("appears_in", e, chunkNode, f.confidence);
  }
  for (const t of extraction.theorems) {
    const e = graph.upsert({ type: "Theorem", title: t.title, description: t.statement, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: t.confidence }).entity;
    created.push(e); link("explains", chunkNode, e, t.confidence);
  }
  for (const ex of extraction.examples) {
    const e = graph.upsert({ type: ex.worked ? "WorkedExample" : "Example", title: ex.text.slice(0, 80), description: ex.text, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: ex.confidence }).entity;
    created.push(e); link("example_of", e, chunkNode, ex.confidence);
  }
  for (const fc of extraction.flashcards) {
    const e = graph.upsert({ type: "Flashcard", title: fc.front, description: fc.back, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: fc.confidence }).entity;
    created.push(e); link("derived_from", e, chunkNode, fc.confidence);
  }
  for (const q of extraction.questions) {
    const type: EntityType = q.kind === "pyq" ? "PreviousYearQuestion" : "PracticeQuestion";
    const e = graph.upsert({ type, title: q.text.slice(0, 120), description: q.answer, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: q.confidence }).entity;
    created.push(e); link("tested_in", e, chunkNode, q.confidence);
  }
  for (const cm of extraction.commonMistakes) {
    const e = graph.upsert({ type: "CommonMistake", title: cm.slice(0, 80), description: cm, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: conf }).entity;
    created.push(e); link("related_to", e, chunkNode, conf);
  }
  for (const lo of extraction.learningObjectives) {
    const e = graph.upsert({ type: "LearningObjective", title: lo, metadata: ctx.metadata, citations: ctx.citations, confidenceScore: conf }).entity;
    created.push(e); link("belongs_to", e, chunkNode, conf);
  }
  return { entities: created, relations };
}
