import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Download, Loader2, Sparkles, AlertTriangle } from "lucide-react";
import { SkeletonHero, SkeletonList } from "@/components/ui/skeletons/premium";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { MarkdownView } from "@/components/ai/markdown-view";
import type { RevisionSection } from "@/lib/pdf";
import { toast } from "sonner";
import { Component, type ReactNode } from "react";

export const Route = createFileRoute("/_authenticated/revision-pack/$id")({
  head: () => ({
    meta: [
      { title: "Revision Pack — Anusandhan" },
      { name: "description", content: "AI-generated revision pack from your quiz — summary, key concepts, memory tricks and exam tips." },
    ],
  }),
  component: RevisionPackPage,
});

function RevisionPackPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();

  const { data, isLoading, error } = useQuery({
    queryKey: ["revision-pack", id],
    staleTime: 10 * 60_000,
    gcTime: 30 * 60_000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ai_notes")
        .select("id,title,subject,content")
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  const download = async () => {
    if (!data) return;
    try {
      const sections = markdownToSections(String(data.content ?? ""));
      const { buildRevisionBookletPDF } = await import("@/lib/pdf");
      const pdf = buildRevisionBookletPDF({
        title: data.title || "Revision Pack",
        subject: data.subject ?? undefined,
        sections,
        planMinutes: Math.max(15, sections.length * 5),
        finalAdvice:
          "Skim every section once, then close the pack and try to teach the concepts aloud. If you stumble, that's the exact spot to revisit.",
      });
      pdf.save(`${(data.title || "revision-pack").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}.pdf`);
    } catch (e: any) {
      toast.error(e?.message || "Couldn't build the PDF");
    }
  };

  return (
    <AppShell>
      <div className="max-w-3xl mx-auto">
        <button onClick={() => navigate({ to: "/ai/quiz-studio", search: { view: "library" } as any })}
          className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground">
          <ArrowLeft className="size-4" /> Back to Studio
        </button>

        {isLoading ? (
          <div className="space-y-4" aria-busy="true" aria-live="polite">
            <SkeletonHero />
            <SkeletonList rows={4} />
          </div>
        ) : error || !data ? (
          <div className="rounded-3xl border border-destructive/40 bg-destructive/5 p-8 text-center">
            <AlertTriangle className="mx-auto mb-2 size-6 text-destructive" />
            <h1 className="font-heading text-lg font-bold">Revision pack not found</h1>
            <p className="text-sm text-muted-foreground mt-1">This pack may have been deleted, or you don't have access to it.</p>
          </div>
        ) : (
          <RevisionPackErrorBoundary>
            <article className="bg-card border border-border rounded-3xl p-6 sm:p-8 shadow-sm">
              <header className="mb-6 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-bold uppercase tracking-wider text-brand flex items-center gap-1.5">
                    <Sparkles className="size-3.5" /> Revision Pack
                  </div>
                  <h1 className="font-heading text-2xl sm:text-3xl font-bold mt-1">{data.title}</h1>
                </div>
                <button onClick={download}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-brand text-brand-foreground font-bold text-sm min-h-11">
                  <Download className="size-4" /> Download PDF
                </button>
              </header>
              <MarkdownView text={String(data.content ?? "")} />
            </article>
          </RevisionPackErrorBoundary>
        )}
      </div>
    </AppShell>
  );
}

/** Convert simple markdown into RevisionSection[] by H2 (`## `) headings. */
function markdownToSections(md: string): RevisionSection[] {
  const lines = md.split(/\r?\n/);
  const sections: RevisionSection[] = [];
  let current: RevisionSection | null = null;
  const paragraph: string[] = [];
  const flushPara = () => {
    if (!current) return;
    const t = paragraph.join(" ").trim();
    if (t) (current.paragraphs ||= []).push(t);
    paragraph.length = 0;
  };
  for (const raw of lines) {
    const line = raw.trimEnd();
    const h2 = line.match(/^##\s+(.+)$/);
    const h1 = line.match(/^#\s+(.+)$/);
    const bullet = line.match(/^[-*]\s+(.+)$/);
    if (h1) continue; // book title already in header
    if (h2) {
      flushPara();
      current = { title: h2[1].trim(), paragraphs: [], bullets: [] };
      sections.push(current);
      continue;
    }
    if (!current) {
      current = { title: "Overview", paragraphs: [], bullets: [] };
      sections.push(current);
    }
    if (bullet) {
      flushPara();
      (current.bullets ||= []).push(bullet[1].trim());
      continue;
    }
    if (!line) flushPara();
    else paragraph.push(line);
  }
  flushPara();
  return sections.length ? sections : [{ title: "Revision Pack", paragraphs: [md.trim()] }];
}

class RevisionPackErrorBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { console.error("RevisionPack render failed", err); }
  render() {
    if (this.state.err) {
      return (
        <div className="rounded-3xl border border-destructive/40 bg-destructive/5 p-8 text-center">
          <AlertTriangle className="mx-auto mb-2 size-6 text-destructive" />
          <h1 className="font-heading text-lg font-bold">Something went wrong rendering this pack.</h1>
          <p className="text-sm text-muted-foreground mt-1">{this.state.err.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}
