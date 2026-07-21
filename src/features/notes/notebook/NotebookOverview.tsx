import { Link } from "@tanstack/react-router";
import { BookOpen, FolderTree, Layers, Sparkles, ScrollText, FileText, Brain, ImageIcon, Sigma } from "lucide-react";
import type { NotebookIndex } from "./derive";
import { conceptMastery } from "./derive";

const KIND_STYLE: Record<string, { icon: React.ComponentType<{ className?: string }>; tint: string; ink: string; label: string }> = {
  subject:   { icon: FolderTree,    tint: "bg-emerald-50",  ink: "text-emerald-700",  label: "Subjects" },
  chapter:   { icon: BookOpen,      tint: "bg-sky-50",      ink: "text-sky-700",      label: "Chapters" },
  concept:   { icon: Brain,         tint: "bg-violet-50",   ink: "text-violet-700",   label: "Concepts" },
  formula:   { icon: Sigma,         tint: "bg-amber-50",    ink: "text-amber-700",    label: "Formula sheets" },
  revision:  { icon: ScrollText,    tint: "bg-orange-50",   ink: "text-orange-700",   label: "Revision notes" },
  flashcards:{ icon: Layers,        tint: "bg-rose-50",     ink: "text-rose-700",     label: "Flashcards" },
  mind:      { icon: Sparkles,      tint: "bg-teal-50",     ink: "text-teal-700",     label: "Mind maps" },
  info:      { icon: ImageIcon,     tint: "bg-lime-50",     ink: "text-lime-700",     label: "Infographics" },
  quizzes:   { icon: FileText,      tint: "bg-fuchsia-50",  ink: "text-fuchsia-700",  label: "Quizzes" },
  pyqs:      { icon: FileText,      tint: "bg-indigo-50",   ink: "text-indigo-700",   label: "PYQs" },
};

export function NotebookOverview({
  idx,
  flashcardCount,
  quizCount,
  onOpenConcept,
}: {
  idx: NotebookIndex;
  flashcardCount: number;
  quizCount: number;
  onOpenConcept: (id: string) => void;
}) {
  const formulaNotes = idx.notes.filter((n) => /formula|equation|=|\bmol|\bkg/i.test(n.content || "")).length;
  const revisionNotes = idx.notes.filter((n) => (n.tags ?? []).some((t) => /revis|recap|summary/i.test(t))).length;

  const tiles: Array<{ kind: keyof typeof KIND_STYLE; count: number; hint: string }> = [
    { kind: "subject",    count: idx.subjects.length,   hint: "Auto-grouped from your notes" },
    { kind: "chapter",    count: idx.chapters.length,   hint: "Detected from topic + tags" },
    { kind: "concept",    count: idx.concepts.length,   hint: "Extracted from headings & bold spans" },
    { kind: "formula",    count: formulaNotes,          hint: "Notes with equations & units" },
    { kind: "revision",   count: revisionNotes,         hint: "Notes tagged for revision" },
    { kind: "flashcards", count: flashcardCount,        hint: "Across every deck you own" },
    { kind: "mind",       count: 0,                     hint: "Coming from Mind Map studio" },
    { kind: "info",       count: 0,                     hint: "Coming from Infographic studio" },
    { kind: "quizzes",    count: quizCount,             hint: "AI-generated quizzes" },
    { kind: "pyqs",       count: 0,                     hint: "Wired to PYQ workspace" },
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-emerald-100 bg-gradient-to-br from-emerald-50/60 via-white to-white p-6">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <div className="text-xs uppercase tracking-[0.14em] text-canvas-ink/50">Your Notebook</div>
            <h2 className="mt-1 text-2xl font-semibold text-canvas-ink">A living map of everything you're learning</h2>
            <p className="mt-2 max-w-2xl text-sm text-canvas-ink/70">
              Every note is auto-organised into subjects, chapters and concepts — and connected to your flashcards,
              quizzes and mind maps. Nothing here is manual.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-right">
            <Stat label="Notes" value={idx.notes.length} />
            <Stat label="Concepts" value={idx.concepts.length} />
            <Stat label="Subjects" value={idx.subjects.length} />
          </div>
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-canvas-ink mb-3">Notebook structure</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
          {tiles.map((t) => {
            const s = KIND_STYLE[t.kind];
            const Icon = s.icon;
            return (
              <div key={t.kind} className={`rounded-2xl border border-canvas-line bg-white p-4 hover:shadow-sm transition-shadow`}>
                <div className={`inline-flex items-center justify-center size-9 rounded-xl ${s.tint} ${s.ink} mb-3`}>
                  <Icon className="size-4" />
                </div>
                <div className="text-2xl font-semibold text-canvas-ink tabular-nums">{t.count}</div>
                <div className="text-xs font-medium text-canvas-ink/80">{s.label}</div>
                <div className="mt-1 text-[11px] text-canvas-ink/50">{t.hint}</div>
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h3 className="text-sm font-semibold text-canvas-ink mb-3">Browse by subject</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {idx.subjects.slice(0, 8).map((s) => {
            const topConcepts = s.conceptIds
              .map((cid) => idx.byId.concept[cid])
              .filter(Boolean)
              .sort((a, b) => b.mentions - a.mentions)
              .slice(0, 6);
            const mastery = topConcepts.length
              ? Math.round(topConcepts.reduce((sum, c) => sum + conceptMastery(c, idx.byId.note), 0) / topConcepts.length)
              : 0;
            return (
              <div key={s.id} className="rounded-2xl border border-canvas-line bg-white p-4">
                <div className="flex items-baseline justify-between gap-3">
                  <div>
                    <div className="text-base font-semibold text-canvas-ink">{s.name}</div>
                    <div className="text-xs text-canvas-ink/60">
                      {s.chapterIds.length} chapters · {s.noteIds.length} notes · {s.conceptIds.length} concepts
                    </div>
                  </div>
                  <div className="text-xs font-semibold text-emerald-700 tabular-nums">{mastery}% mastery</div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {topConcepts.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => onOpenConcept(c.id)}
                      className="rounded-full border border-emerald-100 bg-emerald-50/60 px-2.5 py-1 text-xs text-emerald-800 hover:bg-emerald-100"
                    >
                      {c.name}
                    </button>
                  ))}
                  {topConcepts.length === 0 && (
                    <span className="text-[11px] text-canvas-ink/40">No concepts extracted yet — add headings to your notes.</span>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="text-[11px] text-canvas-ink/50">Auto-linked to flashcards, quizzes & mind maps</div>
                  <Link to="/notes/workspace" search={{ subject: s.name } as never} className="text-xs font-medium text-emerald-700 hover:underline">
                    Open in library →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div className="text-2xl font-semibold text-canvas-ink tabular-nums">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{label}</div>
    </div>
  );
}
