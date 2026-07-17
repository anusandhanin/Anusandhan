import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, TrendingUp, TrendingDown, Target, Layers, AlertTriangle, Clock, Trophy } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LoadingState } from "@/components/ui/state";
import { getWeeklyReport, buildStudyStory, type WeeklyReport } from "@/lib/intelligence.functions";

export const Route = createFileRoute("/_authenticated/weekly-report")({
  head: () => ({
    meta: [
      { title: "Weekly Mentor Report — Anusandhan" },
      { name: "description", content: "A personalized weekly summary from Raman — progress, mastery gains, weak areas, and next-week recommendations." },
      { property: "og:title", content: "Weekly Mentor Report — Anusandhan" },
      { property: "og:description", content: "Your week, told as a story of real learning progress — not just streaks." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell><div className="p-8"><Card className="p-6">
        <h2 className="text-lg font-semibold">Couldn't build your report</h2>
        <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
        <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
      </Card></div></AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: WeeklyReportPage,
});

function WeeklyReportPage() {
  const call = useServerFn(getWeeklyReport);
  const { data, isLoading } = useQuery({ queryKey: ["weekly-report"], queryFn: () => call() });

  return (
    <AppShell>
      <PageCanvas>
      <div className="p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5" /> Intelligence Suite
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold">Weekly Mentor Report</h1>
          <p className="text-muted-foreground max-w-2xl">A personal summary of your last seven days from Raman — real learning progress, not just streaks.</p>
        </header>

        {isLoading || !data ? <LoadingState label="Building your weekly story…" /> : <ReportView r={data} />}
      </div>
          </PageCanvas>
    </AppShell>
  );
}

function ReportView({ r }: { r: WeeklyReport }) {
  const story = buildStudyStory(r);
  const conf = r.confidence ?? {};
  const overconfident = (conf.very_confident_wrong ?? 0);
  const underconfident = (conf.guessing_correct ?? 0);

  return (
    <div className="space-y-5">
      <Card className="p-6 bg-card border-border/60">
        <div className="text-xs font-bold uppercase tracking-wider text-brand mb-2">Your study story</div>
        <p className="text-lg sm:text-xl font-medium leading-relaxed">{story}</p>
      </Card>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Metric icon={<Trophy className="size-4" />} label="Concepts mastered" value={r.concepts_mastered} />
        <Metric icon={<Target className="size-4" />} label="Quiz accuracy" value={`${r.quiz?.accuracy ?? 0}%`} sub={`${r.quiz?.correct}/${r.quiz?.total}`} />
        <Metric icon={<Layers className="size-4" />} label="Cards reviewed" value={r.flashcards_reviewed} />
        <Metric icon={<Clock className="size-4" />} label="Focus time" value={`${r.study_minutes} min`} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-heading text-base font-semibold mb-3 flex items-center gap-2"><TrendingUp className="size-4 text-emerald-600" /> Strongest subjects</h3>
          <div className="space-y-3">
            {r.strong_subjects?.length ? r.strong_subjects.map((s) => (
              <SubjectBar key={s.subject} name={s.subject} value={s.mastery} tone="strong" />
            )) : <p className="text-sm text-muted-foreground">Take a few quizzes to unlock this.</p>}
          </div>
        </Card>
        <Card className="p-5">
          <h3 className="font-heading text-base font-semibold mb-3 flex items-center gap-2"><TrendingDown className="size-4 text-amber-600" /> Weakest subjects</h3>
          <div className="space-y-3">
            {r.weak_subjects?.length ? r.weak_subjects.map((s) => (
              <SubjectBar key={s.subject} name={s.subject} value={s.mastery} tone="weak" />
            )) : <p className="text-sm text-muted-foreground">Not enough data yet.</p>}
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-heading text-base font-semibold mb-3 flex items-center gap-2"><AlertTriangle className="size-4 text-rose-600" /> Mistakes</h3>
        <div className="grid grid-cols-2 gap-4 text-sm">
          <div><div className="text-2xl font-bold">{r.mistakes?.new ?? 0}</div><div className="text-muted-foreground text-xs uppercase tracking-wider">New this week</div></div>
          <div><div className="text-2xl font-bold text-emerald-600">{r.mistakes?.resolved ?? 0}</div><div className="text-muted-foreground text-xs uppercase tracking-wider">Resolved</div></div>
        </div>
      </Card>

      {(conf.total ?? 0) > 0 && (
        <Card className="p-5">
          <h3 className="font-heading text-base font-semibold mb-3">Confidence calibration</h3>
          <div className="grid sm:grid-cols-2 gap-3 text-sm">
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Overconfidence</div>
              <div className="text-lg font-semibold mt-1">{overconfident} slips</div>
              <p className="text-xs text-muted-foreground mt-1">You were "very confident" but wrong. Slow down on similar questions.</p>
            </div>
            <div className="rounded-lg border border-border p-3">
              <div className="text-xs uppercase tracking-wider text-muted-foreground">Hidden mastery</div>
              <div className="text-lg font-semibold mt-1">{underconfident} guesses were right</div>
              <p className="text-xs text-muted-foreground mt-1">You knew more than you thought. Trust your first instinct more.</p>
            </div>
          </div>
        </Card>
      )}

      {r.topics_studied?.length > 0 && (
        <Card className="p-5">
          <h3 className="font-heading text-base font-semibold mb-3">Topics you touched</h3>
          <div className="flex flex-wrap gap-2">
            {r.topics_studied.slice(0, 24).map((t) => t && <Badge key={t} variant="secondary">{t}</Badge>)}
          </div>
        </Card>
      )}
    </div>
  );
}

function Metric({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: number | string; sub?: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 text-muted-foreground text-xs uppercase tracking-wider">{icon}<span>{label}</span></div>
      <div className="mt-2 text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </Card>
  );
}

function SubjectBar({ name, value, tone }: { name: string; value: number; tone: "strong" | "weak" }) {
  const pct = Math.round(Number(value) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-sm mb-1">
        <span className="font-medium">{name}</span>
        <span className={tone === "strong" ? "text-emerald-600 font-semibold" : "text-amber-600 font-semibold"}>{pct}%</span>
      </div>
      <Progress value={pct} className="h-2" />
    </div>
  );
}
