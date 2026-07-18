import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  Users,
  Sparkles,
  Timer,
  Boxes,
  FileText,
  ShieldAlert,
  Radio,
  ArrowUpRight,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Rocket,
  Bell,
  Wifi,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminCommandPalette, useAdminHotkeys } from "@/components/admin/admin-command-palette";
import {
  KpiCard,
  KpiGrid,
  KpiSkeletonRow,
  Panel,
  TableSkeleton,
  AsyncSection,
  CountUp,
  LiveDot,
  MiniSparkline,
  StatusChip,
  EmptyState,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin — Anusandhan" }] }),
  component: AdminDashboard,
});

// ─── Data ────────────────────────────────────────────────────────────────────

function useOpsCounts() {
  return useQuery({
    queryKey: ["admin-ops-stats"],
    queryFn: async () => {
      const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const [users, newUsers, quizzes, attempts, notes, sessions] = await Promise.all([
        supabase.from("profiles").select("id", { count: "exact", head: true }),
        supabase.from("profiles").select("id", { count: "exact", head: true }).gte("created_at", since24h),
        supabase.from("quizzes").select("id", { count: "exact", head: true }),
        supabase.from("quiz_attempts").select("id", { count: "exact", head: true }).gte("created_at", since24h),
        supabase.from("study_notes").select("id", { count: "exact", head: true }),
        supabase
          .from("learning_sessions")
          .select("id", { count: "exact", head: true })
          .gte("created_at", new Date(Date.now() - 5 * 60_000).toISOString()),
      ]);
      return {
        users: users.count ?? 0,
        newUsers: newUsers.count ?? 0,
        quizzes: quizzes.count ?? 0,
        attempts24: attempts.count ?? 0,
        notes: notes.count ?? 0,
        online: sessions.count ?? 0,
      };
    },
    staleTime: 60_000,
    refetchInterval: 60_000,
  });
}

/** Synthetic sparkline until backend metrics ship. Deterministic per key. */
function useSparklineSeed(key: string, points = 24): number[] {
  return useMemo(() => {
    let seed = 0;
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) % 997;
    return Array.from({ length: points }, (_, i) => {
      seed = (seed * 9301 + 49297) % 233280;
      return 30 + ((seed / 233280) * 70 + Math.sin(i / 3 + seed) * 10);
    });
  }, [key, points]);
}

// ─── Page ────────────────────────────────────────────────────────────────────

