// Global Library — the student's permanent academic portfolio.
//
// This is a NEW intelligent view over data that already lives in the app
// (ai_notes, ai_flashcard_decks, ai_generated_quizzes, ai_quiz_attempts,
// mistakes, bookmarks) plus the Study Hub metadata in localStorage. It
// duplicates nothing — every card deep-links back to the underlying studio
// or the owning Study Hub.
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Library as LibraryIcon, Compass, FileText, Layers, Network, Wand2,
  AlertTriangle, Bookmark, Search, Clock, TrendingUp, GraduationCap,
  ArrowRight, Sparkles, Trophy, PenSquare, MessagesSquare, BookOpen,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { LoadingState, EmptyState } from "@/components/ui/state";
import { PageShell, PageHeader, Section } from "@/components/ui/page-primitives";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/integrations/supabase/client";
import { listStudyHubs, useStudyHubs, type StudyHub } from "@/lib/study-hubs";
import { slugifyTopic } from "@/lib/study-hub";

export const Route = createFileRoute("/_authenticated/library")({
  head: () => ({
    meta: [
      { title: "Library — Your academic second brain" },
      { name: "description", content: "Every Study Hub, note, flashcard, mind map, quiz and bookmark you've built — searchable and beautifully organized." },
      { property: "og:title", content: "Library — Anusandhan" },
      { property: "og:description", content: "Your permanent academic portfolio. Every artifact, every attempt, every insight — in one place." },
    ],
  }),
  errorComponent: ({ error }) => (
    <AppShell><div className="p-8"><Card className="p-6">
      <h2 className="text-lg font-semibold">Couldn't load your Library</h2>
      <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
    </Card></div></AppShell>
  ),
  notFoundComponent: () => <AppShell><div className="p-8">Not found.</div></AppShell>,
  component: LibraryPage,
});

type LibraryData = {
  notes: Array<{ id: string; title: string; subject: string | null; topic: string | null; updated_at: string | null; format: string | null }>;
  decks: Array<{ id: string; title: string; subject: string | null; updated_at: string | null }>;
  quizzes: Array<{ id: string; title: string; settings: any; updated_at: string | null }>;
  attempts: Array<{ id: string; quiz_id: string; accuracy: number | null; completed_at: string | null; status: string | null; created_at: string | null }>;
  mistakes: Array<{ id: string; question_text: string; subject: string | null; chapter: string | null; last_seen_at: string | null; mastery: number | null }>;
  bookmarks: Array<{ id: string; item_id: string | null; item_type: string | null; created_at: string | null }>;
};

