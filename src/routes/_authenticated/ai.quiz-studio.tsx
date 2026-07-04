import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Wand2, Sparkles, Search, Pin, PinOff, Trash2, FolderPlus, Folder, Plus,
  BarChart3, ListChecks, PlayCircle, Clock, Grid3x3, List as ListIcon,
  ArrowLeft, ChevronRight, Star, Timer,
  TrendingUp, Layers,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/site/app-shell";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { AttemptRunner } from "@/components/quiz/attempt-runner";
import { ResultsView } from "@/components/quiz/results-view";
import type { QuizPayload, QuizQuestion, QuizSettings, UserAnswer } from "@/lib/quiz-types";
import {
  PageShell, PageHeader, Section as UiSection, Disclosure, ListRow, PrimaryActionLink,
} from "@/components/ui/page-primitives";

type StudioSearch = {
  view: "library" | "analytics" | "history";
  quiz?: string;
  attempt?: 1;
  results?: string;
  folder?: string;
  q?: string;
  sort: "recent" | "name" | "accuracy";
  layout: "grid" | "list";
};

function validateStudioSearch(raw: Record<string, unknown>): StudioSearch {
  const view = raw.view === "analytics" || raw.view === "history" ? raw.view : "library";
  const sort = raw.sort === "name" || raw.sort === "accuracy" ? raw.sort : "recent";
  const layout = raw.layout === "list" ? "list" : "grid";
  const str = (v: unknown) => (typeof v === "string" && v ? v : undefined);
  return {
    view,
    sort,
    layout,
    quiz: str(raw.quiz),
    attempt: raw.attempt === 1 || raw.attempt === "1" ? 1 : undefined,
    results: str(raw.results),
    folder: str(raw.folder),
    q: str(raw.q),
  };
}

export const Route = createFileRoute("/_authenticated/ai/quiz-studio")({
  head: () => ({ meta: [
    { title: "Quiz Studio — Anusandhan" },
    { name: "description", content: "Your unified home for AI-generated quizzes: library, attempts, analytics, and history." },
  ] }),
  validateSearch: validateStudioSearch,
  component: QuizStudioPage,
});

type QuizRow = {
  id: string;
  title: string;
  source_type: string;
  source_content: string | null;
  pinned: boolean;
  folder_id: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  questions: QuizQuestion[];
  settings: QuizSettings;
};

