import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ChevronLeft, ChevronRight, Flag, BookmarkPlus, Timer,
  CheckCircle2, XCircle, Sparkles, Loader2, Trophy, Home,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";

import {
  getPyqSession, saveAttempt, submitPyqSession, toggleBookmark, toggleFlag,
} from "@/lib/pyq.functions";
import { explainQuestion, generateNotes, generateFlashcards } from "@/lib/ai.functions";

export const Route = createFileRoute("/_authenticated/pyqs/session/$id")({
  head: () => ({ meta: [
    { title: "PYQ Practice Session | Anusandhan" },
    { name: "description", content: "Solve previous year questions with instant explanations and AI actions." },
  ] }),
  component: SessionPage,
});

type Option = { key: string; text: string };
type Question = {
  id: string; stem: string; options: Option[]; question_type: string;
  difficulty: string; subject: string | null; chapter: string | null; topic: string | null;
  marks: number | null; negative_marks: number | null; explanation: string | null;
  correct_answer: string[]; is_ai_generated: boolean; source: string | null; year: number | null;
};

function SessionPage() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const getFn = useServerFn(getPyqSession);
  const q = useQuery({
    queryKey: ["pyq-session", id],
    queryFn: () => getFn({ data: { id } }),
  });

  if (q.isLoading) return <div className="container mx-auto max-w-3xl px-4 py-10 space-y-4"><Skeleton className="h-8" /><Skeleton className="h-64" /></div>;
  if (q.error || !q.data) return <div className="container mx-auto max-w-3xl px-4 py-10 text-center">Session not found. <Link to="/pyqs" className="text-primary underline">Back to PYQs</Link></div>;

  const session = q.data.session;
  const questions = (q.data.questions ?? []) as unknown as Question[];
  const attempts = q.data.attempts ?? [];

  if (session.status === "submitted") {
    return <ReportView session={session} questions={questions} attempts={attempts} onRestart={() => navigate({ to: "/pyqs" })} />;
  }

  return <Solver
    session={session}
    questions={questions}
    attempts={attempts}
    onRefresh={() => qc.invalidateQueries({ queryKey: ["pyq-session", id] })}
  />;
}

type Attempt = {
  question_id: string; user_answer: unknown; is_correct: boolean | null;
  is_skipped: boolean; is_flagged: boolean; time_taken_seconds: number | null;
  marks_awarded: number | null;
};

