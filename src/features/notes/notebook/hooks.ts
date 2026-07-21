import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { buildNotebook, type NotebookNote, type NotebookIndex } from "./derive";

export function useNotebook() {
  return useQuery<{ index: NotebookIndex; flashcardCount: number; quizCount: number }>({
    queryKey: ["notes", "notebook", "v1"],
    queryFn: async () => {
      const [notesRes, flashRes, quizRes] = await Promise.all([
        supabase
          .from("ai_notes")
          .select("id, title, content, subject, topic, tags, pinned, favorited, created_at, updated_at, last_opened_at")
          .order("updated_at", { ascending: false })
          .limit(500),
        supabase.from("ai_flashcards").select("id", { count: "exact", head: true }),
        supabase.from("ai_generated_quizzes").select("id", { count: "exact", head: true }),
      ]);
      if (notesRes.error) throw notesRes.error;
      const notes = (notesRes.data ?? []) as NotebookNote[];
      return {
        index: buildNotebook(notes),
        flashcardCount: flashRes.count ?? 0,
        quizCount: quizRes.count ?? 0,
      };
    },
    staleTime: 60_000,
  });
}