type AttemptRow = {
  id: string;
  quiz_id: string;
  status: string;
  score: number | null;
  accuracy: number | null;
  correct_count: number | null;
  total_count: number | null;
  time_taken_seconds: number;
  current_index: number;
  answers: any;
  flagged: any;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

function QuizStudioPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const search = Route.useSearch();

  const quizzesQ = useQuery({
    queryKey: ["studio-quizzes", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_generated_quizzes")
        .select("*")
        .order("pinned", { ascending: false })
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as QuizRow[];
    },
  });

  const foldersQ = useQuery({
    queryKey: ["studio-folders", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_quiz_folders").select("*").order("created_at");
      if (error) throw error;
      return data ?? [];
    },
  });

  const attemptsQ = useQuery({
    queryKey: ["studio-attempts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_quiz_attempts")
        .select("*").order("updated_at", { ascending: false }).limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as AttemptRow[];
    },
  });

  const quizzes = quizzesQ.data ?? [];
  const folders = foldersQ.data ?? [];
  const attempts = attemptsQ.data ?? [];

  const inProgressByQuiz = useMemo(() => {
    const m = new Map<string, AttemptRow>();
    for (const a of attempts) if (a.status === "in_progress" && !m.has(a.quiz_id)) m.set(a.quiz_id, a);
    return m;
  }, [attempts]);

  const lastInProgress = useMemo(() => attempts.find((a) => a.status === "in_progress"), [attempts]);

  const activeQuiz = search.quiz ? quizzes.find((q) => q.id === search.quiz) ?? null : null;

  // Runner view
  if (activeQuiz && search.attempt === 1) {
    return <RunnerShell quiz={activeQuiz} resumeAttemptId={inProgressByQuiz.get(activeQuiz.id)?.id} onDone={(attId) => navigate({ to: "/ai/quiz-studio", search: { view: "library", quiz: activeQuiz.id, results: attId } as any })} onExit={() => navigate({ to: "/ai/quiz-studio", search: { view: "library" } as any })} />;
  }

  // Results view
  if (activeQuiz && search.results) {
    return <ResultsShell quiz={activeQuiz} attemptId={search.results} onBack={() => navigate({ to: "/ai/quiz-studio", search: { view: "library" } as any })} onRetake={() => navigate({ to: "/ai/quiz-studio", search: { quiz: activeQuiz.id, attempt: 1 } as any })} />;
  }

  return (
    <AppShell>
      <HeaderBar search={search} />

      {search.view === "analytics" ? (
        <AnalyticsView attempts={attempts.filter((a) => a.status === "completed")} quizzes={quizzes} />
      ) : search.view === "history" ? (
        <HistoryView attempts={attempts} quizzes={quizzes} />
      ) : (
        <LibraryView
          quizzes={quizzes}
          folders={folders}
          attempts={attempts}
          lastInProgress={lastInProgress}
          search={search}
          onTogglePin={async (id, next) => {
            await supabase.from("ai_generated_quizzes").update({ pinned: next }).eq("id", id);
            qc.invalidateQueries({ queryKey: ["studio-quizzes"] });
          }}
          onDelete={async (id) => {
            if (!confirm("Delete this quiz? Its attempts stay in history.")) return;
            await supabase.from("ai_generated_quizzes").delete().eq("id", id);
            qc.invalidateQueries({ queryKey: ["studio-quizzes"] });
            toast.success("Quiz deleted");
          }}
          onCreateFolder={async () => {
            const name = prompt("Folder name")?.trim();
            if (!name || !user) return;
            await supabase.from("ai_quiz_folders").insert({ user_id: user.id, name });
            qc.invalidateQueries({ queryKey: ["studio-folders"] });
          }}
        />
      )}
    </AppShell>
  );
}

/* ---------------------------------------------------------------- Header --- */

