/**
 * Learning Memory — Supabase-backed repository.
 *
 * Thin, typed CRUD over `learning_objects`, `learning_edges` and
 * `concept_memory`. RLS scopes every query to `auth.uid()`; the client is
 * the signed-in browser session, so no service key is used here.
 *
 * The `LearningMemoryProvider` interface makes it possible to swap this
 * repository for a Mock adapter in tests or offline demos without touching
 * the UI.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  LEARNING_OBJECT_KINDS, RELATION_TYPES,
  type LearningObject, type LearningObjectKind, type LearningObjectRef,
  type LearningEdge, type RelationType,
} from "./relationships";

type ObjectRow = {
  id: string; user_id: string; kind: string; external_id: string | null;
  title: string; subject: string | null; chapter: string | null;
  metadata: Record<string, unknown> | null;
  created_at: string; updated_at: string;
};

type EdgeRow = {
  id: string; user_id: string; source_id: string; target_id: string;
  relation_type: string; metadata: Record<string, unknown> | null;
  created_at: string;
};

function toObject(row: ObjectRow): LearningObject {
  return {
    id: row.id,
    userId: row.user_id,
    kind: (LEARNING_OBJECT_KINDS as readonly string[]).includes(row.kind)
      ? (row.kind as LearningObjectKind)
      : "concept",
    externalId: row.external_id,
    title: row.title,
    subject: row.subject,
    chapter: row.chapter,
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toEdge(row: EdgeRow): LearningEdge {
  return {
    id: row.id,
    userId: row.user_id,
    sourceId: row.source_id,
    targetId: row.target_id,
    relationType: (RELATION_TYPES as readonly string[]).includes(row.relation_type)
      ? (row.relation_type as RelationType)
      : "related_to",
    metadata: row.metadata ?? {},
    createdAt: row.created_at,
  };
}

/* ────────── Provider interface ────────── */

export interface LearningMemoryProvider {
  upsertObject(userId: string, ref: LearningObjectRef): Promise<LearningObject>;
  getObjectById(id: string): Promise<LearningObject | null>;
  findObject(userId: string, kind: LearningObjectKind, externalId: string): Promise<LearningObject | null>;
  listObjectsByChapter(userId: string, chapter: string): Promise<LearningObject[]>;
  listAllObjects(userId: string, limit?: number): Promise<LearningObject[]>;
  listAllEdges(userId: string, limit?: number): Promise<LearningEdge[]>;
  linkObjects(userId: string, sourceId: string, targetId: string, relationType: RelationType, metadata?: Record<string, unknown>): Promise<LearningEdge>;
  outgoingEdges(userId: string, sourceId: string): Promise<LearningEdge[]>;
  incomingEdges(userId: string, targetId: string): Promise<LearningEdge[]>;
  neighborObjects(userId: string, objectId: string): Promise<LearningObject[]>;
  searchObjects(userId: string, query: string, limit?: number): Promise<LearningObject[]>;
}

/* ────────── Supabase implementation ────────── */

export const supabaseProvider: LearningMemoryProvider = {
  async upsertObject(userId, ref) {
    // Two-step to make the returning row deterministic across insert/update.
    const existing = await this.findObject(userId, ref.kind, ref.externalId);
    if (existing) {
      const changed =
        existing.title !== ref.title ||
        (ref.subject ?? null) !== existing.subject ||
        (ref.chapter ?? null) !== existing.chapter;
      if (!changed && !ref.metadata) return existing;
      const { data, error } = await supabase
        .from("learning_objects")
        .update({
          title: ref.title,
          subject: ref.subject ?? null,
          chapter: ref.chapter ?? null,
          metadata: { ...(existing.metadata ?? {}), ...(ref.metadata ?? {}) } as never,
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (error) throw error;
      return toObject(data as ObjectRow);
    }
    const { data, error } = await supabase
      .from("learning_objects")
      .insert({
        user_id: userId,
        kind: ref.kind,
        external_id: ref.externalId,
        title: ref.title,
        subject: ref.subject ?? null,
        chapter: ref.chapter ?? null,
        metadata: (ref.metadata ?? {}) as never,
      })
      .select("*")
      .single();
    if (error) throw error;
    return toObject(data as ObjectRow);
  },

  async getObjectById(id) {
    const { data, error } = await supabase
      .from("learning_objects").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? toObject(data as ObjectRow) : null;
  },

  async findObject(userId, kind, externalId) {
    const { data, error } = await supabase
      .from("learning_objects")
      .select("*")
      .eq("user_id", userId).eq("kind", kind).eq("external_id", externalId)
      .maybeSingle();
    if (error) throw error;
    return data ? toObject(data as ObjectRow) : null;
  },

  async listObjectsByChapter(userId, chapter) {
    const { data, error } = await supabase
      .from("learning_objects")
      .select("*")
      .eq("user_id", userId).eq("chapter", chapter)
      .order("updated_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data as ObjectRow[]).map(toObject);
  },

  async listAllObjects(userId, limit = 1000) {
    const { data, error } = await supabase
      .from("learning_objects")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as ObjectRow[]).map(toObject);
  },

  async listAllEdges(userId, limit = 5000) {
    const { data, error } = await supabase
      .from("learning_edges")
      .select("*")
      .eq("user_id", userId)
      .limit(limit);
    if (error) throw error;
    return (data as EdgeRow[]).map(toEdge);
  },

  async linkObjects(userId, sourceId, targetId, relationType, metadata) {
    if (sourceId === targetId) throw new Error("Cannot link an object to itself.");
    // Upsert semantics on the unique (user, source, target, relation) triple.
    const { data, error } = await supabase
      .from("learning_edges")
      .upsert(
        { user_id: userId, source_id: sourceId, target_id: targetId, relation_type: relationType, metadata: (metadata ?? {}) as never },
        { onConflict: "user_id,source_id,target_id,relation_type", ignoreDuplicates: false },
      )
      .select("*")
      .single();
    if (error) throw error;
    return toEdge(data as EdgeRow);
  },

  async outgoingEdges(userId, sourceId) {
    const { data, error } = await supabase
      .from("learning_edges").select("*")
      .eq("user_id", userId).eq("source_id", sourceId);
    if (error) throw error;
    return (data as EdgeRow[]).map(toEdge);
  },

  async incomingEdges(userId, targetId) {
    const { data, error } = await supabase
      .from("learning_edges").select("*")
      .eq("user_id", userId).eq("target_id", targetId);
    if (error) throw error;
    return (data as EdgeRow[]).map(toEdge);
  },

  async neighborObjects(userId, objectId) {
    const [outs, ins] = await Promise.all([
      this.outgoingEdges(userId, objectId),
      this.incomingEdges(userId, objectId),
    ]);
    const ids = Array.from(new Set([
      ...outs.map((e) => e.targetId),
      ...ins.map((e) => e.sourceId),
    ])).filter((x) => x !== objectId);
    if (!ids.length) return [];
    const { data, error } = await supabase
      .from("learning_objects").select("*").in("id", ids);
    if (error) throw error;
    return (data as ObjectRow[]).map(toObject);
  },

  async searchObjects(userId, query, limit = 30) {
    const q = query.trim();
    if (!q) return [];
    // Postgres ilike with escaped % / _ for safety.
    const safe = q.replace(/[\\%_]/g, (m) => `\\${m}`);
    const { data, error } = await supabase
      .from("learning_objects")
      .select("*")
      .eq("user_id", userId)
      .ilike("title", `%${safe}%`)
      .order("updated_at", { ascending: false })
      .limit(limit);
    if (error) throw error;
    return (data as ObjectRow[]).map(toObject);
  },
};
