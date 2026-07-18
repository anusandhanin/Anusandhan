import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  FileQuestion, BookmarkCheck, Sparkles, Timer, Play,
  ChevronRight, Loader2, Search, Zap, Trophy,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/state";

import { listPyqs, startPyqSession, toggleBookmark, listMySessions, savePyqAiQuestions } from "@/lib/pyq.functions";
import { useSelectedExam } from "@/lib/exam-context";
import { generateQuiz } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/pyqs")({
  head: () => ({ meta: [
    { title: "PYQ Engine — Previous Year Questions | Anusandhan" },
    { name: "description", content: "Browse, filter, and solve previous year questions from JEE, NEET, UPSC, SSC and more with AI-powered explanations, practice sessions, and adaptive recommendations." },
  ] }),
  component: PyqIndex,
});

type Mode = "single" | "mini" | "practice" | "full" | "paper";
const MODES: { id: Mode; label: string; count: number; desc: string }[] = [
  { id: "single", label: "Quick Practice", count: 1, desc: "One question, instant feedback" },
  { id: "mini", label: "Mini Session", count: 5, desc: "5 questions, ~7 min" },
  { id: "practice", label: "Practice Session", count: 10, desc: "10 questions, ~15 min" },
  { id: "full", label: "Full Session", count: 20, desc: "20 questions, ~30 min" },
  { id: "paper", label: "Full PYQ Paper", count: 100, desc: "Official pattern, timed" },
];