async function loadLibrary(userId: string): Promise<LibraryData> {
  const [notesR, decksR, quizzesR, attemptsR, mistakesR, bookmarksR] = await Promise.all([
    supabase.from("ai_notes").select("id, title, subject, topic, updated_at, format").eq("user_id", userId).order("updated_at", { ascending: false }).limit(500),
    supabase.from("ai_flashcard_decks").select("id, title, subject, updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(500),
    supabase.from("ai_generated_quizzes").select("id, title, settings, updated_at").eq("user_id", userId).order("updated_at", { ascending: false }).limit(500),
    supabase.from("ai_quiz_attempts").select("id, quiz_id, accuracy, completed_at, status, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500),
    supabase.from("mistakes").select("id, question_text, subject, chapter, last_seen_at, mastery, resolved_at").eq("user_id", userId).is("resolved_at", null).order("last_seen_at", { ascending: false }).limit(500),
    supabase.from("bookmarks").select("id, item_id, item_type, created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(500).then((r) => ({ ...r, data: r.data ?? [] })).catch(() => ({ data: [] as any[], error: null })),
  ]);
  return {
    notes: (notesR.data ?? []) as any,
    decks: (decksR.data ?? []) as any,
    quizzes: (quizzesR.data ?? []) as any,
    attempts: (attemptsR.data ?? []) as any,
    mistakes: (mistakesR.data ?? []) as any,
    bookmarks: (bookmarksR.data ?? []) as any,
  };
}

function LibraryPage() {
  const { user } = useAuth();
  const uid = user?.id ?? "";
  const hubs = useStudyHubs();
  const { data, isLoading } = useQuery({
    queryKey: ["library", uid],
    queryFn: () => loadLibrary(uid),
    enabled: !!uid,
  });
  const [q, setQ] = useState("");

  if (isLoading || !data) {
    return <AppShell><PageShell><LoadingState label="Opening your Library…" /></PageShell></AppShell>;
  }

  const totals = {
    hubs: hubs.length,
    notes: data.notes.filter((n) => n.format !== "mindmap").length,
    mindMaps: data.notes.filter((n) => n.format === "mindmap").length,
    decks: data.decks.length,
    quizzes: data.quizzes.length,
    attempts: data.attempts.filter((a) => a.status === "completed").length,
    mistakes: data.mistakes.length,
    bookmarks: data.bookmarks.length,
  };

  return (
    <AppShell>
      <PageShell>
        <PageHeader
          eyebrow="Library"
          title="Your academic second brain"
          subtitle="Every hub, note, flashcard, mind map, quiz and mistake — in one place."
          actions={
            <Link to="/study-hub/new"><Button><Sparkles className="w-4 h-4 mr-2" />Start a chapter</Button></Link>
          }
        />

        <Section>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              value={q} onChange={(e) => setQ(e.target.value)}
              placeholder="Search across hubs, notes, flashcards, mind maps, quizzes, mistakes…"
              className="pl-9 h-11"
            />
          </div>
        </Section>

        <Section>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
            <StatChip icon={Compass} label="Hubs" value={totals.hubs} />
            <StatChip icon={FileText} label="Notes" value={totals.notes} />
            <StatChip icon={Layers} label="Decks" value={totals.decks} />
            <StatChip icon={Network} label="Mind maps" value={totals.mindMaps} />
            <StatChip icon={Wand2} label="Quizzes" value={totals.quizzes} />
            <StatChip icon={Trophy} label="Attempts" value={totals.attempts} />
            <StatChip icon={AlertTriangle} label="Mistakes" value={totals.mistakes} />
            <StatChip icon={Bookmark} label="Bookmarks" value={totals.bookmarks} />
          </div>
        </Section>

        <Tabs defaultValue="overview" className="mt-4">
          <TabsList className="flex flex-wrap h-auto">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="hubs">Study Hubs</TabsTrigger>
            <TabsTrigger value="notes">Notes</TabsTrigger>
            <TabsTrigger value="flashcards">Flashcards</TabsTrigger>
            <TabsTrigger value="mindmaps">Mind Maps</TabsTrigger>
            <TabsTrigger value="quizzes">Quiz History</TabsTrigger>
            <TabsTrigger value="mistakes">Mistake Book</TabsTrigger>
            <TabsTrigger value="bookmarks">Bookmarks</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="mt-6">
            <OverviewTab hubs={hubs} data={data} query={q} />
          </TabsContent>
          <TabsContent value="hubs" className="mt-6">
            <HubsTab hubs={hubs} query={q} />
          </TabsContent>
          <TabsContent value="notes" className="mt-6">
            <ListTab
              query={q}
              items={data.notes.filter((n) => n.format !== "mindmap").map((n) => ({
                id: n.id, title: n.title, subtitle: n.subject || n.topic || "",
                date: n.updated_at, to: "/notes", icon: FileText,
              }))}
              emptyLabel="notes"
              emptyCta={{ to: "/ai/notes", label: "Generate notes" }}
            />
          </TabsContent>
          <TabsContent value="flashcards" className="mt-6">
            <ListTab
              query={q}
              items={data.decks.map((d) => ({
                id: d.id, title: d.title, subtitle: d.subject || "",
                date: d.updated_at, to: "/flashcards", icon: Layers,
              }))}
              emptyLabel="flashcard decks"
              emptyCta={{ to: "/ai/flashcards-studio", label: "Create a deck" }}
            />
          </TabsContent>
          <TabsContent value="mindmaps" className="mt-6">
            <ListTab
              query={q}
              items={data.notes.filter((n) => n.format === "mindmap").map((n) => ({
                id: n.id, title: n.title, subtitle: n.subject || n.topic || "",
                date: n.updated_at, to: "/ai/mind-maps", icon: Network,
              }))}
              emptyLabel="mind maps"
              emptyCta={{ to: "/ai/mind-maps", label: "Generate a mind map" }}
            />
          </TabsContent>
          <TabsContent value="quizzes" className="mt-6">
            <QuizHistoryTab quizzes={data.quizzes} attempts={data.attempts} query={q} />
          </TabsContent>
          <TabsContent value="mistakes" className="mt-6">
            <MistakesTab mistakes={data.mistakes} query={q} />
          </TabsContent>
          <TabsContent value="bookmarks" className="mt-6">
            {data.bookmarks.length === 0 ? (
              <EmptyState icon={Bookmark} title="No bookmarks yet"
                description="Bookmark notes, questions, flashcards and Raman responses to find them here."
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {data.bookmarks.map((b) => (
                  <Card key={b.id} className="p-4 flex items-center justify-between">
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">{b.item_type ?? "Item"}</div>
                      <div className="text-[11px] text-muted-foreground">{b.created_at ? new Date(b.created_at).toLocaleString() : ""}</div>
                    </div>
                    <Link to="/bookmarks"><Button variant="ghost" size="sm">Open<ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

      </PageShell>
    </AppShell>
  );
}

function StatChip({ icon: Icon, label, value }: { icon: any; label: string; value: number }) {
  return (
    <Card className="p-3">
      <div className="flex items-center gap-2 text-xs text-muted-foreground"><Icon className="w-3.5 h-3.5" />{label}</div>
      <div className="mt-0.5 text-xl font-semibold tabular-nums">{value}</div>
    </Card>
  );
}

function OverviewTab({ hubs, data, query }: { hubs: StudyHub[]; data: LibraryData; query: string }) {
  const q = query.trim().toLowerCase();
  const matchesQ = (s: string | null | undefined) => !q || (s ?? "").toLowerCase().includes(q);

  const inProgress = hubs.filter((h) => (h.progress ?? 0) < 1 && matchesQ(h.title)).slice(0, 6);
  const completed = hubs.filter((h) => (h.progress ?? 0) >= 1 && matchesQ(h.title)).slice(0, 6);

  // Recent activity: merge & sort
  const activity: Array<{ at: string; label: string; sub?: string; icon: any; to?: string; params?: any; search?: any }> = [];
  data.notes.slice(0, 6).forEach((n) => n.updated_at && activity.push({ at: n.updated_at, icon: FileText, label: "Updated note", sub: n.title, to: "/notes" }));
  data.attempts.slice(0, 6).forEach((a) => a.completed_at && activity.push({
    at: a.completed_at, icon: Wand2, label: "Completed quiz",
    sub: a.accuracy != null ? `${Math.round(a.accuracy * 100)}% accuracy` : "", to: "/ai/quiz-studio",
  }));
  data.decks.slice(0, 4).forEach((d) => d.updated_at && activity.push({ at: d.updated_at, icon: Layers, label: "Updated deck", sub: d.title, to: "/flashcards" }));
  hubs.slice(0, 4).forEach((h) => activity.push({ at: new Date(h.lastOpenedAt).toISOString(), icon: Compass, label: `Opened ${h.title}`, sub: h.currentStage, to: "/study-hub/$topic", params: { topic: h.id }, search: { stage: h.currentStage } }));
  activity.sort((a, b) => (b.at > a.at ? 1 : -1));

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="text-sm font-medium flex items-center gap-2"><GraduationCap className="w-4 h-4 text-primary" />Continue learning</div>
          <Link to="/study-hub"><Button variant="ghost" size="sm">View all Study Hubs<ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
        </div>
        {inProgress.length === 0 ? (
          <EmptyState icon={Compass} title="Nothing in progress"
            description="Start a chapter to begin your guided learning journey."
            action={<Link to="/study-hub/new"><Button size="sm"><Sparkles className="w-4 h-4 mr-2" />Start a chapter</Button></Link>}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {inProgress.map((h) => <HubCard key={h.id} hub={h} />)}
          </div>
        )}
      </section>

      {completed.length > 0 && (
        <section>
          <div className="mb-3 text-sm font-medium flex items-center gap-2"><Trophy className="w-4 h-4 text-primary" />Recently completed</div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {completed.map((h) => <HubCard key={h.id} hub={h} />)}
          </div>
        </section>
      )}

      <section>
        <div className="mb-3 text-sm font-medium flex items-center gap-2"><Clock className="w-4 h-4 text-primary" />Recent activity</div>
        {activity.length === 0 ? (
          <Card className="p-6 text-sm text-muted-foreground">Your recent learning moves will appear here.</Card>
        ) : (
          <Card className="p-4">
            <ol className="relative border-l border-border/60 pl-4 space-y-3">
              {activity.slice(0, 10).map((e, i) => {
                const Icon = e.icon;
                const row = (
                  <>
                    <div className="text-sm">{e.label}{e.sub ? <span className="text-muted-foreground"> — {e.sub}</span> : null}</div>
                    <div className="text-[11px] text-muted-foreground">{new Date(e.at).toLocaleString()}</div>
                  </>
                );
                return (
                  <li key={i} className="relative">
                    <span className="absolute -left-[22px] top-1 grid size-4 place-items-center rounded-full bg-background border border-border">
                      <Icon className="w-2.5 h-2.5 text-muted-foreground" />
                    </span>
                    {e.to ? (
                      e.params ? (
                        <Link to={e.to as any} params={e.params} search={e.search as any} className="block hover:opacity-80">{row}</Link>
                      ) : (
                        <Link to={e.to as any} className="block hover:opacity-80">{row}</Link>
                      )
                    ) : row}
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
      </section>
    </div>
  );
}

function HubsTab({ hubs, query }: { hubs: StudyHub[]; query: string }) {
  const q = query.trim().toLowerCase();
  const [groupBy, setGroupBy] = useState<"none" | "subject" | "exam">("none");
  const [sort, setSort] = useState<"recent" | "progress" | "title">("recent");

  const filtered = hubs.filter((h) => {
    if (!q) return true;
    const bag = `${h.title} ${h.subject ?? ""} ${h.exam ?? ""} ${h.chapter ?? ""}`.toLowerCase();
    return bag.includes(q);
  });
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "title") return a.title.localeCompare(b.title);
    if (sort === "progress") return (b.progress ?? 0) - (a.progress ?? 0);
    return b.lastOpenedAt - a.lastOpenedAt;
  });

  const groups = new Map<string, StudyHub[]>();
  if (groupBy === "none") {
    groups.set("All", sorted);
  } else {
    for (const h of sorted) {
      const key = (groupBy === "subject" ? h.subject : h.exam) || "Uncategorized";
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(h);
    }
  }

  if (hubs.length === 0) {
    return (
      <EmptyState icon={Compass} title="No Study Hubs yet"
        description="Every chapter you study becomes a permanent workspace in your Library."
        action={<Link to="/study-hub/new"><Button><Sparkles className="w-4 h-4 mr-2" />Start a chapter</Button></Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 items-center">
        <div className="text-xs text-muted-foreground mr-2">Group by</div>
        {(["none", "subject", "exam"] as const).map((g) => (
          <Button key={g} variant={groupBy === g ? "default" : "outline"} size="sm" onClick={() => setGroupBy(g)}>
            {g === "none" ? "None" : g[0].toUpperCase() + g.slice(1)}
          </Button>
        ))}
        <div className="text-xs text-muted-foreground ml-4 mr-2">Sort</div>
        {(["recent", "progress", "title"] as const).map((s) => (
          <Button key={s} variant={sort === s ? "default" : "outline"} size="sm" onClick={() => setSort(s)}>
            {s[0].toUpperCase() + s.slice(1)}
          </Button>
        ))}
      </div>
      {[...groups.entries()].map(([groupName, list]) => (
        <div key={groupName}>
          {groupBy !== "none" && <div className="text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">{groupName}</div>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {list.map((h) => <HubCard key={h.id} hub={h} />)}
          </div>
        </div>
      ))}
    </div>
  );
}

function HubCard({ hub }: { hub: StudyHub }) {
  const pct = Math.round((hub.progress ?? 0) * 100);
  const stageLabel: Record<string, string> = {
    explore: "Explore", learn: "Learn", discuss: "Discuss", apply: "Apply",
    master: "Master", revise: "Revise", archive: "Library",
  };
  return (
    <Link
      to="/study-hub/$topic"
      params={{ topic: hub.id }}
      search={{ stage: hub.currentStage }}
      className="block"
    >
      <Card className="p-4 hover:border-primary/40 transition-colors h-full">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-widest font-bold text-primary">{hub.subject || hub.exam || "Chapter"}</div>
            <div className="mt-0.5 font-semibold truncate">{hub.title}</div>
            {hub.chapter && hub.chapter !== hub.title && <div className="text-xs text-muted-foreground truncate">{hub.chapter}</div>}
          </div>
          <Badge variant="secondary" className="shrink-0">{stageLabel[hub.currentStage] ?? hub.currentStage}</Badge>
        </div>
        <div className="mt-3 h-1.5 rounded-full bg-muted overflow-hidden">
          <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
        <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
          <span>{pct}% progress</span>
          <span>{new Date(hub.lastOpenedAt).toLocaleDateString()}</span>
        </div>
      </Card>
    </Link>
  );
}

function ListTab({
  items, query, emptyLabel, emptyCta,
}: {
  items: Array<{ id: string; title: string; subtitle?: string; date: string | null; to: string; icon: any }>;
  query: string; emptyLabel: string; emptyCta: { to: string; label: string };
}) {
  const q = query.trim().toLowerCase();
  const filtered = items.filter((it) => !q || `${it.title} ${it.subtitle ?? ""}`.toLowerCase().includes(q));
  if (items.length === 0) {
    return (
      <EmptyState icon={FileText} title={`No ${emptyLabel} yet`}
        description={`Everything you generate will land here.`}
        action={<Link to={emptyCta.to}><Button><Sparkles className="w-4 h-4 mr-2" />{emptyCta.label}</Button></Link>}
      />
    );
  }
  if (filtered.length === 0) {
    return <Card className="p-6 text-sm text-muted-foreground">No matches for "{query}".</Card>;
  }
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
      {filtered.map((it) => {
        const Icon = it.icon;
        return (
          <Link key={it.id} to={it.to} className="block">
            <Card className="p-4 hover:border-primary/40 transition-colors">
              <div className="flex items-start gap-3">
                <div className="grid size-9 place-items-center rounded-lg bg-primary/10 text-primary shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-medium truncate">{it.title}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {it.subtitle}{it.subtitle && it.date ? " · " : ""}{it.date ? new Date(it.date).toLocaleDateString() : ""}
                  </div>
                </div>
                <ArrowRight className="w-4 h-4 text-muted-foreground" />
              </div>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function QuizHistoryTab({
  quizzes, attempts, query,
}: { quizzes: LibraryData["quizzes"]; attempts: LibraryData["attempts"]; query: string }) {
  const q = query.trim().toLowerCase();
  const quizById = new Map(quizzes.map((z) => [z.id, z]));
  const completed = attempts.filter((a) => a.status === "completed");
  const filtered = completed.filter((a) => {
    const z = quizById.get(a.quiz_id);
    if (!q) return true;
    return `${z?.title ?? ""}`.toLowerCase().includes(q);
  });
  if (completed.length === 0) {
    return (
      <EmptyState icon={Wand2} title="No quiz attempts yet"
        description="Every quiz you take will be recorded here with accuracy and improvement trends."
        action={<Link to="/ai/quiz-studio"><Button><Sparkles className="w-4 h-4 mr-2" />Generate a quiz</Button></Link>}
      />
    );
  }
  const accs = completed.map((a) => a.accuracy ?? 0);
  const avg = accs.length ? Math.round(accs.reduce((a, b) => a + b, 0) / accs.length * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <StatChip icon={Wand2} label="Attempts" value={completed.length} />
        <StatChip icon={TrendingUp} label="Avg accuracy %" value={avg} />
        <StatChip icon={BookOpen} label="Quizzes" value={quizzes.length} />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {filtered.map((a) => {
          const z = quizById.get(a.quiz_id);
          const pct = a.accuracy != null ? Math.round(a.accuracy * 100) : null;
          const settings = (z?.settings as any) || {};
          return (
            <Card key={a.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-medium truncate">{z?.title ?? "Quiz"}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {settings.topic || settings.subject || "—"}
                    {settings.difficulty ? ` · ${settings.difficulty}` : ""}
                    {settings.numQuestions ? ` · ${settings.numQuestions} Q` : ""}
                  </div>
                </div>
                {pct != null && <Badge variant="secondary" className="tabular-nums shrink-0">{pct}%</Badge>}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground">{a.completed_at ? new Date(a.completed_at).toLocaleString() : ""}</span>
                <Link to="/ai/quiz-studio"><Button size="sm" variant="ghost">Open<ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

function MistakesTab({ mistakes, query }: { mistakes: LibraryData["mistakes"]; query: string }) {
  const q = query.trim().toLowerCase();
  const groups = new Map<string, LibraryData["mistakes"]>();
  for (const m of mistakes) {
    if (q && !`${m.question_text} ${m.subject ?? ""} ${m.chapter ?? ""}`.toLowerCase().includes(q)) continue;
    const key = m.subject || "Uncategorized";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(m);
  }

  if (mistakes.length === 0) {
    return (
      <EmptyState icon={AlertTriangle} title="Mistake Book is empty"
        description="Every question you get wrong is automatically added here — no manual effort needed."
        action={<Link to="/study-hub"><Button variant="secondary">Practice a chapter</Button></Link>}
      />
    );
  }

  return (
    <div className="space-y-6">
      {[...groups.entries()].map(([subject, list]) => (
        <div key={subject}>
          <div className="text-xs uppercase tracking-widest font-semibold text-muted-foreground mb-2">
            {subject} <span className="text-foreground/70 normal-case tracking-normal">· {list.length}</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {list.slice(0, 20).map((m) => (
              <Card key={m.id} className="p-4">
                <div className="text-sm line-clamp-2">{m.question_text}</div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>{m.chapter ?? subject}</span>
                  <span>{m.last_seen_at ? new Date(m.last_seen_at).toLocaleDateString() : ""}</span>
                </div>
                <div className="mt-3 flex gap-2">
                  <Link to="/mistake-book"><Button size="sm" variant="secondary">Retry<ArrowRight className="w-3.5 h-3.5 ml-1" /></Button></Link>
                  {m.chapter && (
                    <Link to="/study-hub/$topic" params={{ topic: slugifyTopic(m.chapter) }} search={{ stage: "discuss" }}>
                      <Button size="sm" variant="ghost"><MessagesSquare className="w-3.5 h-3.5 mr-1" />Ask Raman</Button>
                    </Link>
                  )}
                </div>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
