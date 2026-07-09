// Slice 10 — Raman Command Center.
// A thin UI workspace over the existing Orchestrator, Agent Runtime, Student
// Learning Intelligence, Knowledge Graph, and Notification Engine. All data
// comes from existing hooks; no business logic is duplicated here.

import { memo, useCallback, useMemo, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Sparkles, Compass, ListChecks, BookOpen, Layers, NotebookPen, FlaskConical,
  FileText, CalendarClock, Brain, Search as SearchIcon, Play, Home as HomeIcon,
  MessageCircle, Bot, Database, GraduationCap, Newspaper, Settings, TrendingUp,
  AlertTriangle, Rocket, ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { AgentTasksPanel } from "@/components/raman/AgentTasksPanel";
import { useAgentTasks } from "@/lib/agent-runtime/use-agent-tasks";
import { useStudentLearningIntelligence } from "@/lib/student-learning-intelligence";
import {
  createAgentJob, listAgentWorkflows,
} from "@/lib/agent-runtime/runtime.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/raman/command-center")({
  head: () => ({
    meta: [
      { title: "Raman Command Center — Your AI Workspace | Anusandhan" },
      { name: "description", content: "Launch, monitor, and manage every AI capability in Anusandhan from a single workspace: agent tasks, insights, recommendations, memory, and knowledge." },
    ],
  }),
  component: RamanCommandCenter,
});

// ── Sidebar ──────────────────────────────────────────────────────────────
type SidebarItem = { id: string; label: string; icon: typeof HomeIcon; to?: string };
const SIDEBAR: Array<{ heading: string; items: SidebarItem[] }> = [
  { heading: "Workspace", items: [
    { id: "home", label: "Home", icon: HomeIcon },
    { id: "tasks", label: "Agent Tasks", icon: Bot },
    { id: "insights", label: "AI Insights", icon: TrendingUp },
    { id: "recommendations", label: "Recommendations", icon: Sparkles },
    { id: "launcher", label: "Workflow Launcher", icon: Rocket },
    { id: "memory", label: "AI Memory", icon: Brain },
    { id: "knowledge", label: "Knowledge Base", icon: Database },
    { id: "timeline", label: "Activity Timeline", icon: CalendarClock },
    { id: "search", label: "Universal Search", icon: SearchIcon },
  ]},
  { heading: "Studios", items: [
    { id: "conv", label: "Conversations", icon: MessageCircle, to: "/mentor" },
    { id: "plans", label: "Study Plans", icon: Compass, to: "/ai/study-planner" },
    { id: "notes", label: "Notes", icon: NotebookPen, to: "/ai/notes" },
    { id: "flash", label: "Flashcards", icon: Layers, to: "/ai/flashcards-studio" },
    { id: "mocks", label: "Mock Builder", icon: FlaskConical, to: "/ai/mock-tests" },
    { id: "pdf", label: "PDF Workspace", icon: FileText, to: "/ai/pdf" },
    { id: "ca", label: "Current Affairs", icon: Newspaper, to: "/exam-hub" },
    { id: "exams", label: "Exam Hub", icon: GraduationCap, to: "/exam-hub" },
    { id: "settings", label: "Settings", icon: Settings, to: "/profile" },
  ]},
];

// ── Workflow launcher presets ────────────────────────────────────────────
const LAUNCH_PRESETS: Array<{ workflow: string; label: string; icon: typeof Rocket; hint?: string }> = [
  { workflow: "study_plan_generator", label: "Build Study Plan", icon: Compass, hint: "12-week personalized plan" },
  { workflow: "subject_notes_generator", label: "Generate Notes", icon: NotebookPen, hint: "Structured chapter notes" },
  { workflow: "flashcard_builder", label: "Create Flashcards", icon: Layers, hint: "Spaced-repetition set" },
  { workflow: "quiz_generator", label: "Generate Quiz", icon: ListChecks, hint: "Adaptive practice quiz" },
  { workflow: "mock_generator", label: "Build Mock", icon: FlaskConical, hint: "Full-length calibrated mock" },
  { workflow: "pdf_knowledge_extraction", label: "Analyze PDF", icon: FileText, hint: "Extract concepts + summaries" },
  { workflow: "current_affairs_digest", label: "Weekly Current Affairs", icon: Newspaper, hint: "Prelims + mains angles" },
  { workflow: "revision_scheduler", label: "Revision Planner", icon: BookOpen, hint: "Spaced 30-day schedule" },
  { workflow: "exam_strategy_builder", label: "Exam Strategy", icon: GraduationCap, hint: "Section-wise attack plan" },
  { workflow: "pyq_analyzer", label: "Analyze PYQs", icon: TrendingUp, hint: "Trend + forecast report" },
];