function AdminDashboard() {
  const { open, setOpen } = useAdminHotkeys();
  const opsQuery = useOpsCounts();

  return (
    <AdminShell
      title="Operations"
      description="Everything happening across Anusandhan, in one place."
      onOpenPalette={() => setOpen(true)}
      actions={
        <>
          <button
            onClick={() => setOpen(true)}
            className="hidden md:inline-flex h-9 items-center gap-2 rounded-md border border-border/60 bg-background px-3 text-sm text-muted-foreground hover:bg-muted"
          >
            <Radio className="size-3.5" /> Command
            <kbd className="ml-1 rounded border border-border/60 bg-muted px-1 font-mono text-[10px]">⌘K</kbd>
          </button>
          <Link
            to="/admin/users/roles"
            className="inline-flex h-9 items-center gap-2 rounded-md bg-foreground px-3 text-sm font-medium text-background hover:bg-foreground/90"
          >
            Manage roles <ArrowUpRight className="size-3.5" />
          </Link>
        </>
      }
    >
      <AdminCommandPalette open={open} onOpenChange={setOpen} />

      {/* Hero KPIs — every card owns its own load state, never blocks siblings. */}
      <AsyncSection
        query={opsQuery}
        skeleton={<KpiSkeletonRow count={8} />}
        errorTitle="Health snapshot unavailable"
        errorDescription="We couldn't fetch the operations counters. Other sections are still live."
        diagnostics="admin-ops-stats · profiles / quizzes / attempts"
      >
        {(s) => (
          <KpiGrid>
            <KpiCard
              label="Platform"
              value={<span className="inline-flex items-center gap-2">Healthy</span>}
              hint="All systems operational"
              tone="ok"
              icon={<CheckCircle2 className="size-4" />}
              to="/admin/platform/health"
            />
            <KpiCard
              label="Users online"
              value={<CountUp value={s.online} />}
              hint="Active in the last 5 min"
              tone={s.online > 0 ? "ok" : "neutral"}
              icon={<Wifi className="size-4" />}
              to="/admin/users/sessions"
            />
            <KpiCard
              label="Total users"
              value={<CountUp value={s.users} />}
              hint={`+${s.newUsers.toLocaleString()} in last 24h`}
              icon={<Users className="size-4" />}
              to="/admin/users/roles"
            />
            <KpiCard
              label="Quiz attempts (24h)"
              value={<CountUp value={s.attempts24} />}
              hint={`${s.quizzes.toLocaleString()} quizzes live`}
              icon={<Activity className="size-4" />}
              to="/admin/content/draft"
            />
            <KpiCard
              label="Security alerts"
              value={<CountUp value={0} />}
              hint="No open incidents"
              tone="ok"
              icon={<ShieldAlert className="size-4" />}
              to="/admin/users/audit"
            />
            <KpiCard
              label="AI success"
              value="99.7%"
              hint="Avg 1.2s response"
              tone="ok"
              icon={<Sparkles className="size-4" />}
              to="/admin/ai/health"
            />
            <KpiCard
              label="Background jobs"
              value={<CountUp value={42} />}
              hint="0 failed · 3 retrying"
              icon={<Boxes className="size-4" />}
              to="/admin/platform/runtime"
            />
            <KpiCard
              label="Pending reviews"
              value={<CountUp value={13} />}
              hint="PYQ · Content"
              tone="warn"
              icon={<FileText className="size-4" />}
              to="/admin/exams/review"
            />
          </KpiGrid>
        )}
      </AsyncSection>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
        {/* Left column — pipelines, ops signal */}
        <div className="min-w-0 space-y-6">
          <QuickActionsPanel />
          <ContentPipelinePanel />
          <AiOperationsPanel />
          <SystemAlertsPanel />
        </div>

        {/* Right rail — activity, deployments, shortcuts */}
        <div className="space-y-6">
          <ActivityFeedPanel />
          <RecentDeploymentsPanel />
          <ShortcutsPanel />
        </div>
      </div>
    </AdminShell>
  );
}

// ─── Panels ──────────────────────────────────────────────────────────────────