function Solver({ session, questions, attempts, onRefresh }: {
  session: { id: string; is_timed: boolean; time_limit_seconds: number | null; started_at: string; mode: string; total_questions: number };
  questions: Question[];
  attempts: Attempt[];
  onRefresh: () => void;
}) {
  const navigate = useNavigate();
  const [idx, setIdx] = useState(() => {
    const first = attempts.length;
    return Math.min(first, Math.max(0, questions.length - 1));
  });
  const [selected, setSelected] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [showAi, setShowAi] = useState<{ kind: string; body: string } | null>(null);
  const [aiLoading, setAiLoading] = useState<string | null>(null);
  const startRef = useRef<number>(Date.now());

  const attemptMap = useMemo(
    () => new Map(attempts.map((a) => [a.question_id, a] as const)),
    [attempts],
  );

  const question = questions[idx];
  const existing = question ? attemptMap.get(question.id) : undefined;

  useEffect(() => {
    startRef.current = Date.now();
    setRevealed(!!existing && !existing.is_skipped && !session.is_timed);
    setSelected(Array.isArray(existing?.user_answer) ? (existing!.user_answer as string[]) : []);
    setShowAi(null);
  }, [idx, question?.id, existing, session.is_timed]);

  const saveFn = useServerFn(saveAttempt);
  const submitFn = useServerFn(submitPyqSession);
  const bookmarkFn = useServerFn(toggleBookmark);
  const flagFn = useServerFn(toggleFlag);

  const save = useMutation({
    mutationFn: saveFn,
    onSuccess: () => onRefresh(),
  });

  const submitAnswer = () => {
    if (!question) return;
    const timeTaken = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
    save.mutate({ data: {
      sessionId: session.id, questionId: question.id, questionIndex: idx,
      userAnswer: selected, isSkipped: false, isFlagged: false, timeTakenSeconds: timeTaken,
    } });
    if (!session.is_timed) setRevealed(true);
    else next();
  };

  const skip = () => {
    if (!question) return;
    save.mutate({ data: {
      sessionId: session.id, questionId: question.id, questionIndex: idx,
      userAnswer: null, isSkipped: true, isFlagged: false, timeTakenSeconds: 0,
    } });
    next();
  };

  const next = () => setIdx((i) => Math.min(i + 1, questions.length - 1));
  const prev = () => setIdx((i) => Math.max(0, i - 1));

  const submitSession = useMutation({
    mutationFn: () => submitFn({ data: { sessionId: session.id } }),
    onSuccess: () => {
      toast.success("Session submitted");
      onRefresh();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const bookmark = useMutation({
    mutationFn: (qid: string) => bookmarkFn({ data: { questionId: qid } }),
    onSuccess: (r) => toast.success(r.bookmarked ? "Bookmarked" : "Removed"),
  });

  const flag = useMutation({
    mutationFn: (qid: string) => flagFn({ data: { questionId: qid, flagType: "review" } }),
    onSuccess: (r) => toast.success(r.flagged ? "Marked for review" : "Unflagged"),
  });

  // AI actions
  const runAi = async (kind: "explain" | "notes" | "flashcards", label: string) => {
    if (!question) return;
    setAiLoading(kind);
    try {
      const ctx = `Question: ${question.stem}\nOptions: ${question.options.map((o) => `${o.key}) ${o.text}`).join(" ")}\nCorrect: ${question.correct_answer.join(", ")}${question.explanation ? `\nExisting explanation: ${question.explanation}` : ""}`;
      let body = "";
      if (kind === "explain") {
        const r = (await explainQuestion({ data: { context: ctx } })) as { explanation?: string; content?: string; text?: string };
        body = r.explanation || r.content || r.text || JSON.stringify(r);
      } else if (kind === "notes") {
        const r = (await generateNotes({ data: { topic: question.topic || question.chapter || question.subject || "This topic", prompt: ctx, format: "summary" } })) as { content?: string; notes?: string };
        body = r.content || r.notes || JSON.stringify(r);
      } else {
        const r = (await generateFlashcards({ data: { topic: question.topic || question.chapter || "This topic", prompt: ctx, count: 5 } })) as { cards?: Array<{ front: string; back: string }> };
        body = (r.cards ?? []).map((c, i) => `${i + 1}. **${c.front}**\n   ${c.back}`).join("\n\n");
      }
      setShowAi({ kind: label, body });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "AI action failed");
    } finally {
      setAiLoading(null);
    }
  };

  if (!question) return null;

  const answeredCount = attempts.filter((a) => !a.is_skipped).length;
  const isCorrect = existing?.is_correct;
  const correctKeys = question.correct_answer || [];

  return (
    <div className="container mx-auto max-w-3xl px-4 py-6 space-y-4">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/pyqs"><ChevronLeft className="h-4 w-4 mr-1" /> Exit</Link>
        </Button>
        <div className="flex items-center gap-3">
          {session.is_timed && <SessionTimer startedAt={session.started_at} limit={session.time_limit_seconds} onExpire={() => submitSession.mutate()} />}
          <Badge variant="secondary">{idx + 1} / {questions.length}</Badge>
          <Button size="sm" onClick={() => submitSession.mutate()} disabled={submitSession.isPending}>
            {submitSession.isPending ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : null}
            Submit
          </Button>
        </div>
      </div>
      <Progress value={((idx + 1) / questions.length) * 100} />

      {/* Question card */}
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
          <div className="space-y-1">
            <div className="flex flex-wrap gap-1.5">
              {question.subject && <Badge variant="outline">{question.subject}</Badge>}
              {question.topic && <Badge variant="outline">{question.topic}</Badge>}
              {question.year && <Badge variant="outline">{question.year}</Badge>}
              <Badge variant="outline" className="capitalize">{question.difficulty}</Badge>
              {question.is_ai_generated
                ? <Badge className="bg-purple-500/10 text-purple-700 dark:text-purple-300 border-purple-500/30"><Sparkles className="h-3 w-3 mr-1" />Practice</Badge>
                : <Badge className="bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/30">Official</Badge>}
            </div>
          </div>
          <div className="flex gap-1">
            <Button size="icon" variant="ghost" aria-label="Bookmark" onClick={() => bookmark.mutate(question.id)} title="Bookmark"><BookmarkPlus className="h-4 w-4" /></Button>
            <Button size="icon" variant="ghost" aria-label="Mark for review" onClick={() => flag.mutate(question.id)} title="Mark for review"><Flag className="h-4 w-4" /></Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="text-base leading-relaxed whitespace-pre-wrap">{question.stem}</div>

          <div className="space-y-2">
            {question.options.map((opt) => {
              const chosen = selected.includes(opt.key);
              const isRight = correctKeys.includes(opt.key);
              const stateClass = revealed
                ? isRight
                  ? "border-emerald-500 bg-emerald-500/10"
                  : chosen ? "border-red-500 bg-red-500/10" : "opacity-70"
                : chosen ? "border-primary bg-primary/5" : "hover:bg-muted";
              return (
                <button
                  key={opt.key}
                  disabled={revealed}
                  onClick={() => setSelected([opt.key])}
                  className={`w-full text-left flex items-start gap-3 rounded-lg border p-3 transition ${stateClass}`}
                >
                  <span className="font-bold w-6">{opt.key}.</span>
                  <span className="flex-1">{opt.text}</span>
                  {revealed && isRight && <CheckCircle2 className="h-5 w-5 text-emerald-500" />}
                  {revealed && chosen && !isRight && <XCircle className="h-5 w-5 text-red-500" />}
                </button>
              );
            })}
          </div>

          {revealed && (
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center gap-2">
                {isCorrect ? (
                  <Badge className="bg-emerald-500/20 text-emerald-700 dark:text-emerald-300"><CheckCircle2 className="h-3 w-3 mr-1" /> Correct · +{existing?.marks_awarded ?? 0}</Badge>
                ) : (
                  <Badge variant="destructive"><XCircle className="h-3 w-3 mr-1" /> Incorrect · Correct: {correctKeys.join(", ")}</Badge>
                )}
              </div>
              {question.explanation && (
                <div className="text-sm whitespace-pre-wrap"><strong>Explanation:</strong> {question.explanation}</div>
              )}
              <Separator />
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => runAi("explain", "Step-by-step explanation")} disabled={aiLoading !== null}>
                  {aiLoading === "explain" ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Sparkles className="h-3 w-3 mr-1" />}
                  Explain step-by-step
                </Button>
                <Button size="sm" variant="outline" onClick={() => runAi("notes", "Notes")} disabled={aiLoading !== null}>Generate notes</Button>
                <Button size="sm" variant="outline" onClick={() => runAi("flashcards", "Flashcards")} disabled={aiLoading !== null}>Make flashcards</Button>
              </div>
              {showAi && (
                <div className="rounded border bg-background p-3 text-sm whitespace-pre-wrap max-h-80 overflow-y-auto">
                  <div className="font-semibold mb-2">{showAi.kind}</div>
                  {showAi.body}
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Nav */}
      <div className="flex items-center justify-between gap-3">
        <Button variant="outline" onClick={prev} disabled={idx === 0}><ChevronLeft className="h-4 w-4 mr-1" /> Prev</Button>
        <div className="text-xs text-muted-foreground">{answeredCount} answered · {attempts.filter((a) => a.is_skipped).length} skipped</div>
        <div className="flex gap-2">
          {!revealed && (
            <>
              <Button variant="ghost" onClick={skip}>Skip</Button>
              <Button onClick={submitAnswer} disabled={selected.length === 0 || save.isPending}>
                {save.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
                {session.is_timed ? "Save & next" : "Check answer"}
              </Button>
            </>
          )}
          {revealed && idx < questions.length - 1 && (
            <Button onClick={next}>Next <ChevronRight className="h-4 w-4 ml-1" /></Button>
          )}
          {revealed && idx === questions.length - 1 && (
            <Button onClick={() => submitSession.mutate()} disabled={submitSession.isPending}>
              {submitSession.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Trophy className="h-4 w-4 mr-1" />}
              Finish & see report
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

function SessionTimer({ startedAt, limit, onExpire }: { startedAt: string; limit: number | null; onExpire: () => void }) {
  const [remaining, setRemaining] = useState<number>(() => {
    if (!limit) return 0;
    const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
    return Math.max(0, limit - elapsed);
  });
  useEffect(() => {
    if (!limit) return;
    const id = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) { clearInterval(id); onExpire(); return 0; }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [limit, onExpire]);
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");
  return <Badge variant="outline" className="font-mono"><Timer className="h-3 w-3 mr-1" /> {mm}:{ss}</Badge>;
}

function ReportView({ session, questions, attempts, onRestart }: {
  session: { correct_count: number; wrong_count: number; skipped_count: number; score: number | null; max_score: number | null; accuracy: number | null; avg_time_per_question: number | null; predicted_readiness: number | null; weak_topics: unknown; strong_topics: unknown; topic_breakdown: unknown; report: unknown; total_questions: number };
  questions: Question[];
  attempts: Attempt[];
  onRestart: () => void;
}) {
  const weak = (session.weak_topics as Array<{ topic: string; accuracy: number; total: number }> | null) ?? [];
  const strong = (session.strong_topics as Array<{ topic: string; accuracy: number; total: number }> | null) ?? [];
  const report = session.report as { recommendation?: string } | null;
  const accuracyPct = Math.round((session.accuracy ?? 0) * 100);
  const readinessPct = Math.round((session.predicted_readiness ?? 0) * 100);

  return (
    <div className="container mx-auto max-w-4xl px-4 py-8 space-y-6">
      <header className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold flex items-center gap-2"><Trophy className="h-8 w-8 text-primary" /> Session Report</h1>
          <p className="text-muted-foreground">Your performance and next steps.</p>
        </div>
        <Button asChild variant="outline"><Link to="/pyqs"><Home className="h-4 w-4 mr-1" /> Back to PYQs</Link></Button>
      </header>

      <div className="grid gap-4 md:grid-cols-4">
        <Stat label="Score" value={`${Number(session.score ?? 0).toFixed(1)} / ${Number(session.max_score ?? 0).toFixed(0)}`} />
        <Stat label="Accuracy" value={`${accuracyPct}%`} accent />
        <Stat label="Avg time / Q" value={`${Math.round(session.avg_time_per_question ?? 0)}s`} />
        <Stat label="Exam readiness" value={`${readinessPct}%`} accent />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Correct / Wrong / Skipped</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            <Row label="Correct" value={session.correct_count} tone="emerald" />
            <Row label="Wrong" value={session.wrong_count} tone="red" />
            <Row label="Skipped" value={session.skipped_count} tone="muted" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle className="text-base">Weak & strong topics</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <div className="font-semibold text-red-600 dark:text-red-400 mb-1">Weak</div>
              {weak.length === 0 ? <div className="text-muted-foreground">No weak topics — great!</div>
                : weak.map((w) => <div key={w.topic}>• {w.topic} · {Math.round(w.accuracy * 100)}%</div>)}
            </div>
            <div>
              <div className="font-semibold text-emerald-600 dark:text-emerald-400 mb-1">Strong</div>
              {strong.length === 0 ? <div className="text-muted-foreground">Push accuracy higher to build strong topics.</div>
                : strong.map((s) => <div key={s.topic}>• {s.topic} · {Math.round(s.accuracy * 100)}%</div>)}
            </div>
          </CardContent>
        </Card>
      </div>

      {report?.recommendation && (
        <Card className="border-primary/40 bg-primary/5">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2"><Sparkles className="h-4 w-4" /> Raman's recommendation</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm">{report.recommendation}</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" asChild><Link to="/notes/workspace">Generate notes</Link></Button>
              <Button size="sm" variant="outline" asChild><Link to="/ai/flashcards-studio">Practice flashcards</Link></Button>
              <Button size="sm" variant="outline" asChild><Link to="/ai/mock-tests">Take a mock</Link></Button>
              <Button size="sm" variant="outline" onClick={onRestart}>New PYQ session</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <Card className={accent ? "border-primary/50" : ""}>
      <CardContent className="pt-6">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className={`text-2xl font-bold mt-1 ${accent ? "text-primary" : ""}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

function Row({ label, value, tone }: { label: string; value: number; tone: "emerald" | "red" | "muted" }) {
  const cls = tone === "emerald" ? "text-emerald-600 dark:text-emerald-400"
    : tone === "red" ? "text-red-600 dark:text-red-400"
    : "text-muted-foreground";
  return (
    <div className="flex items-center justify-between">
      <span>{label}</span>
      <span className={`font-bold ${cls}`}>{value}</span>
    </div>
  );
}
