import { createFileRoute, useRouter, Link } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Trash2, Filter, BookOpen, Sparkles, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { listMistakes, resolveMistake, deleteMistake, type Mistake } from "@/lib/intelligence.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/mistake-book")({
  head: () => ({
    meta: [
      { title: "AI Mistake Book — Anusandhan" },
      { name: "description", content: "Every mistake, captured, explained, and scheduled for review. Turn errors into mastery." },
      { property: "og:title", content: "AI Mistake Book — Anusandhan" },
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
  const call = useServerFn(listMistakes);
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ["mistakes"], queryFn: () => call() });
  const [subject, setSubject] = useState<string>("all");
  const [scope, setScope] = useState<"due" | "open" | "resolved" | "all">("due");
  const [q, setQ] = useState("");

  const resolveFn = useServerFn(resolveMistake);
  const deleteFn = useServerFn(deleteMistake);
  const resolveMut = useMutation({
    mutationFn: (v: { id: string; resolved: boolean }) => resolveFn({ data: v }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mistakes"] }); toast.success("Updated"); },
  });
  const deleteMut = useMutation({
    mutationFn: (id: string) => deleteFn({ data: { id } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["mistakes"] }); toast.success("Removed"); },
  });

  const items: Mistake[] = data ?? [];
  const subjects = useMemo(() => Array.from(new Set(items.map((m) => m.subject).filter(Boolean))) as string[], [items]);

  const now = Date.now();
  const filtered = useMemo(() => items.filter((m) => {
    if (subject !== "all" && m.subject !== subject) return false;
    if (scope === "due" && (m.resolved_at || new Date(m.next_review_at).getTime() > now)) return false;
    if (scope === "open" && m.resolved_at) return false;
    if (scope === "resolved" && !m.resolved_at) return false;
    if (q && !m.question_text.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [items, subject, scope, q, now]);

  const stats = useMemo(() => ({
    total: items.length,
    due: items.filter((m) => !m.resolved_at && new Date(m.next_review_at).getTime() <= now).length,
    resolved: items.filter((m) => m.resolved_at).length,
  }), [items, now]);

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-6xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5" /> Intelligence Suite
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold">AI Mistake Book</h1>
          <p className="text-muted-foreground max-w-2xl">Every wrong answer is captured with the correct one, grouped by subject and concept, and scheduled for spaced review by Raman.</p>
        </header>

        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Total mistakes" value={stats.total} />
          <StatCard label="Due for review" value={stats.due} accent />
          <StatCard label="Resolved" value={stats.resolved} />
        </div>

        <Card className="p-4 flex flex-col sm:flex-row gap-3 sm:items-center">
          <div className="flex items-center gap-2 text-sm text-muted-foreground"><Filter className="size-4" /> Filter</div>
          <Select value={scope} onValueChange={(v: any) => setScope(v)}>
            <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="due">Due now</SelectItem>
              <SelectItem value="open">Unresolved</SelectItem>
              <SelectItem value="resolved">Resolved</SelectItem>
              <SelectItem value="all">All</SelectItem>
            </SelectContent>
          </Select>
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger className="w-full sm:w-48"><SelectValue placeholder="All subjects" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map((s) => (<SelectItem key={s} value={s}>{s}</SelectItem>))}
            </SelectContent>
          </Select>
          <Input placeholder="Search questions…" value={q} onChange={(e) => setQ(e.target.value)} className="flex-1" />
        </Card>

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
          <div className="space-y-3">
            {filtered.map((m) => (
              <MistakeRow key={m.id} m={m}
                onResolve={(resolved) => resolveMut.mutate({ id: m.id, resolved })}
                onDelete={() => deleteMut.mutate(m.id)}
              />
            ))}
          </div>
        )}
      </div>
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

function MistakeRow({ m, onResolve, onDelete }: { m: Mistake; onResolve: (r: boolean) => void; onDelete: () => void }) {
  const overdue = !m.resolved_at && new Date(m.next_review_at).getTime() < Date.now();
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <div className={`mt-0.5 rounded-full p-1.5 ${m.resolved_at ? "bg-emerald-500/15 text-emerald-600" : overdue ? "bg-amber-500/15 text-amber-600" : "bg-muted"}`}>
          {m.resolved_at ? <CheckCircle2 className="size-4" /> : <AlertTriangle className="size-4" />}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            {m.subject && <Badge variant="secondary" className="text-xs">{m.subject}</Badge>}
            <Badge variant="outline" className="text-xs">Missed × {m.frequency}</Badge>
            {overdue && <Badge className="text-xs bg-amber-500/20 text-amber-700 border-amber-500/30">Due</Badge>}
            {m.resolved_at && <Badge className="text-xs bg-emerald-500/20 text-emerald-700 border-emerald-500/30">Resolved</Badge>}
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
