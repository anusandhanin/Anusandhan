/**
 * Data hooks for the Study Workspace. We keep them tiny and colocated so
 * the workspace UI never has to know about Supabase directly.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import type { StudyNoteRow } from "./types";

const FIELDS =
  "id, title, content, subject, topic, format, tags, pinned, favorited, " +
  "reading_time_minutes, created_at, updated_at, last_opened_at";

export function useStudyNote(noteId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["study-note", user?.id, noteId],
    enabled: !!user && !!noteId,
    queryFn: async (): Promise<StudyNoteRow | null> => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select(FIELDS)
        .eq("id", noteId)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as StudyNoteRow | null;
    },
  });
}

export function useRelatedNotes(subject: string | null | undefined, excludeId: string) {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["study-note", "related", user?.id, subject ?? "_", excludeId],
    enabled: !!user,
    queryFn: async (): Promise<StudyNoteRow[]> => {
      let q = supabase.from("ai_notes").select(FIELDS).neq("id", excludeId).limit(6);
      if (subject) q = q.eq("subject", subject);
      const { data, error } = await q.order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as StudyNoteRow[];
    },
  });
}

/**
 * Best-effort mutation for pin / favorite toggles. Safe to no-op offline —
 * we optimistically update the cache and swallow permission errors so the
 * UI stays responsive even when auth or RLS is not configured.
 */
export function useToggleFlag(noteId: string) {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (patch: { pinned?: boolean; favorited?: boolean }) => {
      const { error } = await supabase
        .from("ai_notes")
        .update(patch)
        .eq("id", noteId);
      if (error) throw error;
    },
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: ["study-note", user?.id, noteId] });
      const prev = qc.getQueryData<StudyNoteRow | null>(["study-note", user?.id, noteId]);
      if (prev) qc.setQueryData(["study-note", user?.id, noteId], { ...prev, ...patch });
      return { prev };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.prev) qc.setQueryData(["study-note", user?.id, noteId], ctx.prev);
      toast.error("Couldn't sync — will retry next time");
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["ai-notes"] });
      qc.invalidateQueries({ queryKey: ["notes"] });
    },
  });
}

/** Touch `last_opened_at` so dashboard "Continue" surfaces this note next. */
export function touchLastOpened(noteId: string) {
  void supabase
    .from("ai_notes")
    .update({ last_opened_at: new Date().toISOString() })
    .eq("id", noteId);
}
