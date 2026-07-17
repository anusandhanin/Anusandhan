import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, NotebookPen, Plus, Sparkles } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { ErrorState, SkeletonGrid } from "@/components/ui/state";
import { PageCanvas, PageHero, PrimaryButton, EmptyState } from "@/components/canvas";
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
      <PageCanvas>
        <FloatingFocusButton module="notes" />
        <PageHero
          eyebrow="Notebook"
          title="Study notes"
          description="Crisp summaries you can revisit before exams."
          primary={
            <PrimaryButton to="/ai/notes">
              <Plus className="size-4" aria-hidden /> New note
            </PrimaryButton>
          }
        />

        <div className="relative mt-8 mb-8">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-4 text-canvas-ink/40" aria-hidden />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…"
            aria-label="Search notes"
            className="w-full pl-11 pr-4 py-3 bg-canvas-bg-alt/60 rounded-full text-canvas-ink placeholder:text-canvas-ink/40 focus:outline-none focus:bg-canvas-bg-alt"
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
            title={q ? "No notes match that search" : "Your notebook is empty"}
            description={
              q
                ? "Try a different keyword, or generate a new AI note from a chapter you're studying."
                : "Generate your first AI note from any chapter — Raman condenses it into an exam-ready summary."
            }
            action={
              <PrimaryButton to="/ai/notes">
                <Sparkles className="size-4" aria-hidden /> Generate a note
              </PrimaryButton>
            }
          />
        ) : (
          <div className="grid sm:grid-cols-2 gap-4">
            {filtered.map((n, i) => (
              <Link
                key={n.id}
                to="/ai/notes"
                style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}
                className="animate-fade-up motion-reduce:animate-none block p-6 bg-canvas-bg-alt/50 hover:bg-canvas-bg-alt rounded-[24px] transition"
              >
                <h3 className="font-heading text-lg font-semibold mb-2 text-canvas-ink">{n.title}</h3>
                <p className="text-sm text-canvas-ink/65 whitespace-pre-wrap line-clamp-6">{n.content}</p>
              </Link>
            ))}
          </div>
        )}
        {/* silence unused import */}
        <span className="sr-only"><NotebookPen /></span>
      </PageCanvas>
    </AppShell>
  );
}
