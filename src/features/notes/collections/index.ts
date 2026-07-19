/**
 * Collections — how students group notes. Both explicit (subjects,
 * chapters) and smart (recently forgotten, due today).
 */

import type { Note } from "../types";

export type CollectionKind =
  | "subject" | "chapter" | "semester" | "exam"
  | "favorites" | "pinned" | "archived" | "shared" | "smart";

export interface Collection {
  id: string;
  kind: CollectionKind;
  name: string;
  predicate: (note: Note) => boolean;
}

export function subjectCollection(subject: string): Collection {
  return {
    id: `subject:${subject.toLowerCase()}`,
    kind: "subject",
    name: subject,
    predicate: (n) => (n.meta.subject ?? "").toLowerCase() === subject.toLowerCase(),
  };
}

export const SMART_COLLECTIONS: readonly Collection[] = [
  {
    id: "smart:pinned",
    kind: "pinned",
    name: "Pinned",
    predicate: (n) => n.meta.pinned,
  },
  {
    id: "smart:favorites",
    kind: "favorites",
    name: "Favorites",
    predicate: (n) => n.meta.tags.includes("favorite"),
  },
  {
    id: "smart:archived",
    kind: "archived",
    name: "Archived",
    predicate: (n) => n.meta.archived,
  },
  {
    id: "smart:recent",
    kind: "smart",
    name: "Edited this week",
    predicate: (n) => Date.now() - n.meta.updatedAt < 1000 * 60 * 60 * 24 * 7,
  },
] as const;

export function apply(collection: Collection, notes: Note[]): Note[] {
  return notes.filter(collection.predicate);
}
