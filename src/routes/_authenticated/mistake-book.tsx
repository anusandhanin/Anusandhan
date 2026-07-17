import { createFileRoute, useRouter, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import {
  AlertTriangle, CheckCircle2, Trash2, Filter, BookOpen, RefreshCw,
  Layers, FileText, Play, Archive, X, ArrowRight, ArrowLeft, Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import {
  listMistakes, resolveMistake, deleteMistake,
  bulkResolveMistakes, bulkDeleteMistakes, recordMistakePractice,
  type Mistake,
} from "@/lib/intelligence.functions";
import {
  generateFlashcardsFromMistakes, generateNotesFromMistakes,
  masteryStage, stageLabel, stageTone,
} from "@/lib/mistakes-to-assets";
import { useAuth } from "@/lib/auth";
import { toast } from "sonner";

type Scope = "due" | "open" | "resolved" | "all";
type Sort = "recent" | "hardest" | "most-repeated" | "mastery-low";

export const Route = createFileRoute("/_authenticated/mistake-book")({
  head: () => ({
    meta: [
      { title: "Mistake Book — Anusandhan" },
      { name: "description", content: "Every mistake, captured, explained, and scheduled for review. Turn errors into mastery." },
      { property: "og:title", content: "Mistake Book — Anusandhan" },
      { property: "og:description", content: "Raman's spaced review journal for every quiz question you missed." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8"><Card className="p-6">
          <h2 className="text-lg font-semibold">Couldn't load your Mistake Book</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </Card></div>
      </AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: MistakeBookPage,
});

function MistakeBookPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const call = useServerFn(listMistakes);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["mistakes"], queryFn: () => call() });

  const [subject, setSubject] = useState<string>("all");
  const [difficulty, setDifficulty] = useState<string>("all");
  const [scope, setScope] = useState<Scope>("due");
  const [sort, setSort] = useState<Sort>("recent");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [practiceOpen, setPracticeOpen] = useState(false);

  const resolveFn = useServerFn(resolveMistake);
  const deleteFn = useServerFn(deleteMistake);
  const bulkResolveFn = useServerFn(bulkResolveMistakes);
  const bulkDeleteFn = useServerFn(bulkDeleteMistakes);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["mistakes"] });
  const resolveMut = useMutation({
    mutationFn: (v: { id: string; resolved: boolean }) => resolveFn({ data: v }),
    onSuccess: () => { invalidate(); toast.success("Updated"); },
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => { invalidate(); toast.success("Removed"); },
  });
  const bulkArchive = useMutation({
    mutationFn: (ids: string[]) => bulkResolveFn({ data: { ids, resolved: true } }),
    onSuccess: (r: any) => { invalidate(); setSelected(new Set()); toast.success(`Archived ${r?.count ?? ""} mistakes`); },
  });
  const bulkRemove = useMutation({
    mutationFn: (ids: string[]) => bulkDeleteFn({ data: { ids } }),
    onSuccess: (r: any) => { invalidate(); setSelected(new Set()); toast.success(`Removed ${r?.count ?? ""} mistakes`); },
  });
  const genFlashcards = useMutation({
    mutationFn: async (ms: Mistake[]) => {
      if (!user) throw new Error("Sign in to generate flashcards");
      return generateFlashcardsFromMistakes(user.id, ms);
    },
    onSuccess: ({ count }) => {
      toast.success(`🧠 ${count} flashcards ready`, {
        action: { label: "Open", onClick: () => navigate({ to: "/ai/flashcards-studio" }) },
      });
      setSelected(new Set());
    },
    onError: (e: any) => toast.error(e?.message || "Couldn't generate flashcards"),
  });
  const genNotes = useMutation({
    mutationFn: async (ms: Mistake[]) => {
      if (!user) throw new Error("Sign in to generate notes");
      return generateNotesFromMistakes(user.id, ms);
    },
    onSuccess: () => {
      toast.success("📝 Study notes ready", {
        action: { label: "Open", onClick: () => navigate({ to: "/notes" }) },
      });
      setSelected(new Set());
    },
    onError: (e: any) => toast.error(e?.message || "Couldn't generate notes"),
  });

  const items: Mistake[] = data ?? [];
  const subjects = useMemo(
    () => Array.from(new Set(items.map((m) => m.subject).filter(Boolean))) as string[],
    [items],
  );

  const now = Date.now();
  const filtered = useMemo(() => {
    let arr = items.filter((m) => {
      if (subject !== "all" && m.subject !== subject) return false;
      if (difficulty !== "all" && String(m.difficulty) !== difficulty) return false;
      if (scope === "due" && (m.resolved_at || new Date(m.next_review_at).getTime() > now)) return false;
      if (scope === "open" && m.resolved_at) return false;
      if (scope === "resolved" && !m.resolved_at) return false;
      if (q && !m.question_text.toLowerCase().includes(q.toLowerCase())) return false;
      return true;
    });
    arr = [...arr].sort((a, b) => {
      switch (sort) {
        case "hardest": return (b.difficulty ?? 0) - (a.difficulty ?? 0);
        case "most-repeated": return (b.frequency ?? 0) - (a.frequency ?? 0);
        case "mastery-low": return Number(a.mastery ?? 0) - Number(b.mastery ?? 0);
        case "recent":
        default: return new Date(b.last_seen_at).getTime() - new Date(a.last_seen_at).getTime();
      }
    });
    return arr;
  }, [items, subject, difficulty, scope, q, sort, now]);

  const stats = useMemo(() => ({
    total: items.length,
    due: items.filter((m) => !m.resolved_at && new Date(m.next_review_at).getTime() <= now).length,
    resolved: items.filter((m) => m.resolved_at).length,
  }), [items, now]);

  const selectedMistakes = useMemo(
    () => filtered.filter((m) => selected.has(m.id)),
    [filtered, selected],
  );

  const toggleAll = () => {
    if (selected.size === filtered.length) setSelected(new Set());
    else setSelected(new Set(filtered.map((m) => m.id)));
  };
  const toggleOne = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  return (
    <AppShell>
      <PageCanvas>
      <PageShell>
        <PageHeader
          eyebrow="Intelligence Suite"
          title="Mistake Book"
          subtitle="Every wrong answer is captured with the correct one, graded by mastery, and scheduled for spaced review by Raman."
        />

        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Total mistakes" value={stats.total} />
          <StatCard label="Due for review" value={stats.due} accent />
          <StatCard label="Resolved" value={stats.resolved} />
        </div>

        <Section title="Filters">
          <div className="flex flex-col lg:flex-row gap-3 lg:items-center flex-wrap">
            <div className="flex items-center gap-2 text-sm text-muted-foreground"><Filter className="size-4" /> Filter</div>
            <Select value={scope} onValueChange={(v: any) => setScope(v)}>
              <SelectTrigger className="w-full sm:w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="due">Due now</SelectItem>
                <SelectItem value="open">Unresolved</SelectItem>
                <SelectItem value="resolved">Resolved</SelectItem>
                <SelectItem value="all">All</SelectItem>
              </SelectContent>
            </Select>
            <Select value={subject} onValueChange={setSubject}>
              <SelectTrigger className="w-full sm:w-44"><SelectValue placeholder="All subjects" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All subjects</SelectItem>
                {subjects.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
              </SelectContent>
            </Select>
            <Select value={difficulty} onValueChange={setDifficulty}>
              <SelectTrigger className="w-full sm:w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Any difficulty</SelectItem>
                <SelectItem value="1">1 · Easy</SelectItem>
                <SelectItem value="2">2</SelectItem>
                <SelectItem value="3">3 · Medium</SelectItem>
                <SelectItem value="4">4</SelectItem>
                <SelectItem value="5">5 · Hard</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sort} onValueChange={(v: any) => setSort(v)}>
              <SelectTrigger className="w-full sm:w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="recent">Most recent</SelectItem>
                <SelectItem value="hardest">Hardest first</SelectItem>
                <SelectItem value="most-repeated">Most repeated</SelectItem>
                <SelectItem value="mastery-low">Lowest mastery</SelectItem>
              </SelectContent>
            </Select>
            <Input placeholder="Search questions…" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1 min-w-[200px]" />
          </div>
        </Section>

        {isLoading ? (
          <LoadingState label="Loading your mistakes…" />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="size-8" />}
            title="Nothing to review right now"
            description="Take a quiz — Raman will automatically log any question you miss and schedule it for spaced review."
            action={<Link to="/quizzes"><Button>Browse quizzes</Button></Link>}
          />
        ) : (
          <Section
            title={`${filtered.length} ${filtered.length === 1 ? "mistake" : "mistakes"}`}
            action={
              <button
                onClick={toggleAll}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                {selected.size === filtered.length ? "Clear selection" : "Select all"}
              </button>
            }
          >
            <div className="space-y-3">
              {filtered.map((m) => (
                <MistakeRow
                  key={m.id} m={m}
                  checked={selected.has(m.id)}
                  onToggle={() => toggleOne(m.id)}
                  onResolve={(r) => resolveMut.mutate({ id: m.id, resolved: r })}
                  onDelete={() => deleteMut.mutate(m.id)}
                />
              ))}
            </div>
          </Section>
        )}

        {selected.size > 0 && (
          <BulkActionBar
            count={selected.size}
            busy={genFlashcards.isPending || genNotes.isPending || bulkArchive.isPending || bulkRemove.isPending}
            onPractice={() => setPracticeOpen(true)}
            onFlashcards={() => genFlashcards.mutate(selectedMistakes)}
            onNotes={() => genNotes.mutate(selectedMistakes)}
            onArchive={() => bulkArchive.mutate([...selected])}
            onRemove={() => bulkRemove.mutate([...selected])}
            onClear={() => setSelected(new Set())}
          />
        )}

        {practiceOpen && (
          <PracticeModal
            mistakes={selectedMistakes.length ? selectedMistakes : filtered}
            onClose={() => { setPracticeOpen(false); invalidate(); }}
          />
        )}
      </PageShell>
          </PageCanvas>
    </AppShell>
  );
}

