/**
 * Learning Memory — high-level service used by the UI.
 *
 * Wraps a `LearningMemoryProvider` with:
 *   • auth-scoped calls (auto-reads current user id)
 *   • an in-memory + localStorage offline write queue that flushes when
 *     connectivity returns
 *   • a tiny relationship-lookup cache so switching tabs doesn't refetch
 *
 * UI code should ONLY talk to this service — never to the Supabase client
 * or repository directly.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  supabaseProvider, type LearningMemoryProvider,
} from "./repository";
import {
  EMPTY_BUNDLE, type LearningObject, type LearningObjectRef,
  type RelatedBundle, type RelationType,
} from "./relationships";

export type ConceptMemory = {
  conceptId: string;
  lastStudiedAt: string | null;
  revisionCount: number;
  masteryScore: number | null;
  quizAccuracy: number | null;
  flashcardConfidence: number | null;
  ramanInteractions: number;
};

const QUEUE_KEY = "anusandhan.learning-memory.queue.v1";
const CACHE_TTL_MS = 60_000;

type QueuedOp =
  | { kind: "upsert"; ref: LearningObjectRef; ts: number }
  | { kind: "link"; sourceRef: LearningObjectRef; targetRef: LearningObjectRef; relation: RelationType; metadata?: Record<string, unknown>; ts: number };

/* ────────── Queue persistence ────────── */

function loadQueue(): QueuedOp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedOp[]) : [];
  } catch { return []; }
}
function saveQueue(ops: QueuedOp[]) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(QUEUE_KEY, JSON.stringify(ops.slice(-200))); } catch { /* ignore */ }
}

/* ────────── Service ────────── */

class LearningMemoryService {
  private provider: LearningMemoryProvider;
  private userIdPromise: Promise<string | null> | null = null;
  private queue: QueuedOp[] = loadQueue();
  private flushing = false;
  private bundleCache = new Map<string, { ts: number; bundle: RelatedBundle }>();

  constructor(provider: LearningMemoryProvider) {
    this.provider = provider;
    if (typeof window !== "undefined") {
      window.addEventListener("online", () => { void this.flush(); });
      supabase.auth.onAuthStateChange(() => {
        this.userIdPromise = null;
        this.bundleCache.clear();
        void this.flush();
      });
    }
  }

  setProvider(p: LearningMemoryProvider) { this.provider = p; this.bundleCache.clear(); }

  private async currentUserId(): Promise<string | null> {
    if (!this.userIdPromise) {
      this.userIdPromise = supabase.auth.getUser().then(({ data }) => data.user?.id ?? null);
    }
    return this.userIdPromise;
  }

  private isOnline() {
    return typeof navigator === "undefined" || navigator.onLine !== false;
  }

  private enqueue(op: QueuedOp) {
    this.queue.push(op); saveQueue(this.queue);
  }

  /* ─── Upsert an object (idempotent) ─── */
  async recordObject(ref: LearningObjectRef): Promise<LearningObject | null> {
    const userId = await this.currentUserId();
    if (!userId) return null;
    if (!this.isOnline()) {
      this.enqueue({ kind: "upsert", ref, ts: Date.now() });
      return null;
    }
    try {
      return await this.provider.upsertObject(userId, ref);
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[learning-memory] recordObject failed, queued", err);
      this.enqueue({ kind: "upsert", ref, ts: Date.now() });
      return null;
    }
  }

  /* ─── Link two objects (creates them if missing) ─── */
  async link(sourceRef: LearningObjectRef, targetRef: LearningObjectRef, relation: RelationType, metadata?: Record<string, unknown>) {
    const userId = await this.currentUserId();
    if (!userId) return null;
    if (!this.isOnline()) {
      this.enqueue({ kind: "link", sourceRef, targetRef, relation, metadata, ts: Date.now() });
      return null;
    }
    try {
      const [src, tgt] = await Promise.all([
        this.provider.upsertObject(userId, sourceRef),
        this.provider.upsertObject(userId, targetRef),
      ]);
      const edge = await this.provider.linkObjects(userId, src.id, tgt.id, relation, metadata);
      this.bundleCache.delete(src.id);
      this.bundleCache.delete(tgt.id);
      return edge;
    } catch (err) {
      if (import.meta.env.DEV) console.warn("[learning-memory] link failed, queued", err);
      this.enqueue({ kind: "link", sourceRef, targetRef, relation, metadata, ts: Date.now() });
      return null;
    }
  }

  /* ─── Read: object by (kind, externalId) ─── */
  async findObject(kind: LearningObjectRef["kind"], externalId: string): Promise<LearningObject | null> {
    const userId = await this.currentUserId();
    if (!userId) return null;
    try { return await this.provider.findObject(userId, kind, externalId); }
    catch { return null; }
  }

  /* ─── Read: object by uuid ─── */
  async getObject(id: string): Promise<LearningObject | null> {
    try { return await this.provider.getObjectById(id); }
    catch { return null; }
  }

