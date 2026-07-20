/**
 * V7.4.1 — Concept Page
 *
 * Canonical page for one concept. Deep-linkable via /concepts/:conceptId
 * (conceptId = learning_objects.id UUID for kind='concept'). Every related
 * artifact — notes, flashcards, quiz questions, mind-map nodes, PDF
 * sections, Raman conversations, PYQs — is loaded through the Learning
 * Memory service; the UI never queries tables directly.
 */

import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowLeft, BookOpen, Layers, Target, Network, FileText, MessageCircle,
  Bookmark, Sparkles, Wand2, PlayCircle, Compass, TrendingUp, Clock,
  RefreshCw, HelpCircle,
} from "lucide-react";
import { learningMemory, type ConceptMemory } from "@/lib/learning-memory/service";
import type { LearningObject, RelatedBundle } from "@/lib/learning-memory/relationships";
import { EMPTY_BUNDLE, bundleTotal } from "@/lib/learning-memory/relationships";
import { useQuery } from "@tanstack/react-query";
import { getConceptMastery } from "@/lib/adaptive/service";
import { MindMapEntryPoint } from "@/components/mind-maps/integration";

export const Route = createFileRoute("/_authenticated/concepts/$conceptId")({
  head: ({ params }) => ({
    meta: [
      { title: `Concept — Anusandhan` },
      { name: "description", content: `Concept ${params.conceptId} — every note, flashcard, quiz, mind-map node and Raman conversation about this idea in one place.` },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ConceptPage,
  errorComponent: ConceptError,
  notFoundComponent: ConceptNotFound,
});

/* ────────── Page ────────── */

function ConceptPage() {
  const { conceptId } = Route.useParams();
  const [loading, setLoading] = useState(true);
  const [concept, setConcept] = useState<LearningObject | null>(null);
  const [bundle, setBundle] = useState<RelatedBundle>(EMPTY_BUNDLE);
  const [memory, setMemory] = useState<ConceptMemory | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    (async () => {
      const [c, b, m] = await Promise.all([
        learningMemory.getObject(conceptId),
        learningMemory.getRelatedBundle(conceptId),
        learningMemory.getConceptMemory(conceptId),
      ]);
      if (!alive) return;
      setConcept(c);
      setBundle(b);
      setMemory(m);
      setLoading(false);
    })();
    return () => { alive = false; };
  }, [conceptId]);

  // Broadcast concept context so Raman becomes concept-aware.
  useEffect(() => {
    if (!concept || typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("anusandhan:concept-focus", { detail: concept }));
  }, [concept]);

  const askRaman = useCallback((prompt: string) => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("anusandhan:ask-raman", { detail: { prompt } }));
  }, []);

  return (
    <div className="min-h-dvh" style={{ background: "var(--warm-bg)", color: "var(--warm-ink)" }}>
      <div className="max-w-5xl mx-auto px-5 md:px-8 py-8 space-y-6">
        <BackBar />
        {loading ? (
          <SkeletonHeader />
        ) : concept ? (
          <ConceptHeader concept={concept} bundle={bundle} memory={memory} askRaman={askRaman} />
        ) : (
          <MissingConceptCard />
        )}

        {concept && (
          <>
            <SummaryCard concept={concept} />
            <div className="flex items-center justify-between rounded-xl border border-border/60 bg-card/60 p-3">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-foreground">Visual Relationships</p>
                <p className="text-xs text-muted-foreground">See how this concept connects to others.</p>
              </div>
              <MindMapEntryPoint
                context={{
                  conceptId,
                  conceptTitle: concept.title,
                  nodeId: conceptId,
                  sourceSurface: "concept",
                }}
                label="Open Mind Map"
              />
            </div>
            <Suspense fallback={<Placeholder label="Loading related content…" />}>
              <RelatedSections bundle={bundle} loading={loading} />
            </Suspense>
            <MasteryCard memory={memory} conceptId={conceptId} />
          </>
        )}
      </div>
    </div>
  );
}

/* ────────── Header ────────── */

function BackBar() {
  const router = useRouter();
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => router.history.back()}
        className="mk-press inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-white border border-black/5 text-[12.5px] font-semibold text-[color:var(--warm-ink)]"
      >
        <ArrowLeft className="size-4" /> Back
      </button>
    </div>
  );
}

