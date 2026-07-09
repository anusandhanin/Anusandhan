import { createFileRoute, redirect } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  LayoutDashboard, Users, Workflow, Activity, Network, ClipboardCheck,
  ListOrdered, Server, DollarSign, Flag, ShieldCheck, ScrollText,
  BellRing, Rocket, Settings2, HeartPulse, Wrench, Search, Command,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getObservability, METRIC } from "@/lib/observability";

export const Route = createFileRoute("/_authenticated/admin-console")({
  head: () => ({ meta: [{ title: "Admin Console — Anusandhan" }] }),
  beforeLoad: async ({ context }) => {
    const userId = (context as any).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: AdminConsole,
});

type SectionId =
  | "dashboard" | "workforce" | "workflow" | "events" | "kg"
  | "evaluation" | "queues" | "providers" | "cost" | "flags"
  | "users" | "audit" | "alerts" | "deployments" | "config"
  | "health" | "devtools";

const SECTIONS: { id: SectionId; label: string; icon: typeof LayoutDashboard }[] = [
  { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
  { id: "workforce", label: "AI Workforce", icon: Users },
  { id: "workflow", label: "Workflow Viewer", icon: Workflow },
  { id: "events", label: "Event Viewer", icon: Activity },
  { id: "kg", label: "Knowledge Graph", icon: Network },
  { id: "evaluation", label: "Evaluation Reports", icon: ClipboardCheck },
  { id: "queues", label: "Queue Manager", icon: ListOrdered },
  { id: "providers", label: "Provider Management", icon: Server },
  { id: "cost", label: "Cost Analytics", icon: DollarSign },
  { id: "flags", label: "Feature Flags", icon: Flag },
  { id: "users", label: "Users & Permissions", icon: ShieldCheck },
  { id: "audit", label: "Audit Logs", icon: ScrollText },
  { id: "alerts", label: "Alerts", icon: BellRing },
  { id: "deployments", label: "Deployments", icon: Rocket },
  { id: "config", label: "Platform Configuration", icon: Settings2 },
  { id: "health", label: "Health Dashboard", icon: HeartPulse },
  { id: "devtools", label: "Developer Tools", icon: Wrench },
];

function AdminConsole() {
  const [active, setActive] = useState<SectionId>("dashboard");
  const [q, setQ] = useState("");
  const obs = useMemo(() => getObservability(), []);

  return (
    <AppShell>
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr] gap-6">
        <aside className="lg:sticky lg:top-20 h-fit rounded-2xl border border-border bg-card p-3">
          <div className="flex items-center gap-2 px-2 py-1 mb-2">
            <Command className="size-4 text-muted-foreground" />
            <span className="text-xs uppercase tracking-wide text-muted-foreground">Admin Console</span>
          </div>
          <div className="relative mb-2">
            <Search className="size-3.5 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search sections…" className="h-9 pl-8 text-sm" />
          </div>
          <ScrollArea className="h-[70vh]">
            <nav className="flex flex-col gap-0.5">
              {SECTIONS.filter((s) => s.label.toLowerCase().includes(q.toLowerCase())).map((s) => (
                <button
                  key={s.id}
                  onClick={() => setActive(s.id)}
                  className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-left transition ${active === s.id ? "bg-brand text-brand-foreground" : "hover:bg-muted text-foreground/80"}`}
                >
                  <s.icon className="size-4" />
                  <span className="truncate">{s.label}</span>
                </button>
              ))}
            </nav>
          </ScrollArea>
        </aside>

        <main className="min-w-0">
          <header className="mb-6">
            <h1 className="font-heading text-3xl font-bold">
              {SECTIONS.find((s) => s.id === active)?.label}
            </h1>
            <p className="text-muted-foreground">Operational control center for the AI Operating System.</p>
          </header>
          <Section id={active} obs={obs} />
        </main>
      </div>
    </AppShell>
  );
}

type ObsHandle = ReturnType<typeof getObservability>;

function Section({ id, obs }: { id: SectionId; obs: ObsHandle }) {
  switch (id) {
    case "dashboard": return <DashboardSection obs={obs} />;
    case "workforce": return <PlaceholderList title="Agents" description="Master list of AI agents with pause/resume/replay actions." rows={SAMPLE_AGENTS} />;
    case "workflow": return <PlaceholderList title="Workflows" description="Visual DAG viewer with replay, timeline, and per-node inspection." rows={SAMPLE_WORKFLOWS} />;
    case "events": return <EventsSection obs={obs} />;
    case "kg": return <StatGrid title="Knowledge Graph" stats={[["Nodes", "128,420"], ["Edges", "412,910"], ["Concepts", "9,214"], ["Confidence avg", "0.87"]]} />;
    case "evaluation": return <StatGrid title="Evaluation" stats={[["Accuracy", "0.92"], ["Groundedness", "0.88"], ["Hallucination", "0.04"], ["Safety", "0.99"]]} />;
    case "queues": return <PlaceholderList title="Queues" description="Workflow, events, notifications, evaluations, DLQ." rows={SAMPLE_QUEUES} />;
    case "providers": return <PlaceholderList title="Providers" description="Health, latency, quota, routing, canary." rows={SAMPLE_PROVIDERS} />;
    case "cost": return <StatGrid title="Cost" stats={[["Today", "$142.30"], ["MTD", "$3,918.02"], ["Forecast", "$8,110"], ["Cache savings", "$412"]]} />;
    case "flags": return <PlaceholderList title="Feature flags" description="Rollout %, environment, kill-switch, audit." rows={SAMPLE_FLAGS} />;
    case "users": return <PlaceholderList title="Users & Permissions" description="Users, roles, groups, sessions, MFA." rows={SAMPLE_USERS} />;
    case "audit": return <PlaceholderList title="Audit Logs" description="Immutable log of every admin action." rows={SAMPLE_AUDIT} />;
    case "alerts": return <AlertsSection obs={obs} />;
    case "deployments": return <PlaceholderList title="Deployments" description="Versions, canary, rollback, blue/green." rows={SAMPLE_DEPLOYS} />;
    case "config": return <StatGrid title="Platform Configuration" stats={[["AI", "OK"], ["Workflow", "OK"], ["Queues", "OK"], ["Security", "OK"]]} />;
    case "health": return <HealthSection obs={obs} />;
    case "devtools": return <StatGrid title="Developer Tools" stats={[["Traces", "live"], ["Prompt Inspector", "ready"], ["SQL Explorer", "ready"], ["Cache Inspector", "ready"]]} />;
  }
}

function DashboardSection({ obs }: { obs: ObsHandle }) {
  const cards: [string, string, string][] = [
    ["Active Agents", "42", "+3 today"],
    ["Queued Jobs", "1,284", "steady"],
    ["Workflow Success", "98.6%", "24h"],
    ["Today's Cost", "$142.30", "-8%"],
    ["Provider Health", "9 / 10", "1 degraded"],
    ["Token Usage", "12.4M", "24h"],
    ["Events / sec", "2,340", "peak 4,120"],
    ["p95 Latency", "812 ms", "target 1s"],
    ["Failed Jobs", "17", "auto-retried"],
    ["KG Size", "128k nodes", "+412"],
    ["Eval Score", "0.92", "+0.01"],
    ["Students Served", "8,921", "today"],
  ];
  const p95 = obs.metrics.percentile(METRIC.latency.completion, 95);
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4">
      {cards.map(([label, value, sub]) => (
        <Card key={label}><CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground">{label}</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-bold">{value}</div><div className="text-xs text-muted-foreground">{sub}</div></CardContent>
        </Card>
      ))}
      <Card className="col-span-full">
        <CardHeader><CardTitle className="text-sm text-muted-foreground">Live observability</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          p95 completion latency (from in-process observability): <b className="text-foreground">{p95 == null ? "no samples yet" : `${p95.toFixed(0)} ms`}</b>
        </CardContent>
      </Card>
    </div>
  );
}

function EventsSection({ obs }: { obs: ObsHandle }) {
  const events = obs.events.query().slice(-25).reverse();
  return (
    <Card><CardHeader><CardTitle className="text-base">Recent events</CardTitle></CardHeader>
      <CardContent>
        {events.length === 0 && <p className="text-sm text-muted-foreground">No events yet. Events will appear here as the platform emits them.</p>}
        <ul className="space-y-2 text-sm">
          {events.map((e) => (
            <li key={e.id} className="flex items-center justify-between rounded border border-border/60 px-3 py-2">
              <span className="font-mono">{e.type}</span>
              <span className="text-xs text-muted-foreground">{e.timestamp}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function AlertsSection({ obs }: { obs: ObsHandle }) {
  const rules = obs.alerts.list();
  const firings = obs.alerts.firingHistory().slice(-10).reverse();
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card><CardHeader><CardTitle className="text-base">Rules ({rules.length})</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {rules.length === 0 ? "No alert rules registered." : rules.map((r) => <div key={r.id}>{r.name}</div>)}
        </CardContent>
      </Card>
      <Card><CardHeader><CardTitle className="text-base">Recent firings</CardTitle></CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {firings.length === 0 ? "No firings." : firings.map((f) => <div key={f.firedAt}>{f.message}</div>)}
        </CardContent>
      </Card>
    </div>
  );
}

function HealthSection({ obs: _obs }: { obs: ObsHandle }) {
  const services = ["API", "Database", "Redis", "Storage", "Queue", "Workers", "AI Providers", "Knowledge Graph", "Events", "Monitoring"];
  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {services.map((s) => (
        <Card key={s}><CardContent className="p-4 flex items-center justify-between">
          <span className="text-sm">{s}</span>
          <Badge variant="outline" className="text-emerald-500 border-emerald-500/40">Operational</Badge>
        </CardContent></Card>
      ))}
    </div>
  );
}

function StatGrid({ title, stats }: { title: string; stats: [string, string][] }) {
  return (
    <Card><CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map(([k, v]) => (
          <div key={k} className="rounded-lg border border-border/60 p-3">
            <div className="text-xs text-muted-foreground">{k}</div>
            <div className="text-lg font-semibold">{v}</div>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function PlaceholderList({ title, description, rows }: { title: string; description: string; rows: { name: string; meta: string; status?: string }[] }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle><p className="text-sm text-muted-foreground">{description}</p></CardHeader>
      <CardContent>
        <div className="divide-y divide-border/60">
          {rows.map((r) => (
            <div key={r.name} className="py-2 flex items-center justify-between">
              <div>
                <div className="font-medium">{r.name}</div>
                <div className="text-xs text-muted-foreground">{r.meta}</div>
              </div>
              <div className="flex items-center gap-2">
                {r.status && <Badge variant="outline">{r.status}</Badge>}
                <Button size="sm" variant="secondary">Inspect</Button>
              </div>
            </div>
          ))}
        </div>
        <Separator className="my-4" />
        <p className="text-xs text-muted-foreground">Wire this surface to the corresponding platform module (workflow engine, queue, provider registry, feature flags, RBAC, audit, deployments) as those APIs are exposed.</p>
      </CardContent>
    </Card>
  );
}

// --- sample data (replaced by live sources when the underlying APIs are exposed) ---
const SAMPLE_AGENTS = [
  { name: "notes-agent", meta: "gemini-3-flash • 128MB • q=12", status: "healthy" },
  { name: "quiz-agent", meta: "gemini-3-flash • 96MB • q=4", status: "healthy" },
  { name: "tutor-agent", meta: "gemini-3-pro • 512MB • q=1", status: "degraded" },
  { name: "eval-agent", meta: "openai/o4 • 256MB • q=0", status: "healthy" },
];
const SAMPLE_WORKFLOWS = [
  { name: "generate.notes", meta: "v14 • avg 1.2s • 98.9% success" },
  { name: "generate.quiz", meta: "v9 • avg 0.9s • 99.2% success" },
  { name: "mock.test.grade", meta: "v3 • avg 3.4s • 97.1% success" },
];
const SAMPLE_QUEUES = [
  { name: "workflow", meta: "depth 214 • throughput 340/s", status: "ok" },
  { name: "events", meta: "depth 1.4k • throughput 2.3k/s", status: "ok" },
  { name: "evaluation", meta: "depth 12 • throughput 8/s", status: "ok" },
  { name: "dead-letter", meta: "17 items", status: "attention" },
];
const SAMPLE_PROVIDERS = [
  { name: "gemini", meta: "traffic 60% • p95 720ms", status: "healthy" },
  { name: "openai", meta: "traffic 25% • p95 940ms", status: "healthy" },
  { name: "anthropic", meta: "traffic 10% • p95 1.1s", status: "healthy" },
  { name: "groq", meta: "traffic 5% • p95 380ms", status: "canary" },
];
const SAMPLE_FLAGS = [
  { name: "raman.mentor.v2", meta: "rollout 25% • prod", status: "on" },
  { name: "eval.judge.o4", meta: "rollout 100% • prod", status: "on" },
  { name: "workflow.parallel-nodes", meta: "rollout 10% • canary", status: "canary" },
];
const SAMPLE_USERS = [
  { name: "admin@anusandhan.ai", meta: "role: admin • MFA on", status: "active" },
  { name: "ops@anusandhan.ai", meta: "role: operator • MFA on", status: "active" },
];
const SAMPLE_AUDIT = [
  { name: "flag.updated", meta: "raman.mentor.v2 → 25%  •  admin@anusandhan.ai" },
  { name: "provider.routing", meta: "groq canary 5%  •  ops@anusandhan.ai" },
  { name: "prompt.updated", meta: "notes.system v14  •  admin@anusandhan.ai" },
];
const SAMPLE_DEPLOYS = [
  { name: "web  v2026.07.09-a", meta: "prod • healthy", status: "live" },
  { name: "workflow-engine v3.4.1", meta: "canary 10%", status: "canary" },
];
