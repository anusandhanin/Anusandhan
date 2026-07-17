import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  BookOpen, Layers, Wand2, Network, AlertTriangle, TrendingUp, Search, Sparkles,
  Plus, ArrowRight, Clock, Compass,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex, slugifyTopic } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";

export const Route = createFileRoute("/_authenticated/study-hub/")({
  head: () => ({
    meta: [
      { title: "Study Hub — Anusandhan" },
      { name: "description", content: "Every note, flashcard, quiz, mind map, mistake, and mastery signal — organized by topic." },
      { property: "og:title", content: "Study Hub — Anusandhan" },
      { property: "og:description", content: "One connected learning workspace powered by Raman AI." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8"><Card className="p-6">
          <h2 className="text-lg font-semibold">Couldn't load your Study Hub</h2>
          <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
          <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
        </Card></div>
      </AppShell>
    );
  },
  notFoundComponent: () => (<AppShell><div className="p-8">Not found.</div></AppShell>),
  component: StudyHubIndex,
});

function StudyHubIndex() {
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const [q, setQ] = useState("");
  const hubs = useStudyHubs();
  const { data, isLoading } = useQuery({
    queryKey: ["study-hub-index", uid],
    queryFn: () => loadTopicIndex(uid),
    enabled: !!uid,
  });

  const groups = useMemo(() => {
    if (!data) return [];
    if (!q.trim()) return data;
    const needle = q.trim().toLowerCase();
    return data
      .map((g) => ({ ...g, topics: g.topics.filter((t) => t.label.toLowerCase().includes(needle) || (t.subject ?? "").toLowerCase().includes(needle)) }))
      .filter((g) => g.topics.length > 0);
  }, [data, q]);

  const totalTopics = data?.reduce((n, g) => n + g.topics.length, 0) ?? 0;

  return (
    <AppShell>
      <PageCanvas>
      <PageShell>
        <PageHeader
          title="Study Hub"
          subtitle="One workspace per chapter. Anusandhan guides you from understanding to mastery."
          actions={
            <Link to="/study-hub/new">
              <Button size="lg"><Plus className="w-4 h-4 mr-2" />Start a Chapter</Button>
            </Link>
          }
        />

        {hubs.length === 0 ? (
          <Section>
            <StartHero />
          </Section>
        ) : (
          <Section title="Continue learning" action={<Link to="/study-hub/new" className="text-sm text-primary hover:underline inline-flex items-center gap-1"><Plus className="w-3.5 h-3.5" />New chapter</Link>}>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {hubs.slice(0, 6).map((h) => (
                <Link key={h.id} to="/study-hub/$topic" params={{ topic: h.id }} search={{ stage: h.currentStage }}>
                  <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{h.subject || h.exam || h.sourceType}</div>
                        <div className="font-semibold truncate mt-0.5">{h.title}</div>
                      </div>
                      <Badge variant="secondary" className="shrink-0 capitalize">{h.currentStage}</Badge>
                    </div>
                    <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
                      <div className="h-full bg-primary" style={{ width: `${Math.round((h.progress || 0) * 100)}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(h.lastOpenedAt).toLocaleDateString()}</span>
                      <span className="inline-flex items-center gap-1 text-primary">Resume<ArrowRight className="w-3 h-3" /></span>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          </Section>
        )}

        <Section title="Browse by topic">
          <div className="flex items-center gap-2 mb-4">
            <Search className="w-4 h-4 text-muted-foreground" />
            <Input placeholder="Search topics or subjects…" value={q} onChange={(e) => setQ(e.target.value)} className="max-w-md" />
            <div className="ml-auto text-sm text-muted-foreground">{totalTopics} topic{totalTopics === 1 ? "" : "s"}</div>
          </div>


          {isLoading ? (
            <LoadingState label="Gathering your learning graph…" />
          ) : groups.length === 0 ? (
            <EmptyState
              icon={BookOpen}
              title="Nothing here yet"
              description="Generate a quiz, note, or flashcard deck and it will automatically appear in your Study Hub, grouped by topic."
              action={<Link to="/ai/quiz-studio"><Button>Start with a quiz</Button></Link>}
            />
          ) : (
            <div className="space-y-6">
              {groups.map((g) => (
                <div key={g.subject}>
                  <div className="flex items-baseline justify-between mb-2">
                    <h3 className="text-lg font-semibold">{g.subject}</h3>
                    <div className="text-xs text-muted-foreground">
                      {g.topics.length} topic{g.topics.length === 1 ? "" : "s"}
                      {g.mastery != null && <span className="ml-3">Mastery {Math.round(g.mastery * 100)}%</span>}
                    </div>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {g.topics.map((t) => (
                      <Link key={t.key} to="/study-hub/$topic" params={{ topic: slugifyTopic(t.label) }}>
                        <Card className="p-4 h-full hover:border-primary/50 transition-colors">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-medium truncate">{t.label}</div>
                              <div className="text-xs text-muted-foreground mt-0.5">
                                {t.lastActivityAt ? `Last studied ${new Date(t.lastActivityAt).toLocaleDateString()}` : "New"}
                              </div>
                            </div>
                            {t.mastery != null && (
                              <Badge variant="secondary" className="shrink-0">{Math.round(t.mastery * 100)}%</Badge>
                            )}
                          </div>
                          <div className="mt-3 grid grid-cols-3 gap-1 text-[11px] text-muted-foreground">
                            <Stat icon={BookOpen} n={t.notes} label="notes" />
                            <Stat icon={Layers} n={t.decks} label="decks" />
                            <Stat icon={Wand2} n={t.quizzes} label="quizzes" />
                            <Stat icon={Network} n={t.mindMaps} label="mind maps" />
                            <Stat icon={AlertTriangle} n={t.mistakes} label="mistakes" />
                            <Stat icon={TrendingUp} n={t.attempts} label="attempts" />
                          </div>
                          {t.avgAccuracy != null && (
                            <div className="mt-2 text-xs text-muted-foreground">
                              Avg accuracy <span className="font-medium text-foreground">{Math.round(t.avgAccuracy * 100)}%</span>
                            </div>
                          )}
                        </Card>
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Section>
      </PageShell>
          </PageCanvas>
    </AppShell>
  );
}

function Stat({ icon: Icon, n, label }: { icon: any; n: number; label: string }) {
  return (
    <div className="flex items-center gap-1">
      <Icon className="w-3 h-3" />
      <span className="tabular-nums text-foreground">{n}</span>
      <span className="truncate">{label}</span>
    </div>
  );
}

function StartHero() {
  return (
    <Card className="relative overflow-hidden p-8 md:p-10">
      <div className="absolute inset-0 pointer-events-none" />
      <div className="relative flex flex-col md:flex-row md:items-center gap-6">
        <div className="grid size-14 place-items-center rounded-2xl bg-primary text-primary-foreground shrink-0">
          <Compass className="w-7 h-7" />
        </div>
        <div className="flex-1">
          <div className="text-[11px] uppercase tracking-widest text-primary font-bold">Anusandhan</div>
          <h2 className="text-2xl md:text-3xl font-semibold mt-1">Start your first chapter</h2>
          <p className="text-sm text-muted-foreground mt-2 max-w-xl">
            Upload a PDF, choose a book, name a topic, or pick an exam — Anusandhan will build a
            complete learning workspace and guide you through seven stages from understanding to mastery.
          </p>
        </div>
        <Link to="/study-hub/new">
          <Button size="lg"><Sparkles className="w-4 h-4 mr-2" />Start a Chapter</Button>
        </Link>
      </div>
    </Card>
  );
}
