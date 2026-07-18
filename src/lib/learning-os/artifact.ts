/**
 * Artifact Runtime — every capability produces LearningArtifact records.
 *
 * Notes, flashcards, quizzes, mind maps, summaries, revision items,
 * bookmarks, mistakes, concepts, mentor threads — one schema, one
 * store, one telemetry contract. Persistence adapters (Phase 2) attach
 * via `registerArtifactSink`; the in-memory store is authoritative
 * within a browser session.
 */

import type { ArtifactId, ArtifactKind, ConceptId, LearningArtifact, UserId } from "./types";
import { emit } from "./telemetry";
import { graph } from "./graph";

const STORE = new Map<ArtifactId, LearningArtifact>();

type Sink = (event: "created" | "updated" | "deleted", a: LearningArtifact) => void;
const sinks = new Set<Sink>();

export function registerArtifactSink(sink: Sink): () => void {
  sinks.add(sink);
  return () => sinks.delete(sink);
}

function id(): ArtifactId {
  return `art_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

function now(): string {
  return new Date().toISOString();
}

export const artifacts = {
  create<T>(input: {
    kind: ArtifactKind;
    capabilityId: string;
    ownerId: UserId;
    payload: T;
    title?: string;
    conceptIds?: ConceptId[];
    parentArtifactIds?: ArtifactId[];
  }): LearningArtifact<T> {
    const artifact: LearningArtifact<T> = {
      id: id(),
      kind: input.kind,
      capabilityId: input.capabilityId,
      ownerId: input.ownerId,
      conceptIds: input.conceptIds ?? [],
      parentArtifactIds: input.parentArtifactIds ?? [],
      title: input.title,
      createdAt: now(),
      updatedAt: now(),
      payload: input.payload,
    };
    STORE.set(artifact.id, artifact);
    graph.upsertNode({ id: `art:${artifact.id}`, kind: "artifact", label: artifact.title });
    graph.upsertEdge({ from: `cap:${artifact.capabilityId}`, to: `art:${artifact.id}`, kind: "produces" });
    for (const c of artifact.conceptIds) {
      graph.upsertNode({ id: `con:${c}`, kind: "concept" });
      graph.upsertEdge({ from: `art:${artifact.id}`, to: `con:${c}`, kind: "covers" });
    }
    for (const parent of artifact.parentArtifactIds) {
      graph.upsertEdge({ from: `art:${artifact.id}`, to: `art:${parent}`, kind: "derivedFrom" });
    }
    for (const s of sinks) try { s("created", artifact); } catch { /* noop */ }
    emit({
      name: "artifact.created",
      artifactId: artifact.id,
      capabilityId: artifact.capabilityId,
      userId: artifact.ownerId,
      at: artifact.createdAt,
      payload: { kind: artifact.kind },
    });
    return artifact;
  },

  update<T>(artifactId: ArtifactId, patch: Partial<Omit<LearningArtifact<T>, "id" | "createdAt">>): LearningArtifact<T> | undefined {
    const existing = STORE.get(artifactId) as LearningArtifact<T> | undefined;
    if (!existing) return;
    const next: LearningArtifact<T> = { ...existing, ...patch, id: existing.id, createdAt: existing.createdAt, updatedAt: now() };
    STORE.set(artifactId, next);
    for (const s of sinks) try { s("updated", next); } catch { /* noop */ }
    emit({
      name: "artifact.updated",
      artifactId,
      capabilityId: next.capabilityId,
      userId: next.ownerId,
      at: next.updatedAt,
    });
    return next;
  },

  delete(artifactId: ArtifactId): boolean {
    const existing = STORE.get(artifactId);
    if (!existing) return false;
    STORE.delete(artifactId);
    for (const s of sinks) try { s("deleted", existing); } catch { /* noop */ }
    emit({
      name: "artifact.deleted",
      artifactId,
      capabilityId: existing.capabilityId,
      userId: existing.ownerId,
      at: now(),
    });
    return true;
  },

  get(artifactId: ArtifactId): LearningArtifact | undefined {
    return STORE.get(artifactId);
  },

  listByUser(userId: UserId): LearningArtifact[] {
    return Array.from(STORE.values())
      .filter((a) => a.ownerId === userId)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  listByCapability(capabilityId: string, userId?: UserId): LearningArtifact[] {
    return Array.from(STORE.values()).filter(
      (a) => a.capabilityId === capabilityId && (!userId || a.ownerId === userId),
    );
  },

  listByKind(kind: ArtifactKind, userId?: UserId): LearningArtifact[] {
    return Array.from(STORE.values()).filter(
      (a) => a.kind === kind && (!userId || a.ownerId === userId),
    );
  },

  listByConcept(conceptId: ConceptId, userId?: UserId): LearningArtifact[] {
    return Array.from(STORE.values()).filter(
      (a) => a.conceptIds.includes(conceptId) && (!userId || a.ownerId === userId),
    );
  },
};

export function __resetArtifacts(): void {
  STORE.clear();
  sinks.clear();
}