const ConceptHeader = memo(function ConceptHeader({
  concept, bundle, memory, askRaman,
}: {
  concept: LearningObject;
  bundle: RelatedBundle;
  memory: ConceptMemory | null;
  askRaman: (p: string) => void;
}) {
  const relCount = bundleTotal(bundle);
  const difficulty = (concept.metadata?.difficulty as string | undefined) ?? "—";
  const last = memory?.lastStudiedAt ? new Date(memory.lastStudiedAt).toLocaleDateString() : "Not yet";
  const conceptText = `${concept.title}${concept.chapter ? ` (${concept.chapter})` : ""}`;
  const actions: { id: string; label: string; icon: LucideIcon; run: () => void }[] = [
    { id: "explain",     label: "Explain",     icon: Wand2,        run: () => askRaman(`Explain the concept "${conceptText}" like an expert mentor. Start with the intuition, then the formal statement, then a worked example.`) },
    { id: "summarize",   label: "Summarize",   icon: Sparkles,     run: () => askRaman(`Give a crisp exam-ready summary of "${conceptText}" in under 120 words with the 3 must-know points.`) },
    { id: "quiz",        label: "Quiz me",     icon: Target,       run: () => askRaman(`Generate 5 exam-style questions on "${conceptText}" with answers hidden below each.`) },
    { id: "flashcards",  label: "Flashcards",  icon: Layers,       run: () => askRaman(`Create 8 spaced-repetition flashcards for "${conceptText}" in Q → A format.`) },
    { id: "mindmap",     label: "Mind map",    icon: Network,      run: () => askRaman(`Sketch a hierarchical mind-map for "${conceptText}" as an indented list.`) },
    { id: "ask",         label: "Ask Raman",   icon: MessageCircle,run: () => askRaman(`I'm studying "${conceptText}". What should I focus on first?`) },
  ];
  return (
    <header
      className="rounded-3xl bg-white border border-black/5 p-6 md:p-7"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
    >
      <div className="flex flex-wrap items-start gap-4">
        <div className="grid place-items-center size-12 rounded-2xl" style={{ background: "var(--warm-ink)", color: "#fff" }}>
          <Compass className="size-6" strokeWidth={2.2} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">Concept</div>
          <h1 className="mt-1 font-heading text-2xl md:text-3xl font-bold text-[color:var(--warm-ink)] leading-tight">
            {concept.title}
          </h1>
          <div className="mt-2 flex flex-wrap gap-2 text-[12px]">
            {concept.subject && <Chip>{concept.subject}</Chip>}
            {concept.chapter && <Chip>{concept.chapter}</Chip>}
            <Chip>Difficulty · {difficulty}</Chip>
            <Chip>Last studied · {last}</Chip>
            <Chip>{relCount} linked</Chip>
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="Quick actions">
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={a.run}
            className="mk-press inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[color:var(--warm-ink)]/6 text-[12.5px] font-semibold text-[color:var(--warm-ink)] hover:bg-[color:var(--warm-ink)]/10 transition"
          >
            <a.icon className="size-4" strokeWidth={2.4} />
            {a.label}
          </button>
        ))}
      </div>
    </header>
  );
});

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center h-6 px-2.5 rounded-full bg-[color:var(--warm-ink)]/6 text-[color:var(--warm-ink)]/80 font-medium">
      {children}
    </span>
  );
}

/* ────────── Summary ────────── */

function SummaryCard({ concept }: { concept: LearningObject }) {
  const stored = (concept.metadata?.summary as string | undefined)?.trim();
  const summary = stored || deterministicSummary(concept);
  return (
    <Section title="Summary" icon={PlayCircle}>
      <p className="text-[14.5px] leading-relaxed text-[color:var(--warm-ink)]/85">
        {summary}
      </p>
    </Section>
  );
}

function deterministicSummary(c: LearningObject): string {
  const where = c.chapter ? ` from ${c.chapter}` : "";
  const sub = c.subject ? ` in ${c.subject}` : "";
  return `${c.title} is a key idea${where}${sub}. Start with the intuition, then look at the formal statement, then work through one example before revising the linked flashcards and quiz questions below.`;
}

/* ────────── Related sections ────────── */

type Group = {
  key: keyof RelatedBundle;
  label: string;
  icon: LucideIcon;
  empty: string;
};

const GROUPS: Group[] = [
  { key: "notes",              label: "Related Notes",              icon: BookOpen,       empty: "No linked notes yet." },
  { key: "flashcards",         label: "Related Flashcards",         icon: Layers,         empty: "No linked flashcards yet." },
  { key: "quizzes",            label: "Related Quiz Questions",     icon: Target,         empty: "No linked quiz questions yet." },
  { key: "mindmapNodes",       label: "Related Mind Map Nodes",     icon: Network,        empty: "Not yet in a mind map." },
  { key: "pdfSections",        label: "Related PDF Sections",       icon: FileText,       empty: "No linked PDF sections yet." },
  { key: "ramanConversations", label: "Related Raman Conversations",icon: MessageCircle,  empty: "No Raman chats on this concept yet." },
  { key: "pyqs",               label: "PYQs",                       icon: Bookmark,       empty: "No PYQs tagged to this concept yet." },
];

