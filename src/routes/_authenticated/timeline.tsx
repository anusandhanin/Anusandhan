import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Clock, BookOpen, Layers, AlertTriangle, Trophy, Sparkles, Activity, GraduationCap } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getTimeline, type TimelineEvent } from "@/lib/intelligence.functions";

export const Route = createFileRoute("/_authenticated/timeline")({
  head: () => ({
    meta: [
      { title: "AI Learning Timeline — Anusandhan" },
      { name: "description", content: "Your complete learning journey — every quiz, note, flashcard, and mastery milestone in one beautiful timeline." },
      { property: "og:title", content: "AI Learning Timeline — Anusandhan" },
      { property: "og:description", content: "See how your understanding evolves over time — milestones across every module." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell><div className="p-8"><Card className="p-6">
        <h2 className="text-lg font-semibold">Couldn't load timeline</h2>
        <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
        <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
      </Card></div></AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: TimelinePage,
});

const ICONS: Record<TimelineEvent["kind"], React.ReactNode> = {
  quiz_completed: <GraduationCap className="size-4" />,
  mistake: <AlertTriangle className="size-4" />,
  note_created: <BookOpen className="size-4" />,
  flashcard_reviewed: <Layers className="size-4" />,
  session: <Activity className="size-4" />,
  mastery_updated: <Trophy className="size-4" />,
};

const KIND_LABEL: Record<TimelineEvent["kind"], string> = {
  quiz_completed: "Quiz",
  mistake: "Mistake",
  note_created: "Note",
  flashcard_reviewed: "Flashcard",
  session: "Session",
  mastery_updated: "Mastery",
};

function TimelinePage() {
  const call = useServerFn(getTimeline);
  const [subject, setSubject] = useState<string>("all");
  const [kind, setKind] = useState<string>("all");
  const { data, isLoading } = useQuery({
    queryKey: ["timeline", subject],
    queryFn: () => call({ data: { limit: 120, subject: subject === "all" ? null : subject } }),
  });

  const items: TimelineEvent[] = data ?? [];
  const subjects = useMemo(() => Array.from(new Set(items.map((i) => i.subject).filter(Boolean))) as string[], [items]);
  const filtered = kind === "all" ? items : items.filter((i) => i.kind === kind);

  const groups = useMemo(() => {
    const m = new Map<string, TimelineEvent[]>();
    for (const e of filtered) {
      const day = new Date(e.at).toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
      if (!m.has(day)) m.set(day, []);
      m.get(day)!.push(e);
    }
    return [...m.entries()];
  }, [filtered]);

  return (
    <AppShell>
      <div className="p-6 lg:p-10 max-w-4xl mx-auto space-y-6">
        <header className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <Sparkles className="size-3.5" /> Intelligence Suite
          </div>
          <h1 className="font-heading text-3xl sm:text-4xl font-bold">AI Learning Timeline</h1>
          <p className="text-muted-foreground max-w-2xl">Every meaningful moment of your learning journey — grouped by day.</p>
        </header>

        <Card className="p-4 flex flex-wrap gap-3">
          <Select value={subject} onValueChange={setSubject}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Subject" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All subjects</SelectItem>
              {subjects.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={kind} onValueChange={setKind}>
            <SelectTrigger className="w-48"><SelectValue placeholder="Milestone type" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All milestones</SelectItem>
              {(Object.keys(KIND_LABEL) as (keyof typeof KIND_LABEL)[]).map((k) => (
                <SelectItem key={k} value={k}>{KIND_LABEL[k]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Card>

        {isLoading ? (
          <LoadingState label="Loading your timeline…" />
        ) : groups.length === 0 ? (
          <EmptyState icon={<Clock className="size-8" />} title="No milestones yet"
            description="Take a quiz, generate notes, or review a flashcard — your journey will appear here." />
        ) : (
          <div className="space-y-8">
            {groups.map(([day, events]) => (
              <div key={day}>
                <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-3">{day}</div>
                <div className="relative pl-6 border-l border-border space-y-3">
                  {events.map((e, i) => (
                    <div key={i} className="relative">
                      <div className="absolute -left-[27px] top-1 size-4 rounded-full bg-background border-2 border-brand flex items-center justify-center">
                        <div className="size-1.5 rounded-full bg-brand" />
                      </div>
                      <Card className="p-3 sm:p-4">
                        <div className="flex items-start gap-3">
                          <div className="rounded-full p-1.5 bg-muted text-muted-foreground shrink-0">{ICONS[e.kind]}</div>
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2 mb-0.5">
                              <Badge variant="outline" className="text-[10px]">{KIND_LABEL[e.kind]}</Badge>
                              {e.subject && <Badge variant="secondary" className="text-[10px]">{e.subject}</Badge>}
                              <span className="text-[11px] text-muted-foreground">{new Date(e.at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
                            </div>
                            <div className="text-sm font-medium leading-snug">{e.title}</div>
                            {e.detail && <div className="text-xs text-muted-foreground mt-0.5">{e.detail}</div>}
                          </div>
                        </div>
                      </Card>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