function HeaderBar({ search }: { search: StudioSearch }) {
  const navigate = useNavigate();
  const set = (patch: any) => navigate({ to: "/ai/quiz-studio", search: { ...search, ...patch } as any });

  return (
    <header className="mb-6">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:flex-wrap sm:justify-between">
        <div className="flex min-w-0 items-center gap-3">
          <div className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
            <Wand2 className="size-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-heading text-2xl font-bold sm:text-3xl">Quiz Studio</h1>
            <p className="truncate text-sm text-muted-foreground">Library, attempts, and analytics — one home.</p>
          </div>
        </div>
        <Link
          to="/ai/quiz-generator"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold text-brand-foreground shadow-brand transition hover:scale-[1.02]"
        >
          <Plus className="size-4" /> New Quiz
        </Link>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2" role="tablist" aria-label="Sections">
        {(["library", "analytics", "history"] as const).map((v) => {
          const active = search.view === v;
          const Icon = v === "library" ? ListChecks : v === "analytics" ? BarChart3 : Clock;
          const label = v[0].toUpperCase() + v.slice(1);
          return (
            <button
              key={v}
              role="tab"
              aria-selected={active}
              onClick={() => set({ view: v })}
              className={`inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-sm font-semibold transition ${
                active ? "border-brand bg-brand-soft text-brand" : "border-border text-muted-foreground hover:bg-surface"
              }`}
            >
              <Icon className="size-4" /> {label}
            </button>
          );
        })}

        {search.view === "library" && (
          <>
            <div className="flex-1" />
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                aria-label="Search quizzes"
                defaultValue={search.q ?? ""}
                onChange={(e) => set({ q: e.target.value || undefined })}
                placeholder="Search quizzes…"
                className="h-10 min-w-[220px] rounded-xl border border-border bg-card pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
              />
            </div>
            <select
              aria-label="Sort"
              value={search.sort}
              onChange={(e) => set({ sort: e.target.value })}
              className="h-10 rounded-xl border border-border bg-card px-3 text-sm font-semibold"
            >
              <option value="recent">Recent</option>
              <option value="name">Name</option>
              <option value="accuracy">Accuracy</option>
            </select>
            <div className="flex overflow-hidden rounded-xl border border-border bg-card" role="group" aria-label="Layout">
              <button
                aria-label="Grid view"
                aria-pressed={search.layout === "grid"}
                onClick={() => set({ layout: "grid" })}
                className={`grid h-10 w-10 place-items-center ${search.layout === "grid" ? "bg-brand-soft text-brand" : "text-muted-foreground hover:bg-surface"}`}
              >
                <Grid3x3 className="size-4" />
              </button>
              <button
                aria-label="List view"
                aria-pressed={search.layout === "list"}
                onClick={() => set({ layout: "list" })}
                className={`grid h-10 w-10 place-items-center border-l border-border ${search.layout === "list" ? "bg-brand-soft text-brand" : "text-muted-foreground hover:bg-surface"}`}
              >
                <ListIcon className="size-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </header>
  );
}

/* ---------------------------------------------------------------- Library -- */

function LibraryView({
  quizzes, folders, attempts, lastInProgress, search, onTogglePin, onDelete, onCreateFolder,
}: {
  quizzes: QuizRow[]; folders: any[]; attempts: AttemptRow[]; lastInProgress?: AttemptRow;
  search: StudioSearch;
  onTogglePin: (id: string, next: boolean) => void;
  onDelete: (id: string) => void;
  onCreateFolder: () => void;
}) {
  const query = (search.q ?? "").toLowerCase();
  const filtered = useMemo(() => {
    let list = quizzes;
    if (search.folder) list = list.filter((q) => q.folder_id === search.folder);
    if (query) list = list.filter((q) => q.title.toLowerCase().includes(query) || (q.source_content ?? "").toLowerCase().includes(query));
    if (search.sort === "name") list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    else if (search.sort === "accuracy") {
      const acc = accuracyByQuiz(attempts);
      list = [...list].sort((a, b) => (acc.get(b.id) ?? 0) - (acc.get(a.id) ?? 0));
    }
    return list;
  }, [quizzes, attempts, search.folder, search.sort, query]);

  const pinned = filtered.filter((q) => q.pinned);
  const recent = filtered.filter((q) => !q.pinned).slice(0, 8);
  const attemptedIds = new Set(attempts.filter((a) => a.status === "completed").map((a) => a.quiz_id));
  const recentAttempted = filtered.filter((q) => attemptedIds.has(q.id)).slice(0, 8);

  const lastQuiz = lastInProgress ? quizzes.find((q) => q.id === lastInProgress.quiz_id) : null;

  return (
    <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)]">
      {/* Folders rail */}
      <aside className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Folders</div>
          <button onClick={onCreateFolder} aria-label="Create folder" className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-foreground">
            <FolderPlus className="size-4" />
          </button>
        </div>
        <FolderChip label="All quizzes" icon={Layers} active={!search.folder} to={{ folder: undefined }} count={quizzes.length} />
        <FolderChip label="Favorites" icon={Star} active={false} to={{ folder: undefined, sort: "recent" }} count={quizzes.filter((q) => q.pinned).length} highlight />
        {folders.map((f: any) => (
          <FolderChip key={f.id} label={f.name} icon={Folder} active={search.folder === f.id} to={{ folder: f.id }} count={quizzes.filter((q) => q.folder_id === f.id).length} />
        ))}
      </aside>

      <div className="min-w-0 space-y-8">
        {lastQuiz && lastInProgress && (
          <section
            aria-labelledby="continue-heading"
            className="relative overflow-hidden rounded-3xl border border-brand/30 bg-gradient-to-br from-brand-soft to-transparent p-5 sm:p-6"
          >
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-brand">
                  <PlayCircle className="size-3.5" /> Continue last quiz
                </div>
                <h2 id="continue-heading" className="mt-1 truncate font-heading text-lg font-bold">{lastQuiz.title}</h2>
                <div className="mt-1 text-xs text-muted-foreground">
                  {lastInProgress.current_index + 1} / {lastInProgress.total_count ?? lastQuiz.questions.length} questions
                  · {fmtTime(lastInProgress.time_taken_seconds)} elapsed
                </div>
              </div>
              <Link
                to="/ai/quiz-studio"
                search={{ quiz: lastQuiz.id, attempt: 1 } as any}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-4 py-2 text-sm font-bold text-brand-foreground"
              >
                Resume <ChevronRight className="size-4" />
              </Link>
            </div>
          </section>
        )}

        {pinned.length > 0 && (
          <Section title="Favorites" subtitle="Pinned for quick access">
            <QuizGrid layout={search.layout} quizzes={pinned} attempts={attempts} onTogglePin={onTogglePin} onDelete={onDelete} />
          </Section>
        )}

        {recentAttempted.length > 0 && (
          <Section title="Recently attempted">
            <QuizGrid layout={search.layout} quizzes={recentAttempted} attempts={attempts} onTogglePin={onTogglePin} onDelete={onDelete} />
          </Section>
        )}

        <Section title="Recently generated" subtitle={filtered.length === 0 ? undefined : `${filtered.length} total`}>
          {filtered.length === 0 ? (
            <EmptyState />
          ) : (
            <QuizGrid layout={search.layout} quizzes={recent.length ? recent : filtered} attempts={attempts} onTogglePin={onTogglePin} onDelete={onDelete} />
          )}
        </Section>
      </div>
    </div>
  );
}

