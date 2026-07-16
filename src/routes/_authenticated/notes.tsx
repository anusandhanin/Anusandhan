import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, NotebookPen, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { EmptyState, ErrorState, SkeletonGrid } from "@/components/ui/state";

import { FloatingFocusButton } from "@/lib/focus-mode";
export const Route = createFileRoute("/_authenticated/notes")({
  head: () => ({ meta: [{ title: "Study Notes — Anusandhan" }] }),
  component: NotesPage,
});

function NotesPage() {
  const [q, setQ] = useState("");
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["notes"],
    queryFn: async () => {
      const { data, error } = await supabase.from("study_notes").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const filtered = data.filter((n) => !q || n.title.toLowerCase().includes(q.toLowerCase()) || n.content.toLowerCase().includes(q.toLowerCase()));

  return (
    <AppShell>
      <FloatingFocusButton module="notes" />
      <div className="flex items-start justify-between gap-4 mb-6">
        <div>
          <h1 className="font-heading text-3xl font-bold mb-2">Study notes</h1>
          <p className="text-muted-foreground">Crisp summaries you can revisit before exams.</p>
        </div>
        <Link
          to="/ai/notes"
          className="press inline-flex items-center gap-1.5 h-11 px-4 rounded-full bg-brand text-brand-foreground text-sm font-semibold shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Plus className="size-4" aria-hidden /> New note
        </Link>
      </div>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…"
          aria-label="Search notes"
          className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {isLoading ? (
        <SkeletonGrid count={4} className="sm:grid-cols-2 lg:grid-cols-2" />
      ) : isError ? (
        <ErrorState
          title="We couldn't load your notes"
          description="Check your connection and try again — nothing was lost."
          onRetry={() => refetch()}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title={q ? "No notes match that search" : "Your notebook is empty"}
          description={
            q
              ? "Try a different keyword, or generate a new AI note from a chapter you're studying."
              : "Generate your first AI note from any chapter or PYQ — Raman condenses it into an exam-ready summary."
          }
          action={
            <Link
              to="/ai/notes"
              className="press inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Sparkles className="size-4" aria-hidden /> Generate a note
            </Link>
          }
        />
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filtered.map((n, i) => (
            <Link
              key={n.id}
              to="/ai/notes"
              style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
              className="press animate-fade-up motion-reduce:animate-none block p-6 bg-card border border-border rounded-3xl hover:border-foreground/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <h3 className="font-heading text-lg font-bold mb-2">{n.title}</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-6">{n.content}</p>
            </Link>
          ))}
        </div>
      )}
    </AppShell>
  );
}
