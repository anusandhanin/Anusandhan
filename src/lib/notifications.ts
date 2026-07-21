import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/lib/auth";
import { kvSetAuto } from "@/lib/persistence/cloud-kv";

export type NotifKind =
  | "plan"
  | "flashcards-due"
  | "quiz-completed"
  | "note-generated"
  | "pdf-ready"
  | "mission";

export type Notification = {
  id: string;
  kind: NotifKind;
  title: string;
  body?: string;
  createdAt: string;
  to: string;
  read?: boolean;
  group: "today" | "earlier";
};

const READ_LS = "anusandhan.notif_read.v1";

function loadRead(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    return new Set<string>(JSON.parse(localStorage.getItem(READ_LS) || "[]"));
  } catch {
    return new Set();
  }
}
function saveRead(ids: Set<string>) {
  if (typeof window === "undefined") return;
  const arr = [...ids];
  localStorage.setItem(READ_LS, JSON.stringify(arr));
  kvSetAuto("notifications", "read_ids", arr);
}

function groupOf(iso: string): "today" | "earlier" {
  const today = new Date().toDateString();
  return new Date(iso).toDateString() === today ? "today" : "earlier";
}

async function safe<T>(fn: () => Promise<T | null>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

export function useNotifications(opts?: { enabled?: boolean }) {
  const { user } = useAuth();
  const uid = user?.id;
  const nowIso = new Date().toISOString();

  const query = useQuery({
    queryKey: ["notifications", uid],
    enabled: !!uid && (opts?.enabled ?? true),
    staleTime: 60_000,
    queryFn: async (): Promise<Notification[]> => {
      if (!uid) return [];
      const results: Notification[] = [];

      const [dueCount, quizzes, notes, pdfs, mission] = await Promise.all([
        safe(async () => {
          const { count } = await supabase
            .from("ai_flashcard_reviews")
            .select("*", { count: "exact", head: true })
            .eq("user_id", uid)
            .lte("next_review_at", nowIso);
          return count ?? 0;
        }),

        safe(async () => {
          const { data } = await supabase
            .from("ai_quiz_attempts")
            .select("id,quiz_id,score,completed_at,ai_generated_quizzes(title)")
            .eq("user_id", uid)
            .eq("status", "completed")
            .order("completed_at", { ascending: false })
            .limit(3);
          return data || [];
        }),

        safe(async () => {
          const { data } = await supabase
            .from("ai_notes")
            .select("id,title,created_at")
            .eq("user_id", uid)
            .order("created_at", { ascending: false })
            .limit(2);
          return data || [];
        }),

        safe(async () => {
          const { data } = await supabase
            .from("pdf_documents")
            .select("id,title,file_name,extraction_status,indexed_at,updated_at")
            .eq("user_id", uid)
            .eq("extraction_status", "completed")
            .order("updated_at", { ascending: false })
            .limit(2);
          return data || [];
        }),

        safe(async () => {
          const today = new Date().toISOString().slice(0, 10);
          const { data } = await supabase
            .from("daily_missions")
            .select("id,title,status,mission_date,updated_at")
            .eq("user_id", uid)
            .eq("mission_date", today)
            .maybeSingle();
          return data;
        }),
      ]);

      if (mission) {
        results.push({
          id: `plan-${mission.id}`,
          kind: "plan",
          title: mission.status === "completed" ? "Today's plan complete" : "Today's plan is ready",
          body: mission.title || undefined,
          createdAt: mission.updated_at,
          to: "/planner",
          group: "today",
        });
      }

      if (typeof dueCount === "number" && dueCount > 0) {
        results.push({
          id: `flash-due-${new Date().toDateString()}`,
          kind: "flashcards-due",
          title: `${dueCount} flashcard${dueCount === 1 ? "" : "s"} due`,
          body: "Tap to review now",
          createdAt: nowIso,
          to: "/ai/flashcards-studio?daily=1",
          group: "today",
        });
      }

      (quizzes || []).forEach((q: any) => {
        if (!q.completed_at) return;
        results.push({
          id: `quiz-${q.id}`,
          kind: "quiz-completed",
          title: `Quiz completed`,
          body: `${q.ai_generated_quizzes?.title || "Quiz"} · ${q.score ?? 0}%`,
          createdAt: q.completed_at,
          to: `/ai/quiz-studio?attempt=${q.id}`,
          group: groupOf(q.completed_at),
        });
      });

      (notes || []).forEach((n: any) => {
        results.push({
          id: `note-${n.id}`,
          kind: "note-generated",
          title: "Notebook generated",
          body: n.title,
          createdAt: n.created_at,
          to: `/notes/workspace?id=${n.id}`,
          group: groupOf(n.created_at),
        });
      });

      (pdfs || []).forEach((p: any) => {
        results.push({
          id: `pdf-${p.id}`,
          kind: "pdf-ready",
          title: "PDF indexing finished",
          body: p.title || p.file_name,
          createdAt: p.indexed_at || p.updated_at,
          to: `/ai/pdf?id=${p.id}`,
          group: groupOf(p.indexed_at || p.updated_at),
        });
      });

      const read = loadRead();
      return results
        .map((r) => ({ ...r, read: read.has(r.id) }))
        .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
    },
  });

  const items = query.data ?? [];
  const unread = useMemo(() => items.filter((i) => !i.read).length, [items]);

  return {
    items,
    unread,
    isLoading: query.isLoading,
    refetch: query.refetch,
    markAllRead: () => {
      const set = loadRead();
      items.forEach((i) => set.add(i.id));
      saveRead(set);
      query.refetch();
    },
    markRead: (id: string) => {
      const set = loadRead();
      set.add(id);
      saveRead(set);
      query.refetch();
    },
  };
}
