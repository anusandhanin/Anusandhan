/**
 * Knowledge Workspace — canonical relationship taxonomy.
 *
 * Note relationships are declarative, typed edges between two notes (or
 * between a note and an external object such as a chapter/concept). The
 * shape is intentionally storage-agnostic; the Knowledge Graph consumer
 * persists edges. In-memory adapters cover offline usage.
 */

export const NOTE_RELATION_TYPES = [
  "prerequisite",
  "continuation",
  "example",
  "definition",
  "formula",
  "revision",
  "comparison",
  "reference",
] as const;

export type NoteRelationType = (typeof NOTE_RELATION_TYPES)[number];

export type NoteTargetKind =
  | "note"
  | "concept"
  | "chapter"
  | "formula"
  | "pyq"
  | "mock";

export type NoteRelation = {
  id: string;
  user_id: string;
  source_note_id: string;
  target_kind: NoteTargetKind;
  target_id: string;
  relation: NoteRelationType;
  weight?: number;         // 0..1 – AI confidence or manual pin
  origin: "manual" | "ai" | "auto";
  created_at: string;
  updated_at: string;
};

export function isNoteRelationType(x: string): x is NoteRelationType {
  return (NOTE_RELATION_TYPES as readonly string[]).includes(x);
}

export function relationKey(r: Pick<NoteRelation, "source_note_id" | "target_kind" | "target_id" | "relation">): string {
  return `${r.source_note_id}::${r.target_kind}:${r.target_id}::${r.relation}`;
}