  /* ─── Read: concept mastery placeholder row ─── */
  async getConceptMemory(conceptId: string): Promise<ConceptMemory | null> {
    const userId = await this.currentUserId();
    if (!userId) return null;
    try {
      const { data, error } = await supabase
        .from("concept_memory")
        .select("*")
        .eq("user_id", userId).eq("concept_id", conceptId)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      return {
        conceptId: data.concept_id,
        lastStudiedAt: data.last_studied_at,
        revisionCount: data.revision_count,
        masteryScore: data.mastery_score,
        quizAccuracy: data.quiz_accuracy,
        flashcardConfidence: data.flashcard_confidence,
        ramanInteractions: data.raman_interactions,
      };
    } catch { return null; }
  }

  /* ─── Search across all learning objects (title ilike) ─── */
  async search(query: string, limit = 30): Promise<LearningObject[]> {
    const userId = await this.currentUserId();
    if (!userId) return [];
    try { return await this.provider.searchObjects(userId, query, limit); }
    catch { return []; }
  }

  /* ─── Read: full graph snapshot (bounded) ─── */
  async loadGraph(opts?: { objectLimit?: number; edgeLimit?: number }): Promise<{ objects: LearningObject[]; edges: import("./relationships").LearningEdge[] }> {
    const userId = await this.currentUserId();
    if (!userId) return { objects: [], edges: [] };
    try {
      const [objects, edges] = await Promise.all([
        this.provider.listAllObjects(userId, opts?.objectLimit ?? 800),
        this.provider.listAllEdges(userId, opts?.edgeLimit ?? 4000),
      ]);
      return { objects, edges };
    } catch { return { objects: [], edges: [] }; }
  }

  /* ─── Read: everything for a chapter, bundled ─── */
  async listByChapter(chapter: string): Promise<LearningObject[]> {
    const userId = await this.currentUserId();
    if (!userId) return [];
    try { return await this.provider.listObjectsByChapter(userId, chapter); }
    catch { return []; }
  }

  /* ─── Read: related bundle for one object (cached) ─── */
  async getRelatedBundle(objectId: string): Promise<RelatedBundle> {
    const userId = await this.currentUserId();
    if (!userId) return EMPTY_BUNDLE;
    const cached = this.bundleCache.get(objectId);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) return cached.bundle;
    try {
      const neighbors = await this.provider.neighborObjects(userId, objectId);
      const bundle = groupIntoBundle(neighbors);
      this.bundleCache.set(objectId, { ts: Date.now(), bundle });
      return bundle;
    } catch { return EMPTY_BUNDLE; }
  }

  invalidate(objectId?: string) {
    if (objectId) this.bundleCache.delete(objectId);
    else this.bundleCache.clear();
  }

  /* ─── Flush the offline queue ─── */
  async flush() {
    if (this.flushing || !this.isOnline()) return;
    const userId = await this.currentUserId();
    if (!userId || !this.queue.length) return;
    this.flushing = true;
    try {
      const pending = [...this.queue];
      const remaining: QueuedOp[] = [];
      for (const op of pending) {
        try {
          if (op.kind === "upsert") {
            await this.provider.upsertObject(userId, op.ref);
          } else {
            const [src, tgt] = await Promise.all([
              this.provider.upsertObject(userId, op.sourceRef),
              this.provider.upsertObject(userId, op.targetRef),
            ]);
            await this.provider.linkObjects(userId, src.id, tgt.id, op.relation, op.metadata);
          }
        } catch (err) {
          if (import.meta.env.DEV) console.warn("[learning-memory] flush op failed, keeping", err);
          remaining.push(op);
        }
      }
      this.queue = remaining;
      saveQueue(this.queue);
      this.bundleCache.clear();
    } finally {
      this.flushing = false;
    }
  }
}

function groupIntoBundle(objs: LearningObject[]): RelatedBundle {
  const bundle: RelatedBundle = {
    notes: [], flashcards: [], quizzes: [], mindmapNodes: [],
    pdfSections: [], ramanConversations: [], pyqs: [], concepts: [], other: [],
  };
  for (const o of objs) {
    switch (o.kind) {
      case "note":                  bundle.notes.push(o); break;
      case "flashcard":
      case "flashcard_deck":        bundle.flashcards.push(o); break;
      case "quiz":
      case "quiz_question":
      case "quiz_attempt":          bundle.quizzes.push(o); break;
      case "mindmap":
      case "mindmap_node":          bundle.mindmapNodes.push(o); break;
      case "pdf":
      case "pdf_section":
      case "pdf_highlight":         bundle.pdfSections.push(o); break;
      case "raman_conversation":    bundle.ramanConversations.push(o); break;
      case "pyq":                   bundle.pyqs.push(o); break;
      case "concept":               bundle.concepts.push(o); break;
      default:                      bundle.other.push(o);
    }
  }
  return bundle;
}

export const learningMemory = new LearningMemoryService(supabaseProvider);
