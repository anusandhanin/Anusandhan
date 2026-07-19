/**
 * Library — search, filters, views, collections.
 * Pure data functions; UI (grid/masonry/list/gallery/timeline) consumes.
 */

import type { InfographicArtifact } from "../learning/artifact";
import { bucketFor, type RevisionBucket } from "../revision/spaced-repetition";

export type LibraryView =
  | "grid" | "masonry" | "list" | "gallery" | "timeline"
  | "subject" | "chapter" | "exam" | "recent" | "favorites"
  | "pinned" | "archived" | "shared";

export interface LibraryFilters {
  query?: string;
  subject?: string;
  chapter?: string;
  exam?: string;
  concept?: string;
  visualType?: string;
  difficulty?: string;
  theme?: string;
  palette?: string;
  language?: string;
  tag?: string;
  mastery?: "low" | "medium" | "high";
  revisionStatus?: RevisionBucket;
  from?: string;
  to?: string;
}

function match(a: InfographicArtifact, f: LibraryFilters): boolean {
  if (f.query) {
    const q = f.query.toLowerCase();
    const hay = [a.title, a.subject, a.chapter, a.exam, ...(a.topics ?? []), ...(a.concepts ?? []), ...(a.tags ?? [])]
      .filter(Boolean).join(" ").toLowerCase();
    if (!hay.includes(q)) return false;
  }
  if (f.subject && a.subject !== f.subject) return false;
  if (f.chapter && a.chapter !== f.chapter) return false;
  if (f.exam && a.exam !== f.exam) return false;
  if (f.concept && !a.concepts.includes(f.concept)) return false;
  if (f.visualType && a.visualType !== f.visualType) return false;
  if (f.difficulty && a.difficulty !== f.difficulty) return false;
  if (f.theme && a.theme !== f.theme) return false;
  if (f.palette && a.palette !== f.palette) return false;
  if (f.language && a.language !== f.language) return false;
  if (f.tag && !(a.tags ?? []).includes(f.tag)) return false;
  if (f.mastery) {
    const m = a.mastery.score;
    if (f.mastery === "low" && m >= 0.34) return false;
    if (f.mastery === "medium" && (m < 0.34 || m >= 0.75)) return false;
    if (f.mastery === "high" && m < 0.75) return false;
  }
  if (f.revisionStatus && bucketFor(a) !== f.revisionStatus) return false;
  if (f.from && a.createdAt < f.from) return false;
  if (f.to && a.createdAt > f.to) return false;
  return true;
}

export function searchLibrary(items: InfographicArtifact[], filters: LibraryFilters): InfographicArtifact[] {
  return items.filter((a) => match(a, filters));
}

export function projectForView(items: InfographicArtifact[], view: LibraryView): InfographicArtifact[] {
  const now = Date.now();
  switch (view) {
    case "recent":
      return [...items].sort((a, b) => (b.lastEditedAt.localeCompare(a.lastEditedAt))).slice(0, 24);
    case "favorites": return items.filter((a) => a.favorite);
    case "pinned": return items.filter((a) => a.pinned);
    case "archived": return items.filter((a) => a.archived);
    case "shared": return items.filter((a) => (a.tags ?? []).includes("shared"));
    case "timeline": return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    default: return items.filter((a) => !a.archived).sort((a, b) => {
      const p = Number(!!b.pinned) - Number(!!a.pinned);
      if (p) return p;
      return b.lastEditedAt.localeCompare(a.lastEditedAt) || (now - now);
    });
  }
}

// ────────────────────────────────────────────────────────────────────────────
// Collections
// ────────────────────────────────────────────────────────────────────────────

export type CollectionKind =
  | "subject" | "exam" | "semester" | "teacher"
  | "revision-pack" | "favorites" | "pinned" | "custom";

export interface Collection {
  id: string;
  name: string;
  kind: CollectionKind;
  artifactIds: string[];
  createdAt: string;
  updatedAt: string;
  description?: string;
}

export function createCollection(
  input: Pick<Collection, "name" | "kind"> & Partial<Collection>,
): Collection {
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID?.() ?? String(Math.random()),
    artifactIds: [],
    createdAt: now,
    updatedAt: now,
    ...input,
  };
}

export function addToCollection(c: Collection, artifactId: string): Collection {
  if (c.artifactIds.includes(artifactId)) return c;
  return { ...c, artifactIds: [...c.artifactIds, artifactId], updatedAt: new Date().toISOString() };
}

export function removeFromCollection(c: Collection, artifactId: string): Collection {
  return { ...c, artifactIds: c.artifactIds.filter((id) => id !== artifactId), updatedAt: new Date().toISOString() };
}
