import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Search, NotebookPen, Plus } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/notes")({
  head: () => ({ meta: [{ title: "Study Notes — Anusandhan" }] }),
  component: NotesPage,
});

function NotesPage() {
  const [q, setQ] = useState("");
  const { data = [] } = useQuery({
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
      <h1 className="font-heading text-3xl font-bold mb-2">Study notes</h1>
      <p className="text-muted-foreground mb-6">Crisp summaries you can revisit before exams.</p>

      <div className="relative mb-6">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search notes…"
          className="w-full pl-10 pr-4 py-3 bg-card border border-border rounded-2xl focus:outline-none focus:ring-2 focus:ring-ring"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-card border border-border rounded-3xl p-12 text-center">
          <NotebookPen className="size-10 text-muted-foreground mx-auto mb-3" />
          <p className="text-muted-foreground text-sm">No notes match. Try a different search.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {filtered.map((n) => (
            <article key={n.id} className="p-6 bg-card border border-border rounded-3xl">
              <h3 className="font-heading text-lg font-bold mb-2">{n.title}</h3>
              <p className="text-sm text-muted-foreground whitespace-pre-wrap line-clamp-6">{n.content}</p>
            </article>
          ))}
        </div>
      )}
    </AppShell>
  );
}
