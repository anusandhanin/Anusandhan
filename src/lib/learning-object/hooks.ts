/**
 * React hooks that assemble a LearningObject from existing tables.
 * Additive — reads only, no schema changes.
 */
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { fromNote, type NoteRowLike, type RepresentationCounts } from "./adapter";
import type { LearningObject, RepresentationKind } from "./types";
import { REPRESENTATIONS } from "./registry";

const STALE = 60_000;

async function safeCount(promise: PromiseLike<{ count?: number | null }>): Promise<number> {
  try {
    const r = await promise;
    return r?.count ?? 0;
  } catch { return 0; }
}

async function fetchCounts(noteId: string): Promise<RepresentationCounts> {
  // We deliberately probe tables by column names that MAY not exist in
  // every workspace. Any failure resolves to 0 (representation missing)
  // and the UI offers Generate Now.
  const anySb = supabase as unknown as {
    from: (t: string) => {
      select: (c: string, o: { count: "exact"; head: true }) => {
        eq: (col: string, val: string) => PromiseLike<{ count?: number | null }>;
      };
    };
  };
  const [fc, qz, mm, ig] = await Promise.all([
    safeCount(anySb.from("ai_flashcards").select("id", { count: "exact", head: true }).eq("source_id", noteId)),
    safeCount(anySb.from("ai_generated_quizzes").select("id", { count: "exact", head: true }).eq("source_id", noteId)),
    safeCount(anySb.from("ai_mind_maps").select("id", { count: "exact", head: true }).eq("note_id", noteId)),
    safeCount(anySb.from("ai_infographics").select("id", { count: "exact", head: true }).eq("note_id", noteId)),
  ]);
  return { flashcards: fc, quiz: qz, mindmap: mm, infographic: ig };
}

/**
 * Resolve where a representation should open when we're anchored to a
 * note. Falls back to standalone studios when the note tab doesn't
 * apply (e.g. PYQs).
 */
function resolveHrefForNote(noteId: string) {
  return (kind: RepresentationKind): string | undefined => {
    const spec = REPRESENTATIONS[kind];
    if (spec.tab) return `/notes/${noteId}?tab=${spec.tab}`;
    return spec.route;
  };
}

export function useLearningObject(noteId: string | undefined): {
  data: LearningObject | null;
  isLoading: boolean;
  isError: boolean;
} {
  const q = useQuery({
    queryKey: ["learning-object", noteId],
    enabled: Boolean(noteId),
    staleTime: STALE,
    queryFn: async (): Promise<LearningObject | null> => {
      if (!noteId) return null;
      const { data: note, error } = await supabase
        .from("ai_notes")
        .select("id, title, content, subject, topic, tags, reading_time_minutes, created_at, updated_at, last_opened_at")
        .eq("id", noteId)
        .maybeSingle();
      if (error || !note) return null;
      const counts = await fetchCounts(noteId).catch(() => ({} as RepresentationCounts));
      const resolver = resolveHrefForNote(noteId);
      return fromNote(note as NoteRowLike, counts, (k) => resolver(k));
    },
  });

  return { data: q.data ?? null, isLoading: q.isLoading, isError: q.isError };
}

/**
 * Build a lightweight LearningObject from an in-memory note row —
 * useful when the caller already has the row and doesn't want a fetch.
 */
export function useLearningObjectFromRow(
  note: NoteRowLike | null | undefined,
  counts: RepresentationCounts = {},
): LearningObject | null {
  return useMemo(() => {
    if (!note) return null;
    const resolver = resolveHrefForNote(note.id);
    return fromNote(note, counts, (k) => resolver(k));
  }, [note, counts]);
}
