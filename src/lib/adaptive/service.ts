/**
 * Adaptive Learning Service — the single entry point the UI uses.
 *
 * Reads concept_memory rows (RLS-scoped to the current user), joins them
 * against learning_objects for titles/subject/chapter, and returns
 * fully-explainable MasteryProfiles and a prioritized Today's Focus list.
 *
 * Caching is in-memory only (TTL) — invalidate on learning events.
 */

import { supabase } from "@/integrations/supabase/client";
import {
  computeMastery, priorityScore, estimatedMinutes,
  type MasteryProfile, type MasterySignals, type RiskBucket,
} from "./mastery";

const CACHE_TTL_MS = 30_000;

type ConceptMemoryRow = {
  concept_id: string;
  mastery_score: number | null;
  quiz_accuracy: number | null;
  flashcard_confidence: number | null;
  revision_count: number;
  raman_interactions: number;
  last_studied_at: string | null;
};

type LearningObjectRow = {
  id: string;
  kind: string;
  title: string;
  subject: string | null;
  chapter: string | null;
  metadata: Record<string, unknown> | null;
  updated_at: string;
};

export type FocusItem = {
  conceptId: string;             // learning_objects.id
  title: string;
  subject: string | null;
  chapter: string | null;
  profile: MasteryProfile;
  minutesEstimate: number;
  reason: string;
  linkTo: `/concepts/${string}`;
};

/* ────────── User + cache ────────── */

let cachedUserId: string | null | undefined;
async function currentUserId(): Promise<string | null> {
  if (cachedUserId !== undefined) return cachedUserId;
  const { data } = await supabase.auth.getUser();
  cachedUserId = data.user?.id ?? null;
  return cachedUserId;
}
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange(() => {
    cachedUserId = undefined;
    conceptCache.clear();
    focusCache = null;
  });
}

const conceptCache = new Map<string, { ts: number; profile: MasteryProfile }>();
let focusCache: { ts: number; items: FocusItem[] } | null = null;

/* ────────── Public API ────────── */

export function invalidateAdaptiveCache(conceptId?: string) {
  focusCache = null;
  if (conceptId) conceptCache.delete(conceptId);
  else conceptCache.clear();
}

export async function getConceptMastery(conceptId: string): Promise<MasteryProfile> {
  const hit = conceptCache.get(conceptId);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return hit.profile;
  const userId = await currentUserId();
  if (!userId) return emptyProfile();
  const row = await fetchMemoryRow(userId, conceptId);
  const profile = computeMastery(rowToSignals(row));
  conceptCache.set(conceptId, { ts: Date.now(), profile });
  return profile;
}

export async function getTodayFocus(limit = 5): Promise<FocusItem[]> {
  if (focusCache && Date.now() - focusCache.ts < CACHE_TTL_MS) {
    return focusCache.items.slice(0, limit);
  }
  const userId = await currentUserId();
  if (!userId) return [];

  // Pull the user's tracked concepts.
  const { data: mem } = await supabase
    .from("concept_memory")
    .select("concept_id, mastery_score, quiz_accuracy, flashcard_confidence, revision_count, raman_interactions, last_studied_at")
    .eq("user_id", userId)
    .limit(120);

  const memRows = (mem ?? []) as ConceptMemoryRow[];
  const conceptIds = memRows.map((m) => m.concept_id);

  // Fall back to any concept LearningObjects the user has, even without memory rows.
  const { data: objs } = await supabase
    .from("learning_objects")
    .select("id, kind, title, subject, chapter, metadata, updated_at")
    .eq("user_id", userId)
    .eq("kind", "concept")
    .order("updated_at", { ascending: false })
    .limit(60);

  const objRows = (objs ?? []) as LearningObjectRow[];
  const byId = new Map(objRows.map((o) => [o.id, o]));
  // Also merge concepts referenced by concept_memory but not yet in objRows.
  if (conceptIds.length) {
    const missing = conceptIds.filter((id) => !byId.has(id));
    if (missing.length) {
      const { data: extra } = await supabase
        .from("learning_objects")
        .select("id, kind, title, subject, chapter, metadata, updated_at")
        .in("id", missing);
      for (const o of (extra ?? []) as LearningObjectRow[]) byId.set(o.id, o);
    }
  }

  const memByConcept = new Map(memRows.map((m) => [m.concept_id, m]));

  const items: FocusItem[] = [];
  for (const obj of byId.values()) {
    if (obj.kind !== "concept") continue;
    const row = memByConcept.get(obj.id);
    const profile = computeMastery(rowToSignals(row));
    // Skip already-fresh concepts unless the user has nothing else.
    const importance = readImportance(obj.metadata);
    items.push({
      conceptId: obj.id,
      title: obj.title,
      subject: obj.subject,
      chapter: obj.chapter,
      profile,
      minutesEstimate: estimatedMinutes(profile, readBaselineMinutes(obj.metadata)),
      reason: profile.reason,
      linkTo: `/concepts/${obj.id}` as const,
    });
    conceptCache.set(obj.id, { ts: Date.now(), profile });
  }

  // Rank: forgetting-risk first, then mastery gap, then importance.
  const ranked = items
    .map((it) => ({ it, score: priorityScore(it.profile, readImportance(byId.get(it.conceptId)?.metadata ?? null)) }))
    .sort((a, b) => b.score - a.score)
    .map(({ it }) => it);

  // If everything is Fresh, keep a small "stay-warm" list; else drop Fresh.
  const nonFresh = ranked.filter((r) => r.profile.risk !== "fresh");
  const finalList = (nonFresh.length ? nonFresh : ranked).slice(0, Math.max(limit, 5));

  focusCache = { ts: Date.now(), items: finalList };
  return finalList.slice(0, limit);
}

/* ────────── Internals ────────── */

async function fetchMemoryRow(userId: string, conceptId: string): Promise<ConceptMemoryRow | null> {
  const { data } = await supabase
    .from("concept_memory")
    .select("concept_id, mastery_score, quiz_accuracy, flashcard_confidence, revision_count, raman_interactions, last_studied_at")
    .eq("user_id", userId).eq("concept_id", conceptId)
    .maybeSingle();
  return (data as ConceptMemoryRow | null) ?? null;
}

function rowToSignals(row: ConceptMemoryRow | null | undefined): MasterySignals {
  return {
    masteryScore:         row?.mastery_score        ?? null,
    quizAccuracy:         row?.quiz_accuracy        ?? null,
    flashcardConfidence:  row?.flashcard_confidence ?? null,
    revisionCount:        row?.revision_count       ?? 0,
    ramanInteractions:    row?.raman_interactions   ?? 0,
    lastStudiedAt:        row?.last_studied_at      ?? null,
  };
}

function emptyProfile(): MasteryProfile {
  return computeMastery(rowToSignals(null));
}

function readImportance(meta: Record<string, unknown> | null | undefined): number {
  const v = meta?.importance;
  if (typeof v === "number" && v >= 0 && v <= 1) return v;
  return 0.5;
}

function readBaselineMinutes(meta: Record<string, unknown> | null | undefined): number {
  const v = meta?.est_minutes;
  if (typeof v === "number" && v > 0 && v < 120) return v;
  return 15;
}

export type { MasteryProfile, RiskBucket };
