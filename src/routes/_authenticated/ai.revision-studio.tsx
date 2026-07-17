import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Sparkles,
  Target,
  AlertTriangle,
  Copy,
  Zap,
  RefreshCw,
  Book,
  Flame,
  Timer,
  Shuffle,
  Loader2,
  ChevronRight,
  ArrowLeft,
  Brain,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { PageShell, PageHeader } from "@/components/canvas/studio-compat";
import { useAuth } from "@/lib/auth";
import { useSelectedExam, useExamProfile } from "@/lib/exam-context";
import {
  buildRevisionPack,
  revisionCompletion,
  logRevisionPackGeneration,
} from "@/lib/pyq-revision.functions";
import type { RevisionMode, RevisionPack, CompletionAnalysis } from "@/lib/pyq-revision.server";

export const Route = createFileRoute("/_authenticated/ai/revision-studio")({
  head: () => ({
    meta: [
      { title: "Revision Studio — Anusandhan" },
      {
        name: "description",
        content:
          "Exam-aware adaptive revision engine powered by PYQ intelligence, mastery signals, and spaced repetition.",
      },
    ],
  }),
  component: RevisionStudioPage,
});

type ModeDef = {
  id: RevisionMode;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
};

const MODES: ModeDef[] = [
  {
    id: "high_yield",
    label: "High-Yield Revision",
    hint: "Top predicted-importance concepts",
    icon: Sparkles,
  },
  { id: "weak", label: "Weak Concepts", hint: "Mastery below 60%", icon: Target },
  { id: "missed", label: "Missed PYQs", hint: "From your recent mistakes", icon: AlertTriangle },
  {
    id: "similar_clusters",
    label: "Similar PYQ Clusters",
    hint: "Cluster mates of missed items",
    icon: Copy,
  },
  { id: "last_minute", label: "Last-Minute Revision", hint: "Exam-urgency weighted", icon: Zap },
  { id: "spaced", label: "Spaced Repetition", hint: "Due for SM-2 review", icon: RefreshCw },
  { id: "chapter", label: "Chapter Revision", hint: "Locked to one chapter", icon: Book },
  { id: "topic", label: "Topic Revision", hint: "Locked to one topic", icon: Flame },
  {
    id: "exam_sprint",
    label: "Exam Sprint",
    hint: "Chapters interleaved for coverage",
    icon: Timer,
  },
  { id: "adaptive", label: "Adaptive Mixed", hint: "Fused importance × mastery", icon: Shuffle },
];

const NEEDS_ID: Partial<Record<RevisionMode, "chapter" | "topic">> = {
  chapter: "chapter",
  topic: "topic",
};

