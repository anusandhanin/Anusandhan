/**
 * Knowledge Workspace — backlink index.
 *
 * In-memory reverse index of note relations. The Knowledge Graph consumer
 * remains the source of truth; this cache is what the sidebar / hovercards
 * read from during a session. Rebuild it from KG snapshots on load.
 */

import {
  publishKnowledgeEvent,
  KNOWLEDGE_EVENTS,
} from "./knowledge-events";
import { relationKey, type NoteRelation, type NoteTargetKind } from "./note-relations";

type Key = string; // `${kind}:${target_id}`

function tk(kind: NoteTargetKind, id: string): Key { return `${kind}:${id}`; }

export type BacklinkEntry = {
  source_note_id: string;
  relation: NoteRelation["relation"];
  updated_at: string;
  count: number;
};

export class BacklinkIndex {
  /** target -> source note ids -> aggregated entry */
  private incoming = new Map<Key, Map<string, BacklinkEntry>>();
  /** source note -> canonical relation keys */
  private outgoing = new Map<string, Set<string>>();
  /** raw relations by canonical key */
  private byKey = new Map<string, NoteRelation>();

  ingest(relations: NoteRelation[], opts: { user_id: string; correlation_id?: string; emit?: boolean } ): void {
    for (const r of relations) {
      const key = relationKey(r);
      if (this.byKey.has(key)) continue;
      this.byKey.set(key, r);
      const outSet = this.outgoing.get(r.source_note_id) ?? new Set<string>();
      outSet.add(key);
      this.outgoing.set(r.source_note_id, outSet);

      const targetKey = tk(r.target_kind, r.target_id);
      const bucket = this.incoming.get(targetKey) ?? new Map<string, BacklinkEntry>();
      const prev = bucket.get(r.source_note_id);
      bucket.set(r.source_note_id, {
        source_note_id: r.source_note_id,
        relation: r.relation,
        updated_at: r.updated_at,
        count: (prev?.count ?? 0) + 1,
      });
      this.incoming.set(targetKey, bucket);

      if (opts.emit) {
        publishKnowledgeEvent({
          user_id: opts.user_id,
          name: KNOWLEDGE_EVENTS.BacklinkDiscovered,
          correlation_id: opts.correlation_id,
          payload: {
            source_note_id: r.source_note_id,
            target_kind: r.target_kind,
            target_id: r.target_id,
            relation: r.relation,
          },
        });
      }
    }
  }

  remove(relations: NoteRelation[]): void {
    for (const r of relations) {
      const key = relationKey(r);
      if (!this.byKey.delete(key)) continue;
      this.outgoing.get(r.source_note_id)?.delete(key);
      const targetKey = tk(r.target_kind, r.target_id);
      const bucket = this.incoming.get(targetKey);
      if (bucket) {
        bucket.delete(r.source_note_id);
        if (bucket.size === 0) this.incoming.delete(targetKey);
      }
    }
  }

  /** Incoming links to a target. Sorted most-recent first. */
  incomingFor(kind: NoteTargetKind, id: string): BacklinkEntry[] {
    const bucket = this.incoming.get(tk(kind, id));
    if (!bucket) return [];
    return [...bucket.values()].sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  }

  /** All outgoing relations from a note. */
  outgoingFor(noteId: string): NoteRelation[] {
    const keys = this.outgoing.get(noteId);
    if (!keys) return [];
    const out: NoteRelation[] = [];
    for (const k of keys) {
      const r = this.byKey.get(k);
      if (r) out.push(r);
    }
    return out;
  }

  /** Frequently-linked targets across the whole index. */
  frequent(limit = 10): Array<{ kind: NoteTargetKind; target_id: string; count: number }> {
    const out: Array<{ kind: NoteTargetKind; target_id: string; count: number }> = [];
    for (const [key, bucket] of this.incoming) {
      const [kind, target_id] = key.split(":") as [NoteTargetKind, string];
      let count = 0;
      for (const e of bucket.values()) count += e.count;
      out.push({ kind, target_id, count });
    }
    return out.sort((a, b) => b.count - a.count).slice(0, limit);
  }

  /** Recently-linked targets across the whole index. */
  recent(limit = 10): Array<{ kind: NoteTargetKind; target_id: string; updated_at: string }> {
    const out: Array<{ kind: NoteTargetKind; target_id: string; updated_at: string }> = [];
    for (const [key, bucket] of this.incoming) {
      const [kind, target_id] = key.split(":") as [NoteTargetKind, string];
      let latest = "";
      for (const e of bucket.values()) if (e.updated_at > latest) latest = e.updated_at;
      out.push({ kind, target_id, updated_at: latest });
    }
    return out.sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, limit);
  }

  reset(): void {
    this.incoming.clear();
    this.outgoing.clear();
    this.byKey.clear();
  }
}

export const backlinkIndex = new BacklinkIndex();
