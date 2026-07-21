// Classroom Reader — library index. Lists all notes grouped by subject so
// students can enter the immersive reading workspace. Additive; reuses the
// existing ai_notes table.

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { BookOpen, Clock } from "lucide-react";

import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { ContextualLoader, ContextualEmpty, SmartNextActions } from "@/components/learning";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";

type NoteRow = {
  id: string;
  title: string;
  subject: string | null;
  reading_time_minutes: number | null;
  updated_at: string | null;
  last_opened_at: string | null;
};

export const Route = createFileRoute("/_authenticated/read/")({
  head: () => ({
    meta: [
      { title: "Reader library — Classroom" },
      { name: "description", content: "Pick a note to open in the immersive Classroom reader." },
    ],
  }),
  component: ReaderIndex,
});

function ReaderIndex() {
  const { user } = useAuth();
  const uid = user?.id ?? "";

  const { data: notes = [], isLoading } = useQuery({
    queryKey: ["reader-index-notes", uid],
    enabled: !!uid,
    queryFn: async (): Promise<NoteRow[]> => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("id, title, subject, reading_time_minutes, updated_at, last_opened_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as NoteRow[];
    },
  });

  const recent = useMemo(
    () => notes.filter((n) => n.last_opened_at)
      .sort((a, b) => (b.last_opened_at ?? "").localeCompare(a.last_opened_at ?? ""))
      .slice(0, 4),
    [notes],
  );

  const grouped = useMemo(() => {
    const m = new Map<string, NoteRow[]>();
    for (const n of notes) {
      const key = n.subject?.trim() || "Unfiled";
      const arr = m.get(key) ?? [];
      arr.push(n);
      m.set(key, arr);
    }
    return Array.from(m.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [notes]);

  return (
    <AppShell>
      <PageCanvas>
      <PageShell>
        <PageHeader
          eyebrow="Classroom"
          title="Reader library"
          subtitle="Open any note in the distraction-free reading workspace."
        />

        {isLoading ? (
          <ContextualLoader preset="reader" />
        ) : notes.length === 0 ? (
          <ContextualEmpty
            icon={BookOpen}
            title="No notes yet"
            description="Generate your first note, then come back to read it in the distraction-free workspace."
            primary={{ label: "Open Notes", href: "/notes/workspace" }}
          />
        ) : (
          <>
            {recent.length > 0 && (
              <Section title="Continue reading">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {recent.map((n) => <NoteCard key={n.id} note={n} accent />)}
                </div>
              </Section>
            )}

            {grouped.map(([subject, items]) => (
              <Section key={subject} title={subject} action={<span className="text-xs text-muted-foreground">{items.length}</span>}>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {items.map((n) => <NoteCard key={n.id} note={n} />)}
                </div>
              </Section>
            ))}

            <SmartNextActions className="mt-4" heading="Ways to build on what you've been reading" />
          </>
        )}
      </PageShell>
          </PageCanvas>
    </AppShell>
  );
}

function NoteCard({ note, accent }: { note: NoteRow; accent?: boolean }) {
  return (
    <Link
      to="/read/$noteId"
      params={{ noteId: note.id }}
      className={
        "group block p-4 rounded-2xl border transition-colors " +
        (accent
          ? "border-brand/40 bg-brand/5 hover:bg-brand/10"
          : "border-border/60 bg-card hover:bg-muted/60")
      }
    >
      <div className="flex items-start gap-2">
        <BookOpen className="size-4 mt-0.5 text-muted-foreground group-hover:text-foreground" />
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm text-foreground truncate">{note.title || "Untitled"}</div>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {note.subject && <span>{note.subject}</span>}
            {note.reading_time_minutes ? (
              <span className="inline-flex items-center gap-1"><Clock className="size-3" />{note.reading_time_minutes} min</span>
            ) : null}
            {note.updated_at && <span>{new Date(note.updated_at).toLocaleDateString()}</span>}
          </div>
        </div>
      </div>
    </Link>
  );
}
