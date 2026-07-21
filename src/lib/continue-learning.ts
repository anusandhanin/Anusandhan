import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";

export type ContinueItem = {
  id: string;
  kind: "chat" | "note" | "pdf" | "quiz" | "flashcards" | "planner";
  title: string;
  subtitle?: string;
  to: string;
  updatedAt: string | null;
  icon: "chat" | "note" | "pdf" | "quiz" | "flashcards" | "planner";
};

/**
 * Reads the most recent user activity across modules and returns
 * one-click "resume where you left off" targets.
 *
 * Every query is best-effort; failures collapse to null so a broken
 * module never breaks the surface.
 */
export function useContinueLearning() {
  const { user } = useAuth();
  const uid = user?.id;

  return useQuery({
    queryKey: ["continue-learning", uid],
    enabled: !!uid,
    staleTime: 30_000,
    queryFn: async (): Promise<ContinueItem[]> => {
      if (!uid) return [];
      const today = new Date().toISOString().slice(0, 10);

      const [chat, note, pdf, quiz, flash, mission] = await Promise.all([
        safe(async () => {
          const { data } = await supabase
            .from("ai_tutor_sessions")
            .select("id,title,updated_at")
            .eq("user_id", uid)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data) return null;
          return {
            id: `chat-${data.id}`,
            kind: "chat" as const,
            title: data.title || "Raman chat",
            subtitle: "Resume conversation",
            to: `/ai/nova?session=${data.id}`,
            updatedAt: data.updated_at,
            icon: "chat" as const,
          };
        }),

        safe(async () => {
          const { data } = await supabase
            .from("ai_notes")
            .select("id,title,subject,updated_at,last_opened_at")
            .eq("user_id", uid)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data) return null;
          return {
            id: `note-${data.id}`,
            kind: "note" as const,
            title: data.title || "Untitled note",
            subtitle: data.subject || "Open notebook",
            to: `/notes/workspace?id=${data.id}`,
            updatedAt: data.updated_at,
            icon: "note" as const,
          };
        }),

        safe(async () => {
          const { data } = await supabase
            .from("pdf_reading_progress")
            .select("document_id,current_page,last_read_at,pdf_documents(title,file_name)")
            .eq("user_id", uid)
            .order("last_read_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data) return null;
          const doc: any = (data as any).pdf_documents ?? {};
          return {
            id: `pdf-${data.document_id}`,
            kind: "pdf" as const,
            title: doc.title || doc.file_name || "PDF",
            subtitle: `Page ${data.current_page ?? 1}`,
            to: `/ai/pdf?id=${data.document_id}&page=${data.current_page ?? 1}`,
            updatedAt: data.last_read_at,
            icon: "pdf" as const,
          };
        }),

        safe(async () => {
          const { data } = await supabase
            .from("ai_quiz_attempts")
            .select("id,quiz_id,status,updated_at,ai_generated_quizzes(title)")
            .eq("user_id", uid)
            .in("status", ["in_progress", "paused"])
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data) return null;
          const quizTitle = (data as any).ai_generated_quizzes?.title || "Quiz";
          return {
            id: `quiz-${data.id}`,
            kind: "quiz" as const,
            title: quizTitle,
            subtitle: "Continue quiz",
            to: `/ai/quiz-studio?attempt=${data.id}`,
            updatedAt: data.updated_at,
            icon: "quiz" as const,
          };
        }),

        safe(async () => {
          const { data } = await supabase
            .from("ai_flashcard_reviews")
            .select("deck_id,updated_at,ai_flashcard_decks(title)")
            .eq("user_id", uid)
            .order("updated_at", { ascending: false })
            .limit(1)
            .maybeSingle();
          if (!data) return null;
          const deckTitle = (data as any).ai_flashcard_decks?.title || "Deck";
          return {
            id: `flash-${data.deck_id}`,
            kind: "flashcards" as const,
            title: deckTitle,
            subtitle: "Continue reviewing",
            to: `/ai/flashcards-studio?deck=${data.deck_id}`,
            updatedAt: data.updated_at,
            icon: "flashcards" as const,
          };
        }),

        safe(async () => {
          const { data } = await supabase
            .from("daily_missions")
            .select("id,title,status,mission_date,updated_at")
            .eq("user_id", uid)
            .eq("mission_date", today)
            .maybeSingle();
          if (!data) return null;
          return {
            id: `plan-${data.id}`,
            kind: "planner" as const,
            title: data.title || "Today's plan",
            subtitle: data.status === "completed" ? "All done" : "Open today's plan",
            to: "/planner",
            updatedAt: data.updated_at,
            icon: "planner" as const,
          };
        }),
      ]);

      const all: (ContinueItem | null)[] = [chat, note, pdf, quiz, flash, mission];
      return all
        .filter((x): x is ContinueItem => x !== null)
        .sort((a, b) => (b.updatedAt ?? "").localeCompare(a.updatedAt ?? ""));
    },
  });
}

async function safe<T>(fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}
