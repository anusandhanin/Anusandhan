import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Search, Sparkles, Layers, FileText, Brain, ScrollText, ArrowLeft } from "lucide-react";
import type { NotebookIndex, ConceptRef } from "./derive";
import { conceptMastery, conceptConfidence } from "./derive";

export function ConceptExplorer({
  idx,
  activeConceptId,
  onOpenConcept,
  onBack,
}: {
  idx: NotebookIndex;
  activeConceptId?: string | null;
  onOpenConcept: (id: string) => void;
  onBack: () => void;
}) {
  const [q, setQ] = useState("");
  const [subject, setSubject] = useState<string>("all");

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    return idx.concepts.filter((c) =>
      (subject === "all" || c.subject === subject) &&
      (!term || c.name.toLowerCase().includes(term) || c.chapter.toLowerCase().includes(term))
    );
  }, [idx.concepts, q, subject]);

  if (activeConceptId && idx.byId.concept[activeConceptId]) {
    return <ConceptPage concept={idx.byId.concept[activeConceptId]} idx={idx} onBack={onBack} onOpenConcept={onOpenConcept} />;
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-canvas-ink/40" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search concepts…"
            className="w-full rounded-full border border-canvas-line bg-white pl-9 pr-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-200"
          />
        </div>
        <select
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="rounded-full border border-canvas-line bg-white px-3 py-2 text-sm"
        >
          <option value="all">All subjects</option>
          {idx.subjects.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {filtered.map((c) => {
          const m = conceptMastery(c, idx.byId.note);
          return (
            <button
              key={c.id}
              onClick={() => onOpenConcept(c.id)}
              className="text-left rounded-2xl border border-canvas-line bg-white p-4 hover:border-emerald-200 hover:shadow-sm transition"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{c.subject} · {c.chapter}</div>
                  <div className="mt-0.5 text-base font-semibold text-canvas-ink line-clamp-2">{c.name}</div>
                </div>
                <div className="text-xs font-semibold text-emerald-700 tabular-nums">{m}%</div>
              </div>
              <div className="mt-3 text-[11px] text-canvas-ink/60">
                {c.noteIds.length} note{c.noteIds.length === 1 ? "" : "s"} · {c.mentions} mentions
              </div>
            </button>
          );
        })}
        {filtered.length === 0 && (
          <div className="col-span-full rounded-2xl border border-dashed border-canvas-line bg-white p-8 text-center text-sm text-canvas-ink/60">
            No concepts match this filter. Add headings and bold spans to your notes so the notebook can extract them.
          </div>
        )}
      </div>
    </div>
  );
}

function ConceptPage({
  concept, idx, onBack, onOpenConcept,
}: {
  concept: ConceptRef; idx: NotebookIndex; onBack: () => void; onOpenConcept: (id: string) => void;
}) {
  const mastery = conceptMastery(concept, idx.byId.note);
  const confidence = conceptConfidence(concept, idx.byId.note);
  const notes = concept.noteIds.map((id) => idx.byId.note[id]).filter(Boolean);
  const chapter = idx.byId.chapter[`${slugSubject(concept.subject)}::${slugChapter(concept.chapter)}`];
  const siblings = (chapter?.conceptIds ?? [])
    .map((cid) => idx.byId.concept[cid])
    .filter((c) => c && c.id !== concept.id)
    .slice(0, 8);

  const flash = 0; // additive: real flashcard/quiz linkage lands with graph adapters
  const quizzes = 0;
  const pyqs = 0;

  return (
    <div className="space-y-6">
      <button onClick={onBack} className="inline-flex items-center gap-1.5 text-sm text-canvas-ink/70 hover:text-canvas-ink">
        <ArrowLeft className="size-4" /> Back to concepts
      </button>

      <header className="rounded-3xl border border-canvas-line bg-white p-6">
        <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{concept.subject} · {concept.chapter}</div>
        <h1 className="mt-1 text-3xl font-semibold text-canvas-ink">{concept.name}</h1>
        <p className="mt-2 max-w-2xl text-sm text-canvas-ink/70">
          Auto-derived from your notes. Every mention across the notebook feeds this concept's mastery and confidence signals.
        </p>
        <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
          <Metric label="Mastery" value={`${mastery}%`} />
          <Metric label="Confidence" value={`${confidence}%`} />
          <Metric label="Notes" value={String(notes.length)} />
          <Metric label="Mentions" value={String(concept.mentions)} />
        </div>
      </header>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 rounded-2xl border border-canvas-line bg-white p-5">
          <div className="text-sm font-semibold text-canvas-ink mb-3">Appears in</div>
          <div className="space-y-2">
            {notes.map((n) => (
              <Link
                key={n.id}
                to="/notes/$noteId"
                params={{ noteId: n.id }}
                className="flex items-center justify-between gap-3 rounded-xl border border-canvas-line/70 bg-canvas-cream/40 px-4 py-3 hover:border-emerald-200"
              >
                <div>
                  <div className="text-sm font-medium text-canvas-ink line-clamp-1">{n.title}</div>
                  <div className="text-[11px] text-canvas-ink/60">{n.subject || "General"} · updated {timeAgo(n.updated_at)}</div>
                </div>
                <FileText className="size-4 text-canvas-ink/40" />
              </Link>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-2 text-xs">
            <PillLink to="/flashcards" icon={Layers} label={`${flash} flashcards`} />
            <PillLink to="/quizzes" icon={FileText} label={`${quizzes} quizzes`} />
            <PillLink to="/mind-maps" icon={Brain} label="Mind maps" />
            <PillLink to="/pyqs" icon={ScrollText} label={`${pyqs} PYQs`} />
          </div>
        </div>

        <div className="rounded-2xl border border-canvas-line bg-white p-5 space-y-3">
          <div className="text-sm font-semibold text-canvas-ink">Related concepts</div>
          <div className="flex flex-wrap gap-1.5">
            {siblings.map((c) => (
              <button
                key={c.id}
                onClick={() => onOpenConcept(c.id)}
                className="rounded-full border border-canvas-line px-2.5 py-1 text-xs text-canvas-ink hover:border-emerald-200 hover:bg-emerald-50"
              >
                {c.name}
              </button>
            ))}
            {siblings.length === 0 && <span className="text-[11px] text-canvas-ink/50">No siblings in this chapter yet.</span>}
          </div>
          <div className="pt-3 border-t border-canvas-line/70">
            <div className="text-xs font-semibold text-canvas-ink/80">Revision history</div>
            <div className="mt-1 text-[11px] text-canvas-ink/60">
              Derived from note last-opened timestamps. Rate this concept in a note to strengthen the signal.
            </div>
          </div>
          <button className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-canvas-ink text-white text-sm px-3 py-2 font-medium hover:bg-canvas-ink/90">
            <Sparkles className="size-4" /> Ask Raman to explain
          </button>
        </div>
      </section>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-canvas-line/70 bg-canvas-cream/40 px-4 py-3">
      <div className="text-2xl font-semibold text-canvas-ink tabular-nums">{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-canvas-ink/50">{label}</div>
    </div>
  );
}

function PillLink({ to, icon: Icon, label }: { to: string; icon: React.ComponentType<{ className?: string }>; label: string }) {
  return (
    <Link to={to as never} className="inline-flex items-center gap-1.5 rounded-full border border-canvas-line px-2.5 py-1.5 text-canvas-ink hover:border-emerald-200">
      <Icon className="size-3.5" /> {label}
    </Link>
  );
}

function timeAgo(iso?: string | null): string {
  if (!iso) return "recently";
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

function slugSubject(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "general"; }
function slugChapter(s: string) { return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "uncategorised"; }
