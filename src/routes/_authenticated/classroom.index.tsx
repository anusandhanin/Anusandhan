import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { memo, useMemo } from "react";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen, ArrowRight, Compass, Plus, TrendingUp, Layers,
  AlertTriangle, Clock,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { LoadingState } from "@/components/ui/state";
import { useAuth } from "@/lib/auth";
import { loadTopicIndex } from "@/lib/study-hub";
import { useStudyHubs } from "@/lib/study-hubs";
import { getLastChapter } from "@/lib/classroom-context";
import { ClassroomShell } from "@/components/classroom/workspace-shell";
import { DesktopClassroom } from "@/components/classroom/desktop-classroom";

export const Route = createFileRoute("/_authenticated/classroom/")({
  head: () => ({
    meta: [
      { title: "Classroom — Anusandhan" },
      { name: "description", content: "Continue learning, jump into a chapter, and see mastery across every subject." },
    ],
  }),
  component: ClassroomDashboard,
});

function ClassroomDashboard() {
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const hubs = useStudyHubs();
  const last = useMemo(() => getLastChapter(), [hubs]);

  const { data: subjects, isLoading } = useQuery({
    queryKey: ["classroom-subject-index", uid],
    queryFn: () => loadTopicIndex(uid),
    enabled: !!uid,
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });

  const recentHubs = useMemo(
    () => [...hubs].sort((a, b) => b.lastOpenedAt - a.lastOpenedAt).slice(0, 6),
    [hubs],
  );

  const { totalTopics, weakTopics } = useMemo(() => {
    const groups = subjects ?? [];
    const total = groups.reduce((n, g) => n + g.topics.length, 0);
    const weak = groups
      .flatMap((g) => g.topics)
      .filter((t) => (t.mastery ?? t.avgAccuracy ?? 1) < 0.6)
      .sort((a, b) => (a.mastery ?? a.avgAccuracy ?? 0) - (b.mastery ?? b.avgAccuracy ?? 0))
      .slice(0, 5);
    return { totalTopics: total, weakTopics: weak };
  }, [subjects]);

  return (
    <AppShell>
      {/* Desktop workspace (≥1024px) */}
      <div className="hidden lg:block">
        <DesktopClassroom
          hubs={hubs}
          subjects={subjects}
          weakTopics={weakTopics}
          last={last}
          isLoading={isLoading}
        />
      </div>
      {/* Mobile / tablet — original layout preserved */}
      <div className="lg:hidden">
      <PageShell>
        <ClassroomShell chapter={null}>
          <PageHeader
            eyebrow="Classroom"
            title="Your learning workspace"
            subtitle="One chapter, one workspace. Everything connected — notes, doubts, practice, mastery, revision."
            actions={
              <Link to="/study-hub/new">
                <Button size="lg"><Plus className="w-4 h-4 mr-2" />Start a Chapter</Button>
              </Link>
            }
          />


          {/* Quick resume */}
          <Section>
            <div className="grid gap-4 md:grid-cols-2">
              {last ? (
                <ResumeCard
                  slug={last.slug}
                  label={last.label}
                  stage={last.stage ?? "learn"}
                  openedAt={last.openedAt}
                />
              ) : (
                <EmptyResumeCard />
              )}
              <StatsCard
                totalChapters={hubs.length}
                totalTopics={totalTopics}
                weakCount={weakTopics.length}
              />
            </div>
          </Section>

          {/* Continue / recent chapters */}
          <Section
            title="Continue where you left off"
            
          >
            {recentHubs.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                No chapters yet. Start one to build your Learn → Understand → Practice → Master → Revise → Resources workspace.
              </Card>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {recentHubs.map((h) => (
                  <ChapterCard key={h.id} slug={h.id} title={h.title} subject={h.subject ?? undefined} lastOpened={h.lastOpenedAt} progress={h.progress} />
                ))}
              </div>
            )}
          </Section>

          {/* Weak topics — quick jump into Practice */}
          {weakTopics.length > 0 && (
            <Section
              title="Needs attention"
              
            >
              <div className="grid gap-3 sm:grid-cols-2">
                {weakTopics.map((t) => (
                  <Card key={t.label} className="p-4 flex items-center gap-3">
                    <div className="grid size-10 place-items-center rounded-xl bg-amber-500/10 text-amber-600 shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{t.label}</div>
                      <div className="text-xs text-muted-foreground">
                        {Math.round(((t.mastery ?? t.avgAccuracy) ?? 0) * 100)}% mastery
                      </div>
                    </div>
                    <Link
                      to="/classroom/$chapter"
                      params={{ chapter: t.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") }}
                      search={{ stage: "practice" }}
                    >
                      <Button size="sm" variant="secondary">Practice <ArrowRight className="w-3 h-3 ml-1" /></Button>
                    </Link>
                  </Card>
                ))}
              </div>
            </Section>
          )}

          {/* Subjects */}
          <Section
            title="Subjects"
            
            action={
              <Link to="/study-hub">
                <Button variant="ghost" size="sm">All subjects <ArrowRight className="w-3 h-3 ml-1" /></Button>
              </Link>
            }
          >
            {isLoading ? (
              <LoadingState label="Loading subjects…" />
            ) : !subjects || subjects.length === 0 ? (
              <Card className="p-8 text-center text-sm text-muted-foreground">
                No subjects yet. Start a chapter — Anusandhan will organize it under the right subject.
              </Card>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                {subjects.slice(0, 4).map((g) => (
                  <Card key={g.subject} className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <div className="grid size-8 place-items-center rounded-lg bg-primary/10 text-primary">
                          <BookOpen className="w-4 h-4" />
                        </div>
                        <div className="font-semibold">{g.subject}</div>
                        <Badge variant="secondary">{g.topics.length}</Badge>
                      </div>
                    </div>
                    <ul className="space-y-1">
                      {g.topics.slice(0, 4).map((t) => (
                        <li key={t.label}>
                          <Link
                            to="/classroom/$chapter"
                            params={{ chapter: t.label.toLowerCase().replace(/[^a-z0-9]+/g, "-") }}
                            search={{ stage: "learn" }}
                            className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-muted transition-colors text-sm"
                          >
                            <span className="truncate">{t.label}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-muted-foreground" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ))}
              </div>
            )}
          </Section>
        </ClassroomShell>
      </PageShell>
      </div>
    </AppShell>
  );
}

const ResumeCard = memo(function ResumeCard({ slug, label, stage, openedAt }: { slug: string; label: string; stage: string; openedAt: number }) {
  return (
    <Card className="p-5 bg-gradient-to-br from-indigo-500/10 via-violet-500/5 to-transparent border-indigo-500/20">
      <div className="text-[10px] uppercase tracking-widest font-bold text-indigo-600">Continue learning</div>
      <div className="mt-1 text-xl font-heading font-bold truncate">{label}</div>
      <div className="mt-0.5 text-xs text-muted-foreground flex items-center gap-1">
        <Clock className="w-3 h-3" /> {openedAt ? new Date(openedAt).toLocaleString() : "Recently"}
      </div>
      <div className="mt-4">
        <Link to="/classroom/$chapter" params={{ chapter: slug }} search={{ stage: stage as any }}>
          <Button>Resume <ArrowRight className="w-4 h-4 ml-1.5" /></Button>
        </Link>
      </div>
    </Card>
  );
});

const EmptyResumeCard = memo(function EmptyResumeCard() {
  return (
    <Card className="p-5 border-dashed">
      <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Continue learning</div>
      <div className="mt-1 text-lg font-heading font-semibold">Start your first chapter</div>
      <p className="mt-1 text-sm text-muted-foreground">Anusandhan will build a full workspace around it — notes, doubts, practice, mastery, revision.</p>
      <div className="mt-4">
        <Link to="/study-hub/new"><Button><Plus className="w-4 h-4 mr-1.5" />Start a Chapter</Button></Link>
      </div>
    </Card>
  );
});

const StatsCard = memo(function StatsCard({ totalChapters, totalTopics, weakCount }: { totalChapters: number; totalTopics: number; weakCount: number }) {
  return (
    <Card className="p-5">
      <div className="text-[10px] uppercase tracking-widest font-bold text-muted-foreground">Workspace stats</div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <Stat icon={Compass} label="Chapters" value={totalChapters} />
        <Stat icon={Layers} label="Topics" value={totalTopics} />
        <Stat icon={AlertTriangle} label="Weak" value={weakCount} />
      </div>
    </Card>
  );
});

const Stat = memo(function Stat({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: number }) {
  return (
    <div>
      <div className="flex items-center gap-1 text-xs text-muted-foreground"><Icon className="w-3 h-3" />{label}</div>
      <div className="text-2xl font-bold tabular-nums">{value}</div>
    </div>
  );
});

const ChapterCard = memo(function ChapterCard({ slug, title, subject, lastOpened, progress }: { slug: string; title: string; subject?: string; lastOpened: number; progress: number }) {
  const pct = Math.round((progress || 0) * 100);
  return (
    <Link to="/classroom/$chapter" params={{ chapter: slug }} search={{ stage: "learn" }}>
      <Card className="p-4 h-full hover:border-primary/50 transition-colors group">
        <div className="flex items-center gap-2 text-[10px] uppercase tracking-widest font-bold text-muted-foreground">
          {subject && <span className="truncate">{subject}</span>}
        </div>
        <div className="mt-1 font-semibold truncate group-hover:text-primary transition-colors">{title}</div>
        <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
          <span className="flex items-center gap-1"><TrendingUp className="w-3 h-3" />{pct}%</span>
          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{new Date(lastOpened).toLocaleDateString()}</span>
        </div>
      </Card>
    </Link>
  );
});