function StatCard({ label, value, accent }: { label: string; value: number; accent?: boolean }) {
  return (
    <Card className={`p-4 ${accent ? "border-brand/40 bg-brand/5" : ""}`}>
      <div className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
    </Card>
  );
}

function MistakeRow({ m, checked, onToggle, onResolve, onDelete }: {
  m: Mistake; checked: boolean; onToggle: () => void;
  onResolve: (r: boolean) => void; onDelete: () => void;
}) {
  const overdue = !m.resolved_at && new Date(m.next_review_at).getTime() < Date.now();
  const stage = masteryStage(m);
  return (
    <Card className={`p-4 sm:p-5 transition ${checked ? "ring-2 ring-brand/60" : ""}`}>
      <div className="flex items-start gap-3">
        <div className="pt-1">
          <Checkbox checked={checked} onCheckedChange={onToggle} aria-label="Select mistake" />
        </div>
        <div className={`mt-0.5 rounded-full p-1.5 ${m.resolved_at ? "bg-emerald-500/15 text-emerald-600" : overdue ? "bg-amber-500/15 text-amber-600" : "bg-muted"}`}>
          {m.resolved_at ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {m.subject && <Badge variant="secondary" className="text-xs">{m.subject}</Badge>}
            <Badge variant="outline" className={`text-xs ${stageTone(stage)}`}>{stageLabel(stage)} · {Math.round(Number(m.mastery ?? 0) * 100)}%</Badge>
            <Badge variant="outline" className="text-xs">Difficulty {m.difficulty}</Badge>
            <Badge variant="outline" className="text-xs">Missed × {m.frequency}</Badge>
            {overdue && <Badge className="text-xs bg-amber-500/20 text-amber-700 border-amber-500/30">Due</Badge>}
          </div>
          <div className="text-sm font-medium leading-snug">{m.question_text}</div>
          <div className="mt-2 grid sm:grid-cols-2 gap-2 text-sm">
            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Correct</div>
              <div className="text-emerald-800 dark:text-emerald-300">{m.correct_answer ?? "—"}</div>
            </div>
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2">
              <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Your answer</div>
              <div className="text-rose-800 dark:text-rose-300">{m.user_answer ?? "—"}</div>
            </div>
          </div>
          {m.explanation && (
            <div className="mt-2 rounded-lg border border-border/70 bg-surface/40 px-3 py-2 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground">Raman:</span> {m.explanation}
            </div>
          )}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span>Last seen {new Date(m.last_seen_at).toLocaleDateString()}</span>
            <span>·</span>
            <span>Next review {new Date(m.next_review_at).toLocaleDateString()}</span>
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {m.resolved_at ? (
          <Button size="sm" variant="outline" onClick={() => onResolve(false)}><RefreshCw className="size-3.5 mr-1" /> Reopen</Button>
        ) : (
          <Button size="sm" onClick={() => onResolve(true)}><CheckCircle2 className="size-3.5 mr-1" /> Mark mastered</Button>
        )}
        {m.quiz_id && (
          <Link to="/quiz/$id" params={{ id: m.quiz_id }}>
            <Button size="sm" variant="outline"><BookOpen className="size-3.5 mr-1" /> Retake quiz</Button>
          </Link>
        )}
        <Button size="sm" variant="ghost" onClick={onDelete}><Trash2 className="size-3.5 mr-1" /> Remove</Button>
      </div>
    </Card>
  );
}

function BulkActionBar({ count, busy, onPractice, onFlashcards, onNotes, onArchive, onRemove, onClear }: {
  count: number; busy: boolean;
  onPractice: () => void; onFlashcards: () => void; onNotes: () => void;
  onArchive: () => void; onRemove: () => void; onClear: () => void;
}) {
  return (
    <div className="sticky bottom-4 z-30 mx-auto max-w-3xl">
      <Card className="p-3 shadow-lg border-brand/40 bg-card/95 backdrop-blur">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold px-2">{count} selected</span>
          <div className="flex flex-wrap gap-2 flex-1 justify-end">
            <Button size="sm" onClick={onPractice} disabled={busy}>
              <Play className="size-3.5 mr-1" /> Practice
            </Button>
            <Button size="sm" variant="outline" onClick={onFlashcards} disabled={busy}>
              <Layers className="size-3.5 mr-1" /> Flashcards
            </Button>
            <Button size="sm" variant="outline" onClick={onNotes} disabled={busy}>
              <FileText className="size-3.5 mr-1" /> Notes
            </Button>
            <Button size="sm" variant="outline" onClick={onArchive} disabled={busy}>
              <Archive className="size-3.5 mr-1" /> Archive
            </Button>
            <Button size="sm" variant="ghost" onClick={onRemove} disabled={busy}>
              <Trash2 className="size-3.5 mr-1" /> Remove
            </Button>
            <Button size="sm" variant="ghost" onClick={onClear}><X className="size-3.5" /></Button>
          </div>
        </div>
      </Card>
    </div>
  );
}

/* ------------------------------- Practice mode ---------------------------- */

function PracticeModal({ mistakes, onClose }: { mistakes: Mistake[]; onClose: () => void }) {
  const [i, setI] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [done, setDone] = useState(0);
  const [gotIt, setGotIt] = useState(0);
  const practiceFn = useServerFn(recordMistakePractice);
  const record = useMutation({
    mutationFn: (v: { id: string; outcome: "got_it" | "still_learning" }) => practiceFn({ data: v }),
  });
  const m = mistakes[i];

  if (!m) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
        <Card className="p-6 max-w-md w-full text-center">
          <Sparkles className="size-8 mx-auto text-brand" />
          <h3 className="mt-3 text-lg font-bold">Nothing to practice</h3>
          <p className="text-sm text-muted-foreground mt-1">Select some mistakes first.</p>
          <Button className="mt-4" onClick={onClose}>Close</Button>
        </Card>
      </div>
    );
  }

  const finished = done >= mistakes.length;

  const handleOutcome = (outcome: "got_it" | "still_learning") => {
    record.mutate({ id: m.id, outcome });
    if (outcome === "got_it") setGotIt((g) => g + 1);
    setDone((d) => d + 1);
    if (i + 1 < mistakes.length) {
      setI(i + 1); setRevealed(false);
    }
  };

  if (finished) {
    return (
      <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
        <Card className="p-6 max-w-md w-full text-center">
          <Sparkles className="size-8 mx-auto text-brand" />
          <h3 className="mt-3 text-lg font-bold">Practice complete</h3>
          <p className="text-sm text-muted-foreground mt-1">
            You got <span className="font-bold text-foreground">{gotIt}</span> / {mistakes.length} right.
            Raman updated your mastery.
          </p>
          <Button className="mt-4 w-full" onClick={onClose}>Done</Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <Card className="p-5 sm:p-7 max-w-2xl w-full">
        <div className="flex items-center justify-between mb-3">
          <div className="text-xs font-semibold text-muted-foreground">
            Practice {i + 1} / {mistakes.length}
          </div>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">
            <X className="size-4" />
          </button>
        </div>
        <div className="h-1.5 rounded-full bg-muted overflow-hidden mb-4">
          <div className="h-full bg-brand transition-all" style={{ width: `${(done / mistakes.length) * 100}%` }} />
        </div>

        <div className="flex flex-wrap gap-2 mb-3">
          {m.subject && <Badge variant="secondary" className="text-xs">{m.subject}</Badge>}
          <Badge variant="outline" className="text-xs">Difficulty {m.difficulty}</Badge>
        </div>
        <div className="text-base font-medium leading-relaxed">{m.question_text}</div>

        {!revealed ? (
          <Button className="mt-5 w-full" onClick={() => setRevealed(true)}>
            Reveal answer <ArrowRight className="size-4 ml-1" />
          </Button>
        ) : (
          <>
            <div className="mt-4 grid sm:grid-cols-2 gap-2">
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">Correct</div>
                <div className="text-emerald-800 dark:text-emerald-300">{m.correct_answer ?? "—"}</div>
              </div>
              <div className="rounded-lg border border-rose-500/30 bg-rose-500/5 px-3 py-2 text-sm">
                <div className="text-[10px] font-bold uppercase tracking-wider text-rose-700">Your answer</div>
                <div className="text-rose-800 dark:text-rose-300">{m.user_answer ?? "—"}</div>
              </div>
            </div>
            {m.explanation && (
              <div className="mt-3 rounded-lg border border-border/70 bg-surface/40 px-3 py-2 text-xs text-muted-foreground">
                <span className="font-semibold text-foreground">Raman:</span> {m.explanation}
              </div>
            )}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => handleOutcome("still_learning")}>
                <ArrowLeft className="size-4 mr-1" /> Still learning
              </Button>
              <Button onClick={() => handleOutcome("got_it")}>
                Got it <CheckCircle2 className="size-4 ml-1" />
              </Button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