function RamanCommandCenter() {
  const [active, setActive] = useState("home");
  const [search, setSearch] = useState("");
  const openTab = useCallback((tab: string) => setActive(tab), []);

  return (
    <div className="min-h-[calc(100dvh-3rem)] flex bg-background text-foreground">
      {/* Sidebar */}
      <aside className="w-64 shrink-0 border-r bg-muted/30 hidden md:flex flex-col">
        <div className="p-4 border-b flex items-center gap-2">
          <Bot className="size-5 text-primary" aria-hidden="true" />
          <div>
            <div className="font-semibold">Raman</div>
            <div className="text-xs text-muted-foreground">Command Center</div>
          </div>
        </div>
        <ScrollArea className="flex-1">
          <nav className="p-3 space-y-6" aria-label="Command center navigation">
            {SIDEBAR.map((section) => (
              <div key={section.heading} className="space-y-1">
                <div className="text-[10px] font-semibold uppercase text-muted-foreground px-2 mb-1">
                  {section.heading}
                </div>
                {section.items.map((item) => {
                  const Icon = item.icon;
                  const cls = `w-full flex items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent ${active === item.id ? "bg-accent font-medium" : "text-muted-foreground"}`;
                  if (item.to) {
                    return (
                      <Link key={item.id} to={item.to} className={cls}>
                        <Icon className="size-4" aria-hidden="true" /> {item.label}
                      </Link>
                    );
                  }
                  return (
                    <button
                      key={item.id}
                      type="button"
                      className={cls}
                      onClick={() => openTab(item.id)}
                      aria-current={active === item.id ? "page" : undefined}
                    >
                      <Icon className="size-4" aria-hidden="true" /> {item.label}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </ScrollArea>
      </aside>

      {/* Main */}
      <main className="flex-1 min-w-0">
        <header className="h-14 border-b flex items-center gap-3 px-4">
          <SearchIcon className="size-4 text-muted-foreground" aria-hidden="true" />
          <label htmlFor="cc-search" className="sr-only">Search Raman workspace</label>
          <Input
            id="cc-search"
            placeholder="Search conversations, notes, flashcards, knowledge, memory…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="max-w-xl border-0 focus-visible:ring-0 focus-visible:ring-offset-0 px-0 h-9"
          />
          <div className="ml-auto flex items-center gap-2">
            <Link to="/mentor" className="text-sm text-muted-foreground hover:text-foreground inline-flex items-center gap-1">
              Open chat <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </div>
        </header>

        <div className="p-4 md:p-6 max-w-7xl">
          <Tabs value={active} onValueChange={setActive}>
            <TabsList className="mb-4 flex-wrap h-auto">
              <TabsTrigger value="home">Home</TabsTrigger>
              <TabsTrigger value="tasks">Agent Tasks</TabsTrigger>
              <TabsTrigger value="insights">Insights</TabsTrigger>
              <TabsTrigger value="recommendations">Recommendations</TabsTrigger>
              <TabsTrigger value="launcher">Launcher</TabsTrigger>
              <TabsTrigger value="memory">Memory</TabsTrigger>
              <TabsTrigger value="knowledge">Knowledge</TabsTrigger>
              <TabsTrigger value="timeline">Timeline</TabsTrigger>
              <TabsTrigger value="search">Search</TabsTrigger>
            </TabsList>

            {/* Only mount the active panel so cross-panel queries don't all
                fire on first render. Radix TabsContent otherwise mounts all
                children (just hides inactive ones), which was firing every
                data hook in parallel on entry. */}
            <TabsContent value={active} forceMount>
              {active === "home" && <HomePanel onOpen={openTab} />}
              {active === "tasks" && <AgentTasksPanel />}
              {active === "insights" && <InsightsPanel />}
              {active === "recommendations" && <RecommendationsPanel />}
              {active === "launcher" && <WorkflowLauncher />}
              {active === "memory" && <MemoryPanel />}
              {active === "knowledge" && <KnowledgePanel />}
              {active === "timeline" && <TimelinePanel />}
              {active === "search" && <SearchPanel query={search} />}
            </TabsContent>
          </Tabs>
        </div>
      </main>
    </div>
  );
}


// ── Home ─────────────────────────────────────────────────────────────────
const HomePanel = memo(function HomePanel({ onOpen }: { onOpen: (tab: string) => void }) {
  const sli = useStudentLearningIntelligence();
  const { data: jobs = [] } = useAgentTasks();
  const { running, done } = useMemo(() => ({
    running: jobs.filter((j) => j.status === "running" || j.status === "queued"),
    done: jobs.filter((j) => j.status === "completed").slice(0, 3),
  }), [jobs]);
  const readiness = sli.data?.readiness;

  return (
    <div className="grid gap-4 md:grid-cols-3">
      <Card className="md:col-span-2">
        <CardHeader>
          <CardTitle>Today</CardTitle>
          <CardDescription>Your daily mission, readiness, and pending AI actions.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <div className="text-sm text-muted-foreground mb-1">Overall Readiness</div>
            <Progress value={readiness?.score ?? 0} />
            <div className="mt-1 text-xs text-muted-foreground">
              {readiness ? `${Math.round(readiness.score)} / 100` : "Loading…"}
              {readiness?.drivers?.[0] && (
                <> · Top driver: <span className="text-foreground">{readiness.drivers[0].label}</span></>
              )}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm"><Link to="/mentor">Continue with Raman</Link></Button>
            <Button asChild size="sm" variant="outline"><Link to="/ai/study-planner">Open Study Plan</Link></Button>
            <Button size="sm" variant="outline" onClick={() => onOpen("launcher")}>Launch a workflow</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Running AI</CardTitle>
          <CardDescription>{running.length} active · {done.length} recently completed</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {running.slice(0, 3).map((j) => (
            <div key={j.id} className="text-sm">
              <div className="flex justify-between">
                <span className="truncate">{j.title}</span>
                <Badge variant="secondary">{Math.round(j.progress)}%</Badge>
              </div>
              <Progress value={j.progress} className="h-1 mt-1" />
            </div>
          ))}
          {running.length === 0 && (
            <div className="text-sm text-muted-foreground italic">Nothing running.</div>
          )}
          <Button variant="ghost" size="sm" className="w-full mt-2" onClick={() => onOpen("tasks")}>
            View all tasks <ArrowRight className="size-3.5 ml-1" />
          </Button>
        </CardContent>
      </Card>

      <Card className="md:col-span-3">
        <CardHeader>
          <CardTitle>AI Suggestions</CardTitle>
          <CardDescription>Top 3 personalized next actions from Student Learning Intelligence.</CardDescription>
        </CardHeader>
        <CardContent>
          <TopRecommendations limit={3} />
        </CardContent>
      </Card>
    </div>
  );
});

// ── Insights ─────────────────────────────────────────────────────────────
const InsightsPanel = memo(function InsightsPanel() {
  const { data: sli, isLoading } = useStudentLearningIntelligence();
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading insights…</div>;
  if (!sli) return <div className="text-sm text-muted-foreground">No insights yet.</div>;
  const weak = sli.knowledge_graph.weak[0];
  const due = sli.knowledge_graph.due_for_review[0];
  const cov = sli.knowledge_graph.coverage;
  const forgetting = [...sli.knowledge_graph.nodes]
    .sort((a, b) => (b.forgetting_probability ?? 0) - (a.forgetting_probability ?? 0))[0];
  return (
    <div className="grid gap-4 md:grid-cols-3">
      <InsightCard title="Weakest Topic" value={weak?.title ?? "—"}
        reason={weak ? `Mastery ${(weak.mastery * 100).toFixed(0)}% · retention ${(weak.retention_score * 100).toFixed(0)}%` : "No weak signal yet."} />
      <InsightCard title="Highest Revision Priority" value={due?.title ?? "—"}
        reason={due ? `Due ${due.revision_urgency}` : "No due items."} />
      <InsightCard title="Syllabus Coverage" value={`${cov.mastered + cov.progressing}/${cov.total}`}
        reason={`Mastered ${cov.mastered} · progressing ${cov.progressing} · weak ${cov.weak}`} />
      <InsightCard title="Readiness" value={`${Math.round(sli.readiness.score)} / 100`}
        reason={sli.readiness.drivers?.[0]?.label ?? "Based on mastery, retention, and consistency."} />
      <InsightCard title="Most Likely To Forget" value={forgetting?.title ?? "—"}
        reason={forgetting ? `${Math.round((forgetting.forgetting_probability ?? 0) * 100)}% forgetting risk` : "—"} />
      <InsightCard title="Daily Consistency" value={`${Math.round(sli.daily.consistency_score * 100)}%`}
        reason={`Streak ${sli.daily.streak_current}d · momentum ${sli.daily.learning_momentum}`} />
    </div>
  );
});

const InsightCard = memo(function InsightCard({ title, value, reason }: { title: string; value: string; reason: string }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardDescription>{title}</CardDescription>
        <CardTitle className="text-xl">{value}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-xs text-muted-foreground flex items-start gap-1">
          <AlertTriangle className="size-3 mt-0.5 shrink-0" /> {reason}
        </p>
      </CardContent>
    </Card>
  );
});

// ── Recommendations ──────────────────────────────────────────────────────
const TopRecommendations = memo(function TopRecommendations({ limit }: { limit: number }) {
  const { data: sli } = useStudentLearningIntelligence();
  const recs = (sli?.recommendations ?? []).slice(0, limit);
  if (recs.length === 0) return <div className="text-sm text-muted-foreground italic">No recommendations yet.</div>;
  return (
    <div className="grid gap-2 md:grid-cols-3">
      {recs.map((r) => (
        <div key={r.id} className="rounded-md border p-3 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <div className="font-medium text-sm truncate">{r.title}</div>
            <Badge variant="outline">P{r.priority}</Badge>
          </div>
          <div className="text-xs text-muted-foreground">{r.reason}</div>
        </div>
      ))}
    </div>
  );
});

const RecommendationsPanel = memo(function RecommendationsPanel() {
  const { data: sli, isLoading } = useStudentLearningIntelligence();
  if (isLoading) return <div className="text-sm text-muted-foreground">Loading…</div>;
  const recs = sli?.recommendations ?? [];
  if (recs.length === 0) return <div className="text-sm text-muted-foreground">No recommendations right now.</div>;
  return (
    <div className="grid gap-3 md:grid-cols-2">
      {recs.map((r) => (
        <Card key={r.id}>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">{r.title}</CardTitle>
              <Badge variant="secondary">Impact {Math.round(r.expected_impact * 100)}%</Badge>
            </div>
            <CardDescription>{r.kind.replaceAll("_", " ")}</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-muted-foreground">{r.reason}</p>
          </CardContent>
        </Card>
      ))}
    </div>
  );
});

// ── Launcher ─────────────────────────────────────────────────────────────
const WorkflowLauncher = memo(function WorkflowLauncher() {
  const create = useServerFn(createAgentJob);
  const listWorkflows = useServerFn(listAgentWorkflows);
  const qc = useQueryClient();
  const { data: workflows } = useQuery({
    queryKey: ["agent-workflows"],
    queryFn: () => listWorkflows(),
    staleTime: 5 * 60_000,
  });
  const registered = useMemo(
    () => new Set((workflows ?? []).map((w) => w.id)),
    [workflows],
  );
  const presets = useMemo(
    () => LAUNCH_PRESETS.filter((p) => registered.size === 0 || registered.has(p.workflow)),
    [registered],
  );

  const launch = useCallback(async (workflow: string, label: string) => {
    try {
      await create({ data: { workflow, title: label } });
      toast.success(`Started: ${label}`);
      qc.invalidateQueries({ queryKey: ["agent-jobs"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to start workflow");
    }
  }, [create, qc]);

  return (
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {presets.map((p) => {
        const Icon = p.icon;
        return (
          <Card key={p.workflow}>
            <CardHeader className="pb-2">
              <div className="flex items-center gap-2">
                <Icon className="size-5 text-primary" aria-hidden="true" />
                <CardTitle className="text-base">{p.label}</CardTitle>
              </div>
              {p.hint && <CardDescription>{p.hint}</CardDescription>}
            </CardHeader>
            <CardContent>
              <Button size="sm" onClick={() => launch(p.workflow, p.label)}>
                <Play className="size-3.5 mr-1" aria-hidden="true" /> Launch
              </Button>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
});


// ── Memory / Knowledge / Timeline / Search (progressive stubs) ───────────
const MemoryPanel = memo(function MemoryPanel() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>AI Memory</CardTitle>
        <CardDescription>Inspect what Raman remembers about you.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-muted-foreground">
        <p>
          Long-term learning memory is organized by exam, subject, topic, conversation,
          uploaded documents, generated notes, mock history, weak topics, and preferences.
          Vector embeddings are never exposed here — only human-readable summaries.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm" variant="outline"><Link to="/mentor">Open memory in chat</Link></Button>
          <Button asChild size="sm" variant="outline"><Link to="/profile">Manage preferences</Link></Button>
        </div>
      </CardContent>
    </Card>
  );
});

const KnowledgePanel = memo(function KnowledgePanel() {
  const { data: sli } = useStudentLearningIntelligence();
  const nodes = sli?.knowledge_graph.nodes ?? [];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Knowledge Explorer</CardTitle>
        <CardDescription>What Raman knows about your syllabus, sourced from the shared knowledge graph.</CardDescription>
      </CardHeader>
      <CardContent>
        {nodes.length === 0 ? (
          <div className="text-sm text-muted-foreground">No knowledge nodes yet. Take a quiz or upload a PDF to seed the graph.</div>
        ) : (
          <ScrollArea className="h-[480px] pr-3">
            <div className="grid gap-2 md:grid-cols-2">
              {nodes.slice(0, 60).map((n) => (
                <div key={n.concept_id} className="rounded-md border p-3">
                  <div className="flex items-center justify-between">
                    <div className="font-medium text-sm">{n.title}</div>
                    <Badge variant={n.band === "mastered" ? "secondary" : n.band === "weak" ? "destructive" : "outline"}>
                      {n.band}
                    </Badge>
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    Mastery {Math.round(n.mastery * 100)}% · Retention {Math.round(n.retention_score * 100)}%
                    {n.subject ? ` · ${n.subject}` : ""}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
});

const TimelinePanel = memo(function TimelinePanel() {
  const { data: jobs = [] } = useAgentTasks();
  const items = useMemo(() => (
    [...jobs]
      .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime())
      .slice(0, 40)
  ), [jobs]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity Timeline</CardTitle>
        <CardDescription>Recent AI workflows, notes, and updates.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="text-sm text-muted-foreground">No activity yet.</div>
        ) : (
          <ol className="space-y-2">
            {items.map((j) => (
              <li key={j.id} className="text-sm border-l-2 pl-3">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{j.title}</span>
                  <Badge variant="outline">{j.status.replace("_", " ")}</Badge>
                </div>
                <div className="text-xs text-muted-foreground">
                  {new Date(j.updated_at).toLocaleString()}
                  {j.current_step ? ` · ${j.current_step}` : ""}
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
});

const SearchPanel = memo(function SearchPanel({ query }: { query: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Universal Search</CardTitle>
        <CardDescription>Searches conversations, notes, flashcards, knowledge, mocks, and memory.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {query ? <>Searching for <span className="text-foreground font-medium">"{query}"</span> — start typing in the header search bar.</> : "Use the search bar at the top to find anything Raman knows."}
        </p>
        <div className="text-xs text-muted-foreground">Powered by the shared Hybrid Retrieval engine.</div>
      </CardContent>
    </Card>
  );
});