// Split to keep initial payload small — related sections lazy-load.
const RelatedSections = lazy(async () => ({
  default: function RelatedSectionsInner({ bundle, loading }: { bundle: RelatedBundle; loading: boolean }) {
    return (
      <div className="space-y-4">
        {GROUPS.map((g) => (
          <RelatedSection key={g.key} group={g} items={bundle[g.key]} loading={loading} />
        ))}
      </div>
    );
  },
}));

const RelatedSection = memo(function RelatedSection({
  group, items, loading,
}: {
  group: Group; items: LearningObject[]; loading: boolean;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, 6);
  return (
    <Section title={group.label} icon={group.icon} count={items.length}>
      {loading && !items.length ? (
        <div className="text-[12.5px] text-[color:var(--warm-ink)]/55">Loading…</div>
      ) : items.length === 0 ? (
        <div className="text-[12.5px] text-[color:var(--warm-ink)]/55">{group.empty}</div>
      ) : (
        <>
          <ul className="grid sm:grid-cols-2 gap-1.5">
            {shown.map((obj) => (
              <li key={obj.id}>
                <RelatedRow object={obj} />
              </li>
            ))}
          </ul>
          {items.length > 6 && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="mk-press mt-2 inline-flex items-center gap-1 h-8 px-3 rounded-full text-[12px] font-semibold text-[color:var(--warm-ink)]/70 hover:bg-[color:var(--warm-ink)]/8"
            >
              {expanded ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </>
      )}
    </Section>
  );
});

function RelatedRow({ object }: { object: LearningObject }) {
  const label = <span className="block text-[13px] text-[color:var(--warm-ink)] line-clamp-1">{object.title}</span>;
  const cls = "mk-press w-full text-left rounded-xl px-3 py-2 bg-[color:var(--warm-ink)]/4 hover:bg-[color:var(--warm-ink)]/8 transition";
  if (object.kind === "concept") {
    return (
      <Link to="/concepts/$conceptId" params={{ conceptId: object.id }} className={cls}>
        {label}
      </Link>
    );
  }
  const onClick = () => {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent("anusandhan:open-object", { detail: object }));
  };
  return <button type="button" onClick={onClick} className={cls}>{label}</button>;
}

/* ────────── Mastery (V7.6 — real values via adaptive service) ────────── */

function MasteryCard({ memory, conceptId }: { memory: ConceptMemory | null; conceptId: string }) {
  const q = useQuery({
    queryKey: ["adaptive", "concept", conceptId],
    queryFn: () => getConceptMastery(conceptId),
    staleTime: 30_000,
  });
  const p = q.data;
  const last = memory?.lastStudiedAt ? new Date(memory.lastStudiedAt).toLocaleString() : null;
  const pct = (v: number | null | undefined) =>
    v == null ? "—" : `${Math.round(v * 100)}%`;
  const nextIn = p?.nextReviewInDays;
  const nextLabel = nextIn == null ? "—" : nextIn === 0 ? "Now" : `In ${nextIn}d`;
  const trendLabel =
    p?.trend === "up" ? "↑ improving" :
    p?.trend === "down" ? "↓ slipping" :
    p?.trend === "flat" ? "→ steady" : "—";

  const cells: { label: string; icon: LucideIcon; value: string }[] = [
    { label: "Mastery",       icon: TrendingUp, value: pct(p?.mastery) },
    { label: "Confidence",    icon: Target,     value: pct(p?.confidence) },
    { label: "Retention",     icon: RefreshCw,  value: pct(p?.retention) },
    { label: "Last Reviewed", icon: Clock,      value: last ?? "Not yet" },
    { label: "Next Review",   icon: PlayCircle, value: nextLabel },
    { label: "Trend",         icon: Sparkles,   value: trendLabel },
  ];

  const riskTone: Record<string, { bg: string; fg: string }> = {
    critical: { bg: "bg-red-100",     fg: "text-red-700" },
    high:     { bg: "bg-orange-100",  fg: "text-orange-700" },
    review:   { bg: "bg-amber-100",   fg: "text-amber-800" },
    stable:   { bg: "bg-emerald-100", fg: "text-emerald-700" },
    fresh:    { bg: "bg-sky-100",     fg: "text-sky-700" },
    new:      { bg: "bg-slate-100",   fg: "text-slate-700" },
  };
  const tone = p ? riskTone[p.risk] : riskTone.new;

  return (
    <Section title="Mastery" icon={TrendingUp}>
      {p && (
        <div className="mb-3 flex items-start gap-3 rounded-2xl bg-[color:var(--warm-ink)]/4 p-3">
          <span className={`inline-flex items-center h-6 px-2.5 rounded-full text-[11px] font-semibold ${tone.bg} ${tone.fg}`}>
            {p.riskLabel}
          </span>
          <span className="text-[12.5px] text-[color:var(--warm-ink)]/80 leading-snug">
            {p.reason}
          </span>
        </div>
      )}
      {/* V7.6.2 — human-friendly "why this score?" explainer, no formulas. */}
      <p className="mb-3 text-[12px] text-[color:var(--warm-ink)]/60 leading-snug">
        <span className="font-semibold text-[color:var(--warm-ink)]/75">Why this score? </span>
        Based on your quiz performance, flashcard confidence and recent study history.
      </p>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
        {cells.map((c) => (
          <div key={c.label} className="rounded-2xl bg-[color:var(--warm-ink)]/4 p-3">
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-widest font-bold text-[color:var(--warm-ink)]/55">
              <c.icon className="size-3.5" strokeWidth={2.4} />
              {c.label}
            </div>
            <div className="mt-1.5 text-[15px] font-heading font-bold text-[color:var(--warm-ink)]">
              {c.value}
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}

/* ────────── Shared bits ────────── */

function Section({
  title, icon: Icon, count, children,
}: {
  title: string; icon: LucideIcon; count?: number; children: React.ReactNode;
}) {
  return (
    <section
      className="rounded-3xl bg-white border border-black/5 p-5 md:p-6"
      style={{ boxShadow: "var(--mk-shadow-1)" }}
      aria-label={title}
    >
      <header className="flex items-center gap-2 mb-3">
        <Icon className="size-4 text-[color:var(--warm-ink)]/60" strokeWidth={2.4} />
        <h2 className="font-heading text-[14px] font-bold text-[color:var(--warm-ink)] uppercase tracking-widest">
          {title}
        </h2>
        {typeof count === "number" && (
          <span className="text-[11px] text-[color:var(--warm-ink)]/50">{count}</span>
        )}
      </header>
      {children}
    </section>
  );
}

function Placeholder({ label }: { label: string }) {
  return (
    <div className="rounded-3xl bg-white border border-black/5 p-6 text-[13px] text-[color:var(--warm-ink)]/60">
      {label}
    </div>
  );
}

function SkeletonHeader() {
  return (
    <div className="rounded-3xl bg-white border border-black/5 p-6 animate-pulse" aria-hidden>
      <div className="h-6 w-40 rounded bg-[color:var(--warm-ink)]/8" />
      <div className="mt-3 h-4 w-64 rounded bg-[color:var(--warm-ink)]/8" />
    </div>
  );
}

function MissingConceptCard() {
  return (
    <div className="rounded-3xl bg-white border border-black/5 p-6" style={{ boxShadow: "var(--mk-shadow-1)" }}>
      <div className="flex items-center gap-2 text-[color:var(--warm-ink)]">
        <HelpCircle className="size-5" />
        <h1 className="font-heading text-lg font-bold">Concept not found</h1>
      </div>
      <p className="mt-2 text-[13.5px] text-[color:var(--warm-ink)]/70">
        This concept isn't in your Learning Memory yet, or the link has expired.
      </p>
      <Link to="/study-hub" className="mt-4 inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full bg-[color:var(--warm-ink)] text-white text-[12.5px] font-semibold">
        Back to Study Hub
      </Link>
    </div>
  );
}

/* ────────── Boundary components ────────── */

function ConceptError({ error, reset }: { error: Error; reset: () => void }) {
  const router = useRouter();
  return (
    <div className="min-h-dvh grid place-items-center px-6" style={{ background: "var(--warm-bg)" }}>
      <div className="max-w-md text-center">
        <h1 className="font-heading text-xl font-bold text-[color:var(--warm-ink)]">Something went wrong loading this concept</h1>
        <p className="mt-2 text-[13px] text-[color:var(--warm-ink)]/70">{error.message}</p>
        <button
          type="button"
          onClick={() => { router.invalidate(); reset(); }}
          className="mk-press mt-4 inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[color:var(--warm-ink)] text-white text-[12.5px] font-semibold"
        >
          <RefreshCw className="size-4" /> Retry
        </button>
      </div>
    </div>
  );
}

function ConceptNotFound() {
  return (
    <div className="min-h-dvh grid place-items-center px-6" style={{ background: "var(--warm-bg)" }}>
      <MissingConceptCard />
    </div>
  );
}