export function PyqIndex() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { exam } = useSelectedExam();
  const examId = exam?.id;

  const [tab, setTab] = useState<"browse" | "practice" | "sessions">("practice");
  const [search, setSearch] = useState("");
  const [year, setYear] = useState<string>("any");
  const [subject, setSubject] = useState<string>("any");
  const [difficulty, setDifficulty] = useState<string>("any");
  const [source, setSource] = useState<"any" | "official" | "ai">("any");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);

  const [mode, setMode] = useState<Mode>("practice");
  const [sessionSource, setSessionSource] = useState<"official" | "ai" | "mixed">("mixed");
  const [isTimed, setIsTimed] = useState(false);

  const listFn = useServerFn(listPyqs);
  const list = useQuery({
    queryKey: ["pyqs", { examId, search, year, subject, difficulty, source, bookmarkedOnly }],
    queryFn: () => listFn({ data: {
      examId, search: search || undefined,
      year: year !== "any" ? Number(year) : undefined,
      subject: subject !== "any" ? subject : undefined,
      difficulty: difficulty !== "any" ? (difficulty as "easy" | "medium" | "hard") : undefined,
      source, bookmarkedOnly, limit: 30, offset: 0,
    } }),
  });

  const sessionsFn = useServerFn(listMySessions);
  const sessions = useQuery({
    queryKey: ["pyq-sessions"],
    queryFn: () => sessionsFn({ data: { limit: 10 } }),
  });

  const bookmarkFn = useServerFn(toggleBookmark);
  const bookmark = useMutation({
    mutationFn: (questionId: string) => bookmarkFn({ data: { questionId } }),
    onSuccess: (r) => {
      toast.success(r.bookmarked ? "Bookmarked" : "Bookmark removed");
      qc.invalidateQueries({ queryKey: ["pyqs"] });
    },
  });

  const start = useServerFn(startPyqSession);
  const saveAi = useServerFn(savePyqAiQuestions);

  const startSession = useMutation({
    mutationFn: async () => {
      if (!examId) throw new Error("Set your target exam first in Exam Studio.");
      const filters = {
        year: year !== "any" ? Number(year) : undefined,
        subject: subject !== "any" ? subject : undefined,
        difficulty: difficulty !== "any" ? (difficulty as "easy" | "medium" | "hard") : undefined,
      };
      const desiredCount = MODES.find((m) => m.id === mode)!.count;

      // If AI source, generate a fresh AI practice bank first
      if (sessionSource === "ai") {
        toast.info("Raman is generating AI practice questions…");
        const gen = (await generateQuiz({ data: {
          topic: subject !== "any" ? subject : `${exam?.name ?? "the exam"} practice`,
          count: Math.min(desiredCount, 20),
          difficulty: filters.difficulty ?? "mixed",
          type: "mcq",
          examContext: exam?.name,
        } })) as { questions?: Array<{ stem: string; options: string[]; correctIndex: number; explanation?: string; difficulty?: string }> };
        const questions = (gen?.questions ?? [])
          .filter((q) => q?.stem && Array.isArray(q.options) && q.options.length >= 2 && typeof q.correctIndex === "number")
          .map((q) => ({
            stem: q.stem,
            options: q.options.slice(0, 6),
            correctIndex: Math.max(0, Math.min(q.correctIndex, q.options.length - 1)),
            explanation: q.explanation ?? "",
            difficulty: (["easy", "medium", "hard"].includes(q.difficulty ?? "") ? q.difficulty : "medium") as "easy" | "medium" | "hard",
          }));
        if (questions.length === 0) throw new Error("AI couldn't generate practice questions. Try a different topic.");
        const saved = await saveAi({ data: {
          examId, subject: filters.subject, year: filters.year, aiModel: "gemini", questions,
        } });
        const s = await start({ data: {
          mode, examId, source: "ai", isTimed, filters,
          questionIds: saved.ids,
        } });
        return s;
      }

      return start({ data: { mode, examId, source: sessionSource, isTimed, filters } });
    },
    onSuccess: (s) => {
      toast.success(`Session ready — ${s.total} questions`);
      navigate({ to: "/pyqs/session/$id", params: { id: s.sessionId } });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="container mx-auto max-w-6xl px-4 py-8 space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2">
            <FileQuestion className="h-8 w-8 text-primary" />
            PYQ Engine
          </h1>
          <p className="text-muted-foreground mt-1">
            Previous year questions with AI explanations, adaptive practice, and performance intelligence.
          </p>
        </div>
        {exam ? (
          <Badge variant="secondary" className="text-sm">Preparing for {exam.name}</Badge>
        ) : (
          <Button variant="outline" asChild>
            <Link to="/exam-studio">Set target exam</Link>
          </Button>
        )}
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as typeof tab)}>
        <TabsList className="grid grid-cols-3 w-full max-w-lg">
          <TabsTrigger value="practice"><Zap className="h-4 w-4 mr-1" /> Practice</TabsTrigger>
          <TabsTrigger value="browse"><Search className="h-4 w-4 mr-1" /> Browse</TabsTrigger>
          <TabsTrigger value="sessions"><Trophy className="h-4 w-4 mr-1" /> My sessions</TabsTrigger>
        </TabsList>

        <TabsContent value="practice" className="space-y-4 mt-4">
          <Card>
            <CardHeader>
              <CardTitle>Start an adaptive practice session</CardTitle>
              <CardDescription>Pick a session size and filters. Raman will assemble the paper.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid gap-3 md:grid-cols-5">
                {MODES.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    className={`text-left rounded-lg border p-3 transition ${mode === m.id ? "border-primary bg-primary/5 ring-2 ring-primary/30" : "hover:bg-muted"}`}
                  >
                    <div className="font-semibold text-sm">{m.label}</div>
                    <div className="text-xs text-muted-foreground mt-1">{m.count} Qs</div>
                    <div className="text-xs text-muted-foreground">{m.desc}</div>
                  </button>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-2 md:grid-cols-4">
                <FilterSelect label="Year" value={year} onChange={setYear} options={list.data?.facets.years.map(String) ?? []} />
                <FilterSelect label="Subject" value={subject} onChange={setSubject} options={list.data?.facets.subjects ?? []} />
                <FilterSelect label="Difficulty" value={difficulty} onChange={setDifficulty} options={["easy", "medium", "hard"]} />
                <div className="space-y-1">
                  <Label className="text-xs">Source</Label>
                  <Select value={sessionSource} onValueChange={(v) => setSessionSource(v as typeof sessionSource)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mixed">Official PYQs + AI Practice</SelectItem>
                      <SelectItem value="official">Official PYQs only</SelectItem>
                      <SelectItem value="ai">Practice (generate fresh)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex items-center justify-between border-t pt-4">
                <div className="flex items-center gap-3">
                  <Timer className="h-4 w-4 text-muted-foreground" />
                  <Label htmlFor="timed" className="text-sm">Timed exam mode</Label>
                  <Switch id="timed" checked={isTimed} onCheckedChange={setIsTimed} />
                </div>
                <Button size="lg" onClick={() => startSession.mutate()} disabled={startSession.isPending}>
                  {startSession.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Play className="h-4 w-4 mr-2" />}
                  Start session
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="browse" className="space-y-4 mt-4">
          <Card>
            <CardHeader className="space-y-3">
              <div className="flex flex-wrap gap-3">
                <div className="relative flex-1 min-w-[220px]">
                  <Search className="h-4 w-4 absolute left-3 top-3 text-muted-foreground" />
                  <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search question text…" className="pl-9" />
                </div>
                <FilterSelect label="Year" value={year} onChange={setYear} options={list.data?.facets.years.map(String) ?? []} inline />
                <FilterSelect label="Subject" value={subject} onChange={setSubject} options={list.data?.facets.subjects ?? []} inline />
                <FilterSelect label="Difficulty" value={difficulty} onChange={setDifficulty} options={["easy", "medium", "hard"]} inline />
                <Select value={source} onValueChange={(v) => setSource(v as typeof source)}>
                  <SelectTrigger className="w-[170px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">All sources</SelectItem>
                    <SelectItem value="official">Official only</SelectItem>
                    <SelectItem value="ai">Practice only</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex items-center gap-2">
                  <Switch id="bm" checked={bookmarkedOnly} onCheckedChange={setBookmarkedOnly} />
                  <Label htmlFor="bm" className="text-sm whitespace-nowrap">Bookmarked</Label>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {list.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-2xl" />)}
              {!list.isLoading && list.data?.items.length === 0 && (
                <EmptyState
                  icon={FileQuestion}
                  title="No questions match those filters"
                  description="Widen the filters, or generate a fresh AI practice set on your weakest topics — Raman mirrors official PYQ style."
                  action={
                    <button
                      type="button"
                      onClick={() => setTab("practice")}
                      className="press inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <Sparkles className="size-4" aria-hidden /> Start AI practice
                    </button>
                  }
                />
              )}
              {list.data?.items.map((q) => (
                <QuestionRow key={q.id} q={q} onBookmark={() => bookmark.mutate(q.id)} />
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="sessions" className="space-y-3 mt-4">
          {sessions.isLoading && <Skeleton className="h-32 rounded-2xl" />}
          {!sessions.isLoading && sessions.data?.items.length === 0 && (
            <EmptyState
              icon={Trophy}
              title="No sessions yet"
              description="Start a Quick Practice, Mini Session, or full PYQ paper — every attempt sharpens your readiness score."
              action={
                <button
                  type="button"
                  onClick={() => setTab("practice")}
                  className="press inline-flex items-center gap-1.5 h-11 px-5 rounded-full bg-brand text-brand-foreground text-sm font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Play className="size-4" aria-hidden /> Start a session
                </button>
              }
            />
          )}

          {sessions.data?.items.map((s) => (
            <Link key={s.id} to="/pyqs/session/$id" params={{ id: s.id }}>
              <Card className="hover:border-primary/50 transition">
                <CardContent className="py-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="font-semibold capitalize">{s.mode} session · {s.total_questions} Qs</div>
                    <div className="text-xs text-muted-foreground">
                      {new Date(s.created_at).toLocaleString()} · {s.source}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {s.status === "submitted" ? (
                      <Badge variant="secondary">
                        {s.correct_count}/{s.total_questions} · {Math.round((s.accuracy ?? 0) * 100)}%
                      </Badge>
                    ) : (
                      <Badge>In progress</Badge>
                    )}
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function FilterSelect({ label, value, onChange, options, inline }: {
  label: string; value: string; onChange: (v: string) => void; options: string[]; inline?: boolean;
}) {
  const trigger = <SelectTrigger className={inline ? "w-[140px]" : ""}><SelectValue placeholder={`Any ${label.toLowerCase()}`} /></SelectTrigger>;
  return (
    <div className={inline ? "" : "space-y-1"}>
      {!inline && <Label className="text-xs">{label}</Label>}
      <Select value={value} onValueChange={onChange}>
        {trigger}
        <SelectContent>
          <SelectItem value="any">Any {label.toLowerCase()}</SelectItem>
          {options.map((o) => <SelectItem key={o} value={o} className="capitalize">{o}</SelectItem>)}
        </SelectContent>
      </Select>
    </div>
  );
}

function QuestionRow({ q, onBookmark }: {
  q: { id: string; stem: string; subject: string | null; chapter: string | null; year: number | null; difficulty: string; is_ai_generated: boolean; source: string | null };
  onBookmark: () => void;
}) {
  return (
    <div className="border rounded-lg p-3 hover:bg-muted/40 transition">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm line-clamp-2">{q.stem}</p>
          <div className="flex flex-wrap gap-1.5 mt-2">
            {q.subject && <Badge variant="outline" className="text-xs">{q.subject}</Badge>}
            {q.chapter && <Badge variant="outline" className="text-xs">{q.chapter}</Badge>}
            {q.year && <Badge variant="outline" className="text-xs">{q.year}</Badge>}
            <Badge variant="outline" className="text-xs capitalize">{q.difficulty}</Badge>
            {q.is_ai_generated
              ? <Badge className="text-xs bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"><Sparkles className="h-3 w-3 mr-1" />Practice</Badge>
              : <Badge className="text-xs bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Official</Badge>}
          </div>
        </div>
        <Button size="icon" variant="ghost" aria-label="Bookmark" onClick={onBookmark} title="Bookmark">
          <BookmarkCheck className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