function FolderChip({ label, icon: Icon, active, to, count, highlight }: { label: string; icon: any; active: boolean; to: any; count: number; highlight?: boolean }) {
  return (
    <Link
      to="/ai/quiz-studio"
      search={(prev: any) => ({ ...prev, ...to })}
      className={`flex min-h-10 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
        active ? "border-brand bg-brand-soft text-brand" : highlight ? "border-warning/30 bg-warning/5 hover:bg-warning/10" : "border-transparent hover:bg-surface"
      }`}
    >
      <span className="flex min-w-0 items-center gap-2">
        <Icon className="size-4 shrink-0" />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 rounded-full bg-surface px-2 py-0.5 text-[11px] font-bold text-muted-foreground">{count}</span>
    </Link>
  );
}

function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={`sec-${title}`}>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 id={`sec-${title}`} className="font-heading text-lg font-bold">{title}</h3>
        {subtitle && <span className="text-xs text-muted-foreground">{subtitle}</span>}
      </div>
      {children}
    </section>
  );
}

function QuizGrid({ layout, quizzes, attempts, onTogglePin, onDelete }: {
  layout: "grid" | "list"; quizzes: QuizRow[]; attempts: AttemptRow[];
  onTogglePin: (id: string, next: boolean) => void; onDelete: (id: string) => void;
}) {
  const bestByQuiz = useMemo(() => {
    const m = new Map<string, number>();
    for (const a of attempts) if (a.status === "completed" && a.accuracy != null) {
      const cur = m.get(a.quiz_id) ?? 0; if (a.accuracy > cur) m.set(a.quiz_id, a.accuracy);
    }
    return m;
  }, [attempts]);

  if (layout === "list") {
    return (
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
        {quizzes.map((q) => {
          const acc = bestByQuiz.get(q.id);
          return (
            <li key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-4 hover:bg-surface/50">
              <Link to="/ai/quiz-studio" search={{ quiz: q.id, attempt: 1 } as any} className="min-w-0">
                <div className="truncate font-heading font-bold">{q.title}</div>
                <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                  <span className="uppercase tracking-wider">{q.source_type}</span>
                  <span>·</span><span>{q.questions.length} questions</span>
                  {acc != null && (<><span>·</span><span className="font-bold text-brand">{Math.round(acc * 100)}% best</span></>)}
                </div>
              </Link>
              <QuizActions q={q} onTogglePin={onTogglePin} onDelete={onDelete} />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {quizzes.map((q) => {
        const acc = bestByQuiz.get(q.id);
        return (
          <article
            key={q.id}
            className="group relative flex flex-col rounded-2xl border border-border bg-card p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md motion-reduce:hover:translate-y-0"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{q.source_type}</div>
              <QuizActions q={q} onTogglePin={onTogglePin} onDelete={onDelete} />
            </div>
            <Link to="/ai/quiz-studio" search={{ quiz: q.id, attempt: 1 } as any} className="mt-1 flex-1">
              <h4 className="font-heading text-base font-bold leading-tight line-clamp-2">{q.title}</h4>
              {q.source_content && <p className="mt-1 line-clamp-2 text-xs text-muted-foreground">{q.source_content}</p>}
            </Link>
            <div className="mt-4 flex flex-wrap items-center gap-2 text-[11px]">
              <Chip>{q.questions.length} Qs</Chip>
              {q.settings?.difficulty && <Chip>{q.settings.difficulty}</Chip>}
              {q.settings?.totalTimerSeconds ? <Chip icon={Timer}>{Math.round(q.settings.totalTimerSeconds / 60)}m</Chip> : null}
              {acc != null && <Chip tone="brand" icon={TrendingUp}>{Math.round(acc * 100)}%</Chip>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function QuizActions({ q, onTogglePin, onDelete }: { q: QuizRow; onTogglePin: (id: string, next: boolean) => void; onDelete: (id: string) => void }) {
  return (
    <div className="flex items-center gap-0.5">
      <button
        onClick={(e) => { e.preventDefault(); onTogglePin(q.id, !q.pinned); }}
        aria-label={q.pinned ? "Unpin" : "Pin"}
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-surface hover:text-brand"
      >
        {q.pinned ? <PinOff className="size-4" /> : <Pin className="size-4" />}
      </button>
      <button
        onClick={(e) => { e.preventDefault(); onDelete(q.id); }}
        aria-label="Delete"
        className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
      >
        <Trash2 className="size-4" />
      </button>
    </div>
  );
}

function Chip({ children, icon: Icon, tone }: { children: React.ReactNode; icon?: any; tone?: "brand" }) {
  const cls = tone === "brand" ? "bg-brand-soft text-brand" : "bg-surface text-muted-foreground";
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${cls}`}>
      {Icon && <Icon className="size-3" />}
      {children}
    </span>
  );
}

function EmptyState() {
  return (
    <div className="rounded-3xl border border-dashed border-border bg-card/40 p-10 text-center">
      <Sparkles className="mx-auto mb-3 size-8 text-brand" />
      <h4 className="font-heading text-lg font-bold">No quizzes yet</h4>
      <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
        Generate a quiz from any topic, PDF, notebook, or exam preset — Raman writes questions with explanations.
      </p>
      <Link to="/ai/quiz-generator" className="mt-4 inline-flex min-h-11 items-center gap-1.5 rounded-full bg-brand px-5 py-2.5 text-sm font-bold text-brand-foreground">
        <Plus className="size-4" /> Create a quiz
      </Link>
    </div>
  );
}

/* --------------------------------------------------------------- Analytics -- */

function AnalyticsView({ attempts, quizzes }: { attempts: AttemptRow[]; quizzes: QuizRow[] }) {
  const stats = useMemo(() => {
    const total = attempts.length;
    const totalQs = attempts.reduce((s, a) => s + (a.total_count ?? 0), 0);
    const correct = attempts.reduce((s, a) => s + (a.correct_count ?? 0), 0);
    const time = attempts.reduce((s, a) => s + a.time_taken_seconds, 0);
    const avgScore = total ? attempts.reduce((s, a) => s + (a.score ?? 0), 0) / total : 0;
    const acc = totalQs ? correct / totalQs : 0;

    // per-source strong/weak
    const bySource = new Map<string, { c: number; t: number }>();
    for (const a of attempts) {
      const q = quizzes.find((x) => x.id === a.quiz_id); if (!q) continue;
      const e = bySource.get(q.source_type) ?? { c: 0, t: 0 };
      e.c += a.correct_count ?? 0; e.t += a.total_count ?? 0;
      bySource.set(q.source_type, e);
    }
    const sources = [...bySource.entries()].map(([k, v]) => ({ label: k, pct: v.t ? v.c / v.t : 0, n: v.t }));
    sources.sort((a, b) => b.pct - a.pct);

    // 7-day trend (accuracy per day)
    const days: { date: string; pct: number }[] = [];
    const now = new Date();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now); d.setDate(d.getDate() - i); d.setHours(0, 0, 0, 0);
      const next = new Date(d); next.setDate(next.getDate() + 1);
      const same = attempts.filter((a) => a.completed_at && new Date(a.completed_at) >= d && new Date(a.completed_at) < next);
      const t = same.reduce((s, a) => s + (a.total_count ?? 0), 0);
      const c = same.reduce((s, a) => s + (a.correct_count ?? 0), 0);
      days.push({ date: d.toLocaleDateString(undefined, { weekday: "short" }), pct: t ? c / t : 0 });
    }

    return { total, totalQs, correct, time, avgScore, acc, sources, days };
  }, [attempts, quizzes]);

  if (attempts.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card p-10 text-center">
        <BarChart3 className="mx-auto mb-3 size-8 text-brand" />
        <h4 className="font-heading text-lg font-bold">No analytics yet</h4>
        <p className="mt-1 text-sm text-muted-foreground">Complete a quiz to unlock accuracy trends and topic insights.</p>
      </div>
    );
  }

  const maxPct = Math.max(...stats.days.map((d) => d.pct), 0.1);

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Overall accuracy" value={`${Math.round(stats.acc * 100)}%`} />
        <StatCard label="Average score" value={stats.avgScore.toFixed(1)} />
        <StatCard label="Questions solved" value={String(stats.correct)} sub={`of ${stats.totalQs}`} />
        <StatCard label="Time spent" value={fmtHuman(stats.time)} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-5">
          <h4 className="mb-4 font-heading text-base font-bold">7-day trend</h4>
          <div className="flex items-end gap-2" style={{ height: 160 }}>
            {stats.days.map((d, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg bg-brand/80 transition"
                    style={{ height: `${Math.max(4, (d.pct / maxPct) * 100)}%` }}
                    aria-label={`${d.date}: ${Math.round(d.pct * 100)}%`}
                  />
                </div>
                <div className="text-[10px] font-semibold text-muted-foreground">{d.date}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5">
          <h4 className="mb-4 font-heading text-base font-bold">By source</h4>
          <div className="space-y-3">
            {stats.sources.map((s) => (
              <div key={s.label}>
                <div className="flex items-center justify-between text-xs font-semibold">
                  <span className="uppercase tracking-wider text-muted-foreground">{s.label}</span>
                  <span>{Math.round(s.pct * 100)}% · {s.n} Qs</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface">
                  <div className="h-full bg-brand transition-all" style={{ width: `${s.pct * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-4">
      <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{label}</div>
      <div className="mt-1 font-heading text-2xl font-bold">{value}</div>
      {sub && <div className="mt-0.5 text-[11px] text-muted-foreground">{sub}</div>}
    </div>
  );
}

/* ----------------------------------------------------------------- History -- */

function HistoryView({ attempts, quizzes }: { attempts: AttemptRow[]; quizzes: QuizRow[] }) {
  const [query, setQuery] = useState("");
  const filter = query.toLowerCase();
  const rows = useMemo(() => {
    return attempts
      .map((a) => ({ a, q: quizzes.find((x) => x.id === a.quiz_id) }))
      .filter((r) => r.q && (!filter || r.q.title.toLowerCase().includes(filter)))
      .sort((x, y) => new Date(y.a.updated_at).getTime() - new Date(x.a.updated_at).getTime());
  }, [attempts, quizzes, filter]);

  if (rows.length === 0) {
    return (
      <div className="rounded-3xl border border-border bg-card p-10 text-center">
        <Clock className="mx-auto mb-3 size-8 text-brand" />
        <h4 className="font-heading text-lg font-bold">No attempts yet</h4>
        <p className="mt-1 text-sm text-muted-foreground">Start a quiz — every attempt lands here with resume support.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search history…"
          aria-label="Search history"
          className="h-10 w-full rounded-xl border border-border bg-card pl-9 pr-3 text-sm focus:border-brand focus:outline-none"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        <div className="hidden grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_auto] gap-3 border-b border-border bg-surface/50 px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground sm:grid">
          <span>Quiz</span><span>Source</span><span>Score</span><span>Accuracy</span><span>Last opened</span><span></span>
        </div>
        <ul className="divide-y divide-border">
          {rows.map(({ a, q }) => (
            <li key={a.id} className="grid gap-2 p-4 sm:grid-cols-[minmax(0,2fr)_1fr_1fr_1fr_1fr_auto] sm:items-center sm:gap-3">
              <div className="min-w-0">
                <div className="truncate font-heading font-bold">{q!.title}</div>
                <div className="mt-0.5 text-[11px] text-muted-foreground">
                  {q!.questions.length} Qs · {q!.settings?.difficulty ?? "—"}
                </div>
              </div>
              <div className="text-xs uppercase tracking-wider text-muted-foreground sm:text-sm">{q!.source_type}</div>
              <div className="text-sm font-bold">{a.status === "completed" ? (a.score?.toFixed(1) ?? "—") : "—"}</div>
              <div className="text-sm">
                {a.status === "completed" && a.accuracy != null ? (
                  <span className="font-bold text-brand">{Math.round(a.accuracy * 100)}%</span>
                ) : (
                  <StatusPill status={a.status} />
                )}
              </div>
              <div className="text-xs text-muted-foreground">{new Date(a.updated_at).toLocaleString()}</div>
              <div className="flex items-center gap-1.5">
                {a.status === "in_progress" ? (
                  <Link to="/ai/quiz-studio" search={{ quiz: q!.id, attempt: 1 } as any} className="inline-flex min-h-9 items-center gap-1 rounded-lg bg-brand px-3 py-1.5 text-xs font-bold text-brand-foreground">
                    <PlayCircle className="size-3.5" /> Resume
                  </Link>
                ) : (
                  <Link to="/ai/quiz-studio" search={{ quiz: q!.id, results: a.id } as any} className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-bold hover:bg-surface">
                    Open
                  </Link>
                )}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const tone = status === "in_progress" ? "bg-warning/15 text-warning" : status === "completed" ? "bg-success/15 text-success" : "bg-surface text-muted-foreground";
  return <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${tone}`}>{status.replace("_", " ")}</span>;
}

/* ------------------------------------------------------------- Runner/Result */

function RunnerShell({ quiz, resumeAttemptId, onDone, onExit }: {
  quiz: QuizRow; resumeAttemptId?: string; onDone: (attemptId: string) => void; onExit: () => void;
}) {
  const payload: QuizPayload = { title: quiz.title, questions: quiz.questions, settings: quiz.settings };
  return (
    <AppShell>
      <button onClick={onExit} className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Studio
      </button>
      <AttemptRunner quizId={quiz.id} payload={payload} onComplete={onDone} resumeAttemptId={resumeAttemptId} />
    </AppShell>
  );
}

function ResultsShell({ quiz, attemptId, onBack, onRetake }: {
  quiz: QuizRow; attemptId: string; onBack: () => void; onRetake: () => void;
}) {
  const { data: attempt, isLoading } = useQuery({
    queryKey: ["studio-attempt", attemptId],
    queryFn: async () => {
      const { data, error } = await supabase.from("ai_quiz_attempts").select("*").eq("id", attemptId).maybeSingle();
      if (error) throw error;
      return data as unknown as AttemptRow | null;
    },
  });

  return (
    <AppShell>
      <button onClick={onBack} className="mb-4 inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 py-2 text-sm font-semibold text-muted-foreground hover:bg-surface hover:text-foreground">
        <ArrowLeft className="size-4" /> Back to Studio
      </button>
      {isLoading || !attempt ? (
        <div className="rounded-3xl border border-border bg-card p-10 text-center text-sm text-muted-foreground">Loading results…</div>
      ) : (
        <ResultsView
          payload={{ title: quiz.title, questions: quiz.questions, settings: quiz.settings }}
          answers={(attempt.answers as Record<string, UserAnswer>) || {}}
          flagged={(attempt.flagged as Record<string, boolean>) || {}}
          timeTakenSeconds={attempt.time_taken_seconds}
          onRetake={onRetake}
        />
      )}
    </AppShell>
  );
}

/* ------------------------------------------------------------------ Helpers */

function accuracyByQuiz(attempts: AttemptRow[]) {
  const m = new Map<string, number>();
  for (const a of attempts) if (a.status === "completed" && a.accuracy != null) {
    const cur = m.get(a.quiz_id) ?? 0; if (a.accuracy > cur) m.set(a.quiz_id, a.accuracy);
  }
  return m;
}

function fmtTime(s: number) { const m = Math.floor(s / 60); const r = s % 60; return `${m}:${String(r).padStart(2, "0")}`; }
function fmtHuman(s: number) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60); if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60); return `${h}h ${m % 60}m`;
}