function RevisionStudioPage() {
  const { user } = useAuth();
  const { exam, hasSelection } = useSelectedExam();
  const profile = useExamProfile();
  const navigate = useNavigate();

  const [mode, setMode] = useState<RevisionMode>("adaptive");
  const [minutes, setMinutes] = useState(45);
  const [refId, setRefId] = useState("");
  const [pack, setPack] = useState<RevisionPack | null>(null);
  const [covered, setCovered] = useState<Set<string>>(new Set());
  const [analysis, setAnalysis] = useState<CompletionAnalysis | null>(null);

  const needsId = NEEDS_ID[mode];
  const examDate = profile.data?.prefs?.target_date ?? null;
  const canBuild = !!user && !!exam?.id && (!needsId || refId.trim().length > 0);

  const build = useMutation({
    mutationFn: async () => {
      if (!user || !exam?.id) throw new Error("Select an exam first");
      const args: {
        exam_id: string;
        mode: RevisionMode;
        target_minutes: number;
        max_concepts: number;
        exam_date?: string;
        chapter_id?: string;
        topic_id?: string;
      } = {
        exam_id: exam.id,
        mode,
        target_minutes: minutes,
        max_concepts: 20,
      };
      if (examDate) args.exam_date = examDate;
      if (needsId === "chapter") args.chapter_id = refId.trim();
      if (needsId === "topic") args.topic_id = refId.trim();
      return buildRevisionPack({ data: args });
    },
    onSuccess: (res) => {
      setPack(res);
      setCovered(new Set());
      setAnalysis(null);
      if (exam?.id) {
        void logRevisionPackGeneration({
          data: {
            exam_id: exam.id,
            mode,
            concept_count: res.coverage.concept_count,
            canonical_count: res.canonical_pyqs.length,
            variant_count: res.variants.length,
            high_yield_share: res.coverage.high_yield_share,
            target_minutes: res.target_minutes,
          },
        }).catch(() => undefined);
      }
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const finish = useMutation({
    mutationFn: async () => {
      if (!pack) throw new Error("Generate a pack first");
      const res = await revisionCompletion({
        data: { pack, covered_concept_ids: [...covered] },
      });
      return res;
    },
    onSuccess: (res) => {
      setAnalysis(res);
      if (exam?.id && pack) {
        void logRevisionPackGeneration({
          data: {
            exam_id: exam.id,
            mode: pack.mode,
            concept_count: pack.coverage.concept_count,
            canonical_count: pack.canonical_pyqs.length,
            variant_count: pack.variants.length,
            high_yield_share: pack.coverage.high_yield_share,
            target_minutes: pack.target_minutes,
            readiness_delta: res.readiness_delta,
            completion_share: res.coverage_share,
          },
        }).catch(() => undefined);
      }
    },
    onError: (e) => toast.error((e as Error).message),
  });

  const busy = build.isPending || finish.isPending;
  const canonicalsByConcept = useMemo(() => {
    const m = new Map<string, typeof pack extends null ? never : RevisionPack["canonical_pyqs"]>();
    if (pack) {
      for (const q of pack.canonical_pyqs) {
        const k = q.concept_id ?? "_";
        const arr = m.get(k) ?? [];
        arr.push(q);
        m.set(k, arr);
      }
    }
    return m;
  }, [pack]);

  return (
    <AppShell>
      <PageCanvas>
        <PageShell>
          <button
            type="button"
            onClick={() =>
              navigate({ to: "/ai/quiz-studio", search: { view: "library" } as never })
            }
            className="mb-3 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Back
          </button>
          <PageHeader
            eyebrow="Revision Studio"
            title="Exam-aware revision, built from your PYQ intelligence"
            subtitle={
              hasSelection
                ? `Priority = importance + mastery + mistakes + staleness${examDate ? " + exam urgency" : ""}. Every recommendation is explainable.`
                : "Select an exam to unlock PYQ-weighted revision packs."
            }
          />

          {!hasSelection ? (
            <div className="rounded-2xl border border-border bg-card p-6 text-sm text-muted-foreground">
              <Link to="/exam-studio" className="font-semibold text-brand hover:underline">
                Pick your target exam →
              </Link>
            </div>
          ) : (
            <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-500/5 to-teal-500/5 p-5 sm:p-6">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400 mb-1">
                    Adaptive Engine
                  </div>
                  <h3 className="font-heading text-xl font-semibold">
                    Revise like the exam is tomorrow — even if it's not
                  </h3>
                </div>
                {examDate ? (
                  <div className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    Exam:{" "}
                    {new Date(examDate).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </div>
                ) : null}
              </div>

              {/* Mode grid */}
              <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
                {MODES.map((m) => {
                  const Icon = m.icon;
                  const active = m.id === mode;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMode(m.id);
                        setPack(null);
                        setAnalysis(null);
                        setRefId("");
                      }}
                      className={`rounded-xl border p-3 text-left transition ${
                        active
                          ? "border-emerald-500 bg-emerald-500/10 shadow-sm"
                          : "border-border bg-card hover:border-emerald-400/50"
                      }`}
                    >
                      <Icon
                        className={`size-4 ${active ? "text-emerald-600 dark:text-emerald-400" : "text-muted-foreground"}`}
                      />
                      <div className="mt-1.5 text-sm font-semibold leading-tight">{m.label}</div>
                      <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                        {m.hint}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Controls */}
              <div className="mt-5 flex flex-wrap items-end gap-3">
                <label className="flex flex-col text-xs font-semibold text-muted-foreground">
                  Target minutes
                  <input
                    type="number"
                    min={10}
                    max={180}
                    value={minutes}
                    onChange={(e) => {
                      setMinutes(Math.max(10, Math.min(180, Number(e.target.value) || 45)));
                      setPack(null);
                      setAnalysis(null);
                    }}
                    className="mt-1 w-28 rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground"
                  />
                </label>
                {needsId ? (
                  <label className="flex flex-1 min-w-[220px] flex-col text-xs font-semibold text-muted-foreground">
                    {needsId === "chapter" ? "Chapter" : "Topic"} ID (UUID)
                    <input
                      type="text"
                      value={refId}
                      onChange={(e) => {
                        setRefId(e.target.value);
                        setPack(null);
                        setAnalysis(null);
                      }}
                      placeholder="Paste UUID from your syllabus…"
                      className="mt-1 rounded-lg border border-border bg-background px-3 py-2 text-sm font-mono text-foreground placeholder:text-muted-foreground"
                    />
                  </label>
                ) : null}
                <button
                  type="button"
                  onClick={() => build.mutate()}
                  disabled={!canBuild || busy}
                  className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-600 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {build.isPending ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Sparkles className="size-4" />
                  )}
                  {pack ? "Regenerate pack" : "Build revision pack"}
                </button>
              </div>
            </section>
          )}

          {/* Pack view */}
          {pack ? (
            <section className="mt-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 rounded-2xl border border-border bg-card p-4">
                <Stat k="Concepts" v={String(pack.coverage.concept_count)} />
                <Stat k="Chapters" v={String(pack.coverage.chapter_count)} />
                <Stat k="Canonical PYQs" v={String(pack.canonical_pyqs.length)} />
                <Stat k="Minutes" v={`${pack.coverage.total_minutes} / ${pack.target_minutes}`} />
              </div>

              <details className="rounded-2xl border border-border bg-card p-4">
                <summary className="cursor-pointer text-sm font-semibold">Why this pack?</summary>
                <ul className="mt-2 space-y-1 pl-4 text-xs text-muted-foreground list-disc">
                  {pack.explanation.mode_reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </details>

              <ol className="space-y-3">
                {pack.concepts.map((c) => {
                  const isCovered = covered.has(c.concept_id);
                  const canonicals = canonicalsByConcept.get(c.concept_id) ?? [];
                  return (
                    <li key={c.concept_id} className="rounded-2xl border border-border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                              <Brain className="size-3" /> Priority {c.score}
                            </span>
                            <span className="text-[11px] text-muted-foreground">
                              Mastery {Math.round(c.mastery * 100)}% · ~{c.recommended_minutes} min
                            </span>
                          </div>
                          <div className="mt-1 font-heading text-base font-semibold truncate">
                            Concept {c.concept_id.slice(0, 8)}…
                          </div>
                          <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                            {c.reasons.map((r, i) => (
                              <li key={i}>· {r}</li>
                            ))}
                          </ul>
                          {canonicals.length > 0 ? (
                            <div className="mt-2 text-xs text-muted-foreground">
                              <span className="font-semibold text-foreground">Canonical PYQs:</span>{" "}
                              {canonicals.map((q) => `${q.year ?? "?"}`).join(" · ")}
                            </div>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setCovered((prev) => {
                              const next = new Set(prev);
                              if (next.has(c.concept_id)) next.delete(c.concept_id);
                              else next.add(c.concept_id);
                              return next;
                            })
                          }
                          className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                            isCovered
                              ? "bg-emerald-600 text-white"
                              : "border border-border bg-background text-muted-foreground hover:text-foreground"
                          }`}
                        >
                          {isCovered ? "Revised" : "Mark revised"}
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ol>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => finish.mutate()}
                  disabled={busy || covered.size === 0}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-emerald-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-50"
                >
                  {finish.isPending ? <Loader2 className="size-4 animate-spin" /> : null}
                  Finish session ({covered.size}/{pack.concepts.length})
                </button>
                <Link
                  to="/ai/quiz-studio"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-sm font-semibold hover:bg-surface"
                >
                  Practice these in Quiz Studio <ChevronRight className="size-4" />
                </Link>
              </div>
            </section>
          ) : null}

          {/* Completion analysis */}
          {analysis ? (
            <section className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-5">
              <h3 className="font-heading text-lg font-semibold">Session complete</h3>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Stat k="Coverage" v={`${Math.round(analysis.coverage_share * 100)}%`} />
                <Stat k="High-yield done" v={String(analysis.covered_high_yield)} />
                <Stat k="Remaining HY" v={String(analysis.remaining_high_yield.length)} />
                <Stat
                  k="Readiness"
                  v={`${Math.round(analysis.new_readiness * 100)}% (+${Math.round(analysis.readiness_delta * 100)})`}
                />
              </div>
              <ul className="mt-3 space-y-1 pl-4 text-xs text-muted-foreground list-disc">
                {analysis.reasons.map((r, i) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl border border-border bg-card p-3 text-sm">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Next session
                </div>
                <div className="mt-1 font-semibold">
                  {analysis.next_session_hint.mode} · ~{analysis.next_session_hint.minutes} min
                </div>
                <div className="text-xs text-muted-foreground">
                  {analysis.next_session_hint.reason}
                </div>
              </div>
            </section>
          ) : null}
        </PageShell>
      </PageCanvas>
    </AppShell>
  );
}

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{k}</div>
      <div className="mt-0.5 font-semibold">{v}</div>
    </div>
  );
}