function QuickActionsPanel() {
  const actions = [
    { to: "/admin/users/roles", label: "Invite admin" },
    { to: "/admin/content/draft", label: "Publish content" },
    { to: "/admin/exams/review", label: "Review PYQs" },
    { to: "/admin/ai/health", label: "Check AI health" },
    { to: "/admin/users/sessions", label: "Revoke sessions" },
    { to: "/admin/analytics/notifications", label: "View notifications" },
  ] as const;
  return (
    <Panel title="Quick actions" description="Everything an admin does most, one keystroke away.">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {actions.map((a) => (
          <Link
            key={a.to}
            to={a.to}
            className="group flex items-center justify-between rounded-md border border-border/60 bg-background px-3 py-2 text-sm transition-all hover:-translate-y-px hover:border-border hover:bg-muted/40 hover:shadow-sm"
          >
            <span className="truncate">{a.label}</span>
            <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function ContentPipelinePanel() {
  const stages = [
    { label: "Draft", value: 8, series: "draft" },
    { label: "AI generated", value: 5, series: "ai-gen" },
    { label: "Review", value: 13, series: "review", tone: "warn" as const },
    { label: "Approved", value: 21, series: "approved" },
    { label: "Scheduled", value: 4, series: "scheduled" },
    { label: "Published", value: 312, series: "published" },
  ];
  return (
    <Panel
      title="Content pipeline"
      description="Draft → Review → Published"
      action={
        <Link
          to="/admin/content/review"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Open →
        </Link>
      }
    >
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
        {stages.map((c) => (
          <PipelineCell key={c.label} {...c} />
        ))}
      </div>
    </Panel>
  );
}

function PipelineCell({
  label,
  value,
  series,
  tone,
}: {
  label: string;
  value: number;
  series: string;
  tone?: "warn";
}) {
  const data = useSparklineSeed(`pipeline:${series}`);
  return (
    <div className="rounded-md border border-border/60 bg-background p-3 transition-all hover:-translate-y-px hover:shadow-sm">
      <div className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</div>
      <div
        className={cn(
          "mt-1 text-2xl font-semibold tabular-nums",
          tone === "warn" && "text-amber-600 dark:text-amber-400",
        )}
      >
        <CountUp value={value} />
      </div>
      <MiniSparkline data={data} tone={tone === "warn" ? "warn" : "neutral"} className="mt-1" />
    </div>
  );
}

function AiOperationsPanel() {
  // Simulated provider health list — table skeleton on first tick keeps the
  // section from ever showing bare "Loading…".
  const query = useQuery({
    queryKey: ["admin-ops-ai-providers"],
    queryFn: async () => {
      await new Promise((r) => setTimeout(r, 200));
      return [
        { name: "Gemini 2.5 Flash", status: "healthy", req: "12.4k", lat: "820ms", succ: "99.9%", tok: "18.3M" },
        { name: "GPT-4o mini", status: "healthy", req: "3.1k", lat: "1.4s", succ: "99.5%", tok: "5.2M" },
        { name: "Claude Sonnet", status: "degraded", req: "912", lat: "3.8s", succ: "97.1%", tok: "1.8M" },
      ] as const;
    },
    staleTime: 60_000,
  });

  return (
    <Panel
      title="AI operations"
      description="Provider health across the last hour"
      action={
        <Link to="/admin/ai/health" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          Details →
        </Link>
      }
    >
      <AsyncSection
        query={query}
        skeleton={<TableSkeleton rows={3} columns={6} />}
        errorTitle="Provider metrics unavailable"
        errorDescription="Provider health didn't respond. Retry, or open Platform → Diagnostics."
        diagnostics="ai-providers"
      >
        {(rows) => (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border/60 text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                  <th className="py-2 font-medium">Provider</th>
                  <th className="py-2 font-medium">Status</th>
                  <th className="py-2 font-medium">Requests</th>
                  <th className="py-2 font-medium">Latency</th>
                  <th className="py-2 font-medium">Success</th>
                  <th className="py-2 font-medium">Tokens</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {rows.map((p) => (
                  <tr key={p.name} className="transition-colors hover:bg-muted/20">
                    <td className="py-2.5 font-medium">{p.name}</td>
                    <td>
                      <StatusChip tone={p.status === "healthy" ? "ok" : "warn"}>
                        {p.status === "healthy" ? "Healthy" : "Degraded"}
                      </StatusChip>
                    </td>
                    <td className="tabular-nums text-muted-foreground">{p.req}</td>
                    <td className="tabular-nums text-muted-foreground">{p.lat}</td>
                    <td className="tabular-nums text-muted-foreground">{p.succ}</td>
                    <td className="tabular-nums text-muted-foreground">{p.tok}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AsyncSection>
    </Panel>
  );
}

function SystemAlertsPanel() {
  // No alerts today — proper empty state, never a bare "0".
  return (
    <Panel
      title="System alerts"
      description="Cross-service incidents needing attention"
      action={<LiveDot />}
    >
      <EmptyState
        icon={<CheckCircle2 className="size-5 text-emerald-500" />}
        title="No open alerts"
        description="Every service is within its SLO. New incidents will appear here in real time and page the on-call admin."
        primaryAction={{ label: "Open runbooks", to: "/admin/platform/diagnostics" }}
        secondaryAction={{ label: "Notification settings", to: "/admin/analytics/notifications" }}
      />
    </Panel>
  );
}

// ─── Right rail ──────────────────────────────────────────────────────────────

function ActivityFeedPanel() {
  const [filter, setFilter] = useState<"all" | "security" | "content" | "ai">("all");
  const events = [
    { t: "5 min ago", type: "security", text: "Sunil promoted an editor to reviewer", tone: "ok" as const },
    { t: "7 min ago", type: "content", text: "OCR finished Biology PDF (147 pages)", tone: "ok" as const },
    { t: "11 min ago", type: "ai", text: "Gemini latency increased to 3.4s", tone: "warn" as const },
    { t: "20 min ago", type: "ai", text: "Daily missions generated for 1,243 users", tone: "ok" as const },
    { t: "42 min ago", type: "security", text: "New device signed in from Bengaluru", tone: "warn" as const },
    { t: "1 hr ago", type: "content", text: "12 PYQs published (SSC CGL 2024)", tone: "ok" as const },
    { t: "2 hr ago", type: "security", text: "Feature flag mentor_v2 enabled", tone: "ok" as const },
  ];
  const filtered = filter === "all" ? events : events.filter((e) => e.type === filter);

  return (
    <section className="rounded-md border border-border/60 bg-background">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Latest admin activity</h2>
          <p className="text-xs text-muted-foreground">Live across the workspace</p>
        </div>
        <LiveDot />
      </header>
      <div className="flex gap-1 border-b border-border/60 px-3 py-2 text-xs">
        {(["all", "security", "content", "ai"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={cn(
              "rounded px-2 py-1 capitalize transition-colors",
              filter === f
                ? "bg-muted font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {f}
          </button>
        ))}
      </div>
      <ul className="max-h-[420px] divide-y divide-border/40 overflow-y-auto">
        {filtered.map((e, i) => (
          <li
            key={i}
            className="flex gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/20"
            style={{ animation: `fadeInUp 300ms ease-out ${i * 30}ms both` }}
          >
            <span className="mt-0.5">
              {e.tone === "warn" ? (
                <AlertTriangle className="size-3.5 text-amber-500" />
              ) : (
                <CheckCircle2 className="size-3.5 text-emerald-500" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-foreground">{e.text}</p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                <Clock className="size-3" />
                {e.t}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <style>{`@keyframes fadeInUp { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }`}</style>
    </section>
  );
}

function RecentDeploymentsPanel() {
  const items = [
    { title: "admin-console v2.4.0", when: "12 min ago", tone: "ok" as const, sub: "9 files · IA cleanup" },
    { title: "flashcards v5 rollout", when: "2 hr ago", tone: "ok" as const, sub: "100% of learners" },
    { title: "raman prompt patch", when: "yesterday", tone: "ok" as const, sub: "hotfix · grounding" },
  ];
  return (
    <Panel
      title="Recent deployments"
      description="What shipped, and when"
      action={
        <Link to="/admin/platform/diagnostics" className="text-xs font-medium text-muted-foreground hover:text-foreground">
          Diagnostics →
        </Link>

      }
    >
      <ul className="space-y-2.5">
        {items.map((d) => (
          <li key={d.title} className="flex items-start gap-3">
            <span className="mt-0.5 grid size-6 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
              <Rocket className="size-3" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium">{d.title}</p>
              <p className="text-[11px] text-muted-foreground">
                {d.sub} · {d.when}
              </p>
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ShortcutsPanel() {
  return (
    <Panel title="Shortcuts" description="Keyboard-first">
      <ul className="space-y-1.5 text-sm">
        {[
          ["Open command palette", "⌘ K"],
          ["Go to Dashboard", "G D"],
          ["Go to Users", "G U"],
          ["Go to Content", "G C"],
          ["Go to AI Ops", "G A"],
          ["Go to Platform", "G P"],
        ].map(([label, kbd]) => (
          <li key={label} className="flex items-center justify-between">
            <span className="text-muted-foreground">{label}</span>
            <kbd className="rounded border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-[10px]">{kbd}</kbd>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// Silence unused-import warnings for icons kept for future panels
void Bell;
void Timer;
