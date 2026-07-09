/**
 * Knowledge Workspace — outgoing note links.
 *
 * Parses a note body for wiki-style links, concept mentions and chapter
 * refs, and produces `NoteRelation` candidates. Persistence happens via
 * events; this module is pure.
 *
 * Grammar (all optional, additive to plain markdown):
 *   [[note:<id>|label]]       – hard link to another note
 *   [[concept:<id>|label]]    – link to a KG concept
 *   [[chapter:<id>|label]]    – link to a chapter
 *   [[formula:<id>|label]]    – link to a formula
 *   [[pyq:<id>]] / [[mock:<id>]]
 */

import {
  publishKnowledgeEvent,
  KNOWLEDGE_EVENTS,
} from "./knowledge-events";
import {
  isNoteRelationType,
  relationKey,
  type NoteRelation,
  type NoteRelationType,
  type NoteTargetKind,
} from "./note-relations";

const TARGET_KINDS: readonly NoteTargetKind[] = [
  "note", "concept", "chapter", "formula", "pyq", "mock",
];

const LINK_RE = /\[\[([a-z]+):([a-zA-Z0-9_\-]+)(?:\|([^\]]+))?\]\]/g;

/** A structural reference extracted from note text. */
export type NoteLinkRef = {
  kind: NoteTargetKind;
  target_id: string;
  label?: string;
  index: number;              // char offset within body
};

export function extractNoteLinks(body: string): NoteLinkRef[] {
  const out: NoteLinkRef[] = [];
  if (!body) return out;
  LINK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = LINK_RE.exec(body)) !== null) {
    const kind = m[1] as NoteTargetKind;
    if (!TARGET_KINDS.includes(kind)) continue;
    out.push({ kind, target_id: m[2], label: m[3], index: m.index });
  }
  return out;
}

/** Convert raw link refs into relation candidates with the given default type. */
export function linksToRelations(input: {
  user_id: string;
  source_note_id: string;
  body: string;
  defaultRelation?: NoteRelationType;
  origin?: NoteRelation["origin"];
}): NoteRelation[] {
  const now = new Date().toISOString();
  const rel: NoteRelationType = input.defaultRelation ?? "reference";
  const relation = isNoteRelationType(rel) ? rel : "reference";
  const seen = new Set<string>();
  const out: NoteRelation[] = [];
  for (const ref of extractNoteLinks(input.body)) {
    const r: NoteRelation = {
      id: `${input.source_note_id}-${ref.kind}-${ref.target_id}-${relation}`,
      user_id: input.user_id,
      source_note_id: input.source_note_id,
      target_kind: ref.kind,
      target_id: ref.target_id,
      relation,
      origin: input.origin ?? "auto",
      created_at: now,
      updated_at: now,
    };
    const k = relationKey(r);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(r);
  }
  return out;
}

/** Compute additions/removals against a previous set (by canonical key). */
export function diffRelations(prev: NoteRelation[], next: NoteRelation[]): {
  added: NoteRelation[];
  removed: NoteRelation[];
} {
  const prevMap = new Map(prev.map(r => [relationKey(r), r]));
  const nextMap = new Map(next.map(r => [relationKey(r), r]));
  const added: NoteRelation[] = [];
  const removed: NoteRelation[] = [];
  for (const [k, r] of nextMap) if (!prevMap.has(k)) added.push(r);
  for (const [k, r] of prevMap) if (!nextMap.has(k)) removed.push(r);
  return { added, removed };
}

/** Emit link.created / link.deleted events for a diff. */
export function publishRelationDiff(input: {
  user_id: string;
  note_id: string;
  added: NoteRelation[];
  removed: NoteRelation[];
  correlation_id?: string;
}): void {
  for (const r of input.added) {
    publishKnowledgeEvent({
      user_id: input.user_id,
      name: KNOWLEDGE_EVENTS.LinkCreated,
      correlation_id: input.correlation_id,
      payload: {
        note_id: input.note_id,
        target_kind: r.target_kind,
        target_id: r.target_id,
        relation: r.relation,
        origin: r.origin,
      },
    });
    if (r.target_kind === "concept") {
      publishKnowledgeEvent({
        user_id: input.user_id,
        name: KNOWLEDGE_EVENTS.ConceptReferenced,
        correlation_id: input.correlation_id,
        payload: { note_id: input.note_id, concept_id: r.target_id },
      });
    }
  }
  for (const r of input.removed) {
    publishKnowledgeEvent({
      user_id: input.user_id,
      name: KNOWLEDGE_EVENTS.LinkDeleted,
      correlation_id: input.correlation_id,
      payload: {
        note_id: input.note_id,
        target_kind: r.target_kind,
        target_id: r.target_id,
        relation: r.relation,
      },
    });
  }
}
