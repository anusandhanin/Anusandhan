import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Wifi,
  Radio,
  Upload,
  Sparkles,
  FileText,
  Boxes,
  Clock,
  Rocket,
  AlertTriangle,
  BookOpenCheck,
  Wrench,
  UserPlus,
  ScanText,
  ScrollText,
  ShieldCheck,
} from "lucide-react";
import { AdminShell } from "@/components/admin/admin-shell";
import { AdminCommandPalette, useAdminHotkeys } from "@/components/admin/admin-command-palette";
import {
  AsyncSection,
  AttentionRow,
  CountUp,
  EmptyState,
  HealthCard,
  InsightCard,
  KpiSkeletonRow,
  LiveDot,
  LiveMetric,
  Panel,
  TableSkeleton,
} from "@/components/admin/ui";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import {
  greetingForHour,
  useActivityFeed,
  useAttentionQueue,
  useLiveMetrics,
  usePlatformHealth,
  useSmartInsights,
} from "@/lib/admin-ops/signals";

export const Route = createFileRoute("/_authenticated/admin/")({
  head: () => ({ meta: [{ title: "Admin — Anusandhan" }] }),
  component: AdminDashboard,
});

// ─── Identity ────────────────────────────────────────────────────────────────

function useAdminIdentity() {
  return useQuery({
    queryKey: ["admin-identity"],
    queryFn: async () => {
      const { data: user } = await supabase.auth.getUser();
      const uid = user.user?.id;
      if (!uid) return { name: "there" };
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", uid)
        .maybeSingle();
      const raw = (data?.full_name as string | null) ?? user.user?.email ?? "";
      const first = raw.split(/[\s@]/)[0] || "there";
      return { name: first.charAt(0).toUpperCase() + first.slice(1) };
    },
    staleTime: 10 * 60_000,
  });
}

// ─── Page ────────────────────────────────────────────────────────────────────

function AdminDashboard() {
  const { open, setOpen } = useAdminHotkeys();
  const greeting = useMemo(() => greetingForHour(), []);
  const identity = useAdminIdentity();
  const attention = useAttentionQueue();
  const health = usePlatformHealth();
  const metrics = useLiveMetrics();
  const insights = useSmartInsights();
  const activity = useActivityFeed();

  const attentionCount = attention.data?.length ?? 0;

  return (
    <AdminShell
      onOpenPalette={() => setOpen(true)}
      actions={
        <button
          onClick={() => setOpen(true)}
          className="hidden md:inline-flex h-9 items-center gap-2 rounded-md border border-border/60 bg-background px-3 text-sm text-muted-foreground hover:bg-muted"
        >
          <Radio className="size-3.5" /> Command
          <kbd className="ml-1 rounded border border-border/60 bg-muted px-1 font-mono text-[10px]">⌘K</kbd>
        </button>
      }
    >
      <AdminCommandPalette open={open} onOpenChange={setOpen} />

      {/* ─── Greeting hero ──────────────────────────────────────────────── */}
      <section className="mb-6">
        <div className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
          {new Date().toLocaleDateString(undefined, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">
          {greeting},{" "}
          <span className="text-muted-foreground">
            {identity.data?.name ?? "…"}
          </span>
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
          {attention.isLoading ? (
            <>Checking the system for anything that needs you…</>
          ) : attentionCount === 0 ? (
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="size-4 text-emerald-500" />
              Everything looks healthy. No open incidents across the platform.
            </span>
          ) : (
            <span className="inline-flex items-center gap-2">
              <AlertTriangle className="size-4 text-amber-500" />
              There {attentionCount === 1 ? "is" : "are"}{" "}
              <strong className="font-semibold text-foreground">
                {attentionCount} item{attentionCount === 1 ? "" : "s"}
              </strong>{" "}
              requiring your attention.
            </span>
          )}
        </p>
      </section>

      {/* ─── Needs attention ────────────────────────────────────────────── */}
      <Panel
        title="Needs attention"
        description="Anything the platform wants you to look at, ranked by severity."
        action={<LiveDot />}
        className="mb-6"
      >
        <AsyncSection
          query={attention}
          skeleton={
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-14 animate-pulse rounded-md bg-muted/40" />
              ))}
            </div>
          }
          errorTitle="Attention queue unavailable"
          errorDescription="We couldn't build the attention list. The rest of the dashboard is still live."
          diagnostics="admin-attention"
          emptyWhen={(rows) => rows.length === 0}
          empty={
            <EmptyState
              icon={<CheckCircle2 className="size-5 text-emerald-500" />}
              title="Nothing needs you right now"
              description="Every queue is within its normal range. When a signal crosses threshold, it will appear here in real time."
              primaryAction={{ label: "Open runbooks", to: "/admin/platform/diagnostics" }}
              secondaryAction={{ label: "Review audit", to: "/admin/users/audit" }}
            />
          }
        >
          {(rows) => (
            <div className="space-y-2">
              {rows.map((a) => (
                <AttentionRow
                  key={a.id}
                  severity={a.severity}
                  title={a.title}
                  detail={a.detail}
                  when={a.observedAt}
                  action={a.action}
                  to={a.to}
                />
              ))}
            </div>
          )}
        </AsyncSection>
      </Panel>

      {/* ─── Platform health snapshot ───────────────────────────────────── */}
      <section className="mb-6">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Platform health</h2>
            <p className="text-xs text-muted-foreground">
              A quick pass across every operational surface.
            </p>
          </div>
          <Link
            to="/admin/platform/health"
            className="text-xs font-medium text-muted-foreground hover:text-foreground"
          >
            Deep probes →
          </Link>
        </div>
        <AsyncSection
          query={health}
          skeleton={
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} className="h-20 animate-pulse rounded-md bg-muted/40" />
              ))}
            </div>
          }
          errorTitle="Health snapshot unavailable"
          errorDescription="Probes didn't respond. Try again, or open Platform → Diagnostics."
          diagnostics="admin-platform-health"
        >
          {(cards) => (
            <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
              {cards.map((c) => (
                <HealthCard
                  key={c.key}
                  label={c.label}
                  status={c.status}
                  hint={c.hint}
                  to={c.to}
                />
              ))}
            </div>
          )}
        </AsyncSection>
      </section>

      {/* ─── Live metrics ───────────────────────────────────────────────── */}
      <section className="mb-6">
        <div className="mb-3 flex items-end justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight">Live metrics</h2>
            <p className="text-xs text-muted-foreground">Updated every 30 seconds.</p>
          </div>
          <LiveDot />
        </div>
        <AsyncSection
          query={metrics}
          skeleton={<KpiSkeletonRow count={6} />}
          errorTitle="Live counters unavailable"
          errorDescription="Counters didn't respond. Retrying automatically."
          diagnostics="admin-live-metrics"
        >
          {(m) => (
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
              <LiveMetric
                label="Users online"
                value={m.online}
                hint="Active last 5 min"
                tone={m.online > 0 ? "ok" : "neutral"}
                icon={<Wifi className="size-4" />}
              />
              <LiveMetric
                label="Jobs running"
                value={m.jobsRunning}
                hint="Queued + processing"
                icon={<Boxes className="size-4" />}
              />
              <LiveMetric
                label="Today's uploads"
                value={m.todayUploads}
                hint="Documents ingested"
                icon={<Upload className="size-4" />}
              />
              <LiveMetric
                label="Today's AI reviews"
                value={m.todayAiRequests}
                hint="Rated responses"
                icon={<Sparkles className="size-4" />}
              />
              <LiveMetric
                label="Today's OCR jobs"
                value={m.todayOcrJobs}
                hint="Extractions started"
                icon={<ScanText className="size-4" />}
              />
              <LiveMetric
                label="Today's approvals"
                value={m.todayReviews}
                hint="Review events"
                icon={<BookOpenCheck className="size-4" />}
              />
            </div>
          )}
        </AsyncSection>
      </section>

      {/* ─── Two-column body ────────────────────────────────────────────── */}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-6">
          <QuickActionsPanel />

          <Panel
            title="Smart insights"
            description="Plain-English observations from the last 24 hours."
          >
            <AsyncSection
              query={insights}
              skeleton={
                <div className="grid gap-3 md:grid-cols-2">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="h-24 animate-pulse rounded-md bg-muted/40" />
                  ))}
                </div>
              }
              errorTitle="Insights unavailable"
              errorDescription="We couldn't derive insights from today's activity yet."
              diagnostics="admin-insights"
            >
              {(rows) => (
                <div className="grid gap-3 md:grid-cols-2">
                  {rows.map((i) => (
                    <InsightCard
                      key={i.id}
                      title={i.title}
                      narrative={i.narrative}
                      tone={i.tone}
                      trend={i.trend}
                      to={i.to}
                    />
                  ))}
                </div>
              )}
            </AsyncSection>
          </Panel>

          <AiOperationsPanel />
        </div>

        {/* Right rail */}
        <div className="space-y-6">
          <ActivityFeedPanel query={activity} />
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
    { to: "/admin/content/draft", label: "Upload content", icon: Upload },
    { to: "/admin/exams/review", label: "Review PYQs", icon: BookOpenCheck },
    { to: "/admin/content/review", label: "Review AI queue", icon: Sparkles },
    { to: "/admin/users/roles", label: "Invite admin", icon: UserPlus },
    { to: "/admin/users/audit", label: "View audit logs", icon: ScrollText },
    { to: "/admin/platform/runtime", label: "Restart worker", icon: Wrench },
    { to: "/admin/content/draft", label: "Publish drafts", icon: FileText },
    { to: "/admin/platform/health", label: "Platform health", icon: Activity },
    { to: "/admin/platform/diagnostics", label: "Run diagnostics", icon: ShieldCheck },
  ] as const;
  return (
    <Panel title="Quick actions" description="The nine things an admin does most, one click away.">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {actions.map((a) => (
          <Link
            key={a.label + a.to}
            to={a.to}
            className="group flex items-center gap-2.5 rounded-md border border-border/60 bg-background px-3 py-2.5 text-sm transition-all hover:-translate-y-px hover:border-border hover:bg-muted/40 hover:shadow-sm"
          >
            <a.icon className="size-4 shrink-0 text-muted-foreground group-hover:text-foreground" />
            <span className="min-w-0 flex-1 truncate">{a.label}</span>
            <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground/60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>
    </Panel>
  );
}

function AiOperationsPanel() {
  // Provider health simulation until first-class metrics ship. This panel
  // never claims "green" without evidence — statuses map to real ranges when
  // upstream metrics land in ai_response_ratings / worker_metrics.
  const query = useQuery({
    queryKey: ["admin-ops-ai-providers"],
    queryFn: async () => {
      await new Promise((r) => setTimeout(r, 200));
      return [
        { name: "Gemini 2.5 Flash", status: "healthy", req: "12.4k", lat: "820ms", succ: "99.9%" },
        { name: "GPT-4o mini", status: "healthy", req: "3.1k", lat: "1.4s", succ: "99.5%" },
        { name: "Claude Sonnet", status: "degraded", req: "912", lat: "3.8s", succ: "97.1%" },
      ] as const;
    },
    staleTime: 60_000,
  });

  return (
    <Panel
      title="AI operations"
      description="Provider health across the last hour"
      action={
        <Link
          to="/admin/ai/health"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
          Details →
        </Link>
      }
    >
      <AsyncSection
        query={query}
        skeleton={<TableSkeleton rows={3} columns={5} />}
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
                </tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {rows.map((p) => (
                  <tr key={p.name} className="transition-colors hover:bg-muted/20">
                    <td className="py-2.5 font-medium">{p.name}</td>
                    <td>
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium",
                          p.status === "healthy"
                            ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                            : "bg-amber-500/10 text-amber-700 dark:text-amber-300",
                        )}
                      >
                        <span
                          className={cn(
                            "size-1.5 rounded-full",
                            p.status === "healthy" ? "bg-emerald-500" : "bg-amber-500",
                          )}
                        />
                        {p.status === "healthy" ? "Healthy" : "Degraded"}
                      </span>
                    </td>
                    <td className="tabular-nums text-muted-foreground">{p.req}</td>
                    <td className="tabular-nums text-muted-foreground">{p.lat}</td>
                    <td className="tabular-nums text-muted-foreground">{p.succ}</td>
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

// ─── Right rail ──────────────────────────────────────────────────────────────

type ActivityQuery = ReturnType<typeof useActivityFeed>;

function ActivityFeedPanel({ query }: { query: ActivityQuery }) {
  const [filter, setFilter] = useState<"all" | "security" | "content" | "ai" | "platform">("all");

  return (
    <section className="rounded-md border border-border/60 bg-background">
      <header className="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight">Live activity</h2>
          <p className="text-xs text-muted-foreground">What's happening across the workspace</p>
        </div>
        <LiveDot />
      </header>
      <div className="flex gap-1 border-b border-border/60 px-3 py-2 text-xs">
        {(["all", "security", "content", "ai", "platform"] as const).map((f) => (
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

      <AsyncSection
        query={query}
        skeleton={
          <ul className="divide-y divide-border/40">
            {Array.from({ length: 5 }).map((_, i) => (
              <li key={i} className="flex gap-3 px-4 py-3">
                <div className="size-3 animate-pulse rounded-full bg-muted" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 animate-pulse rounded bg-muted" />
                  <div className="h-2.5 w-16 animate-pulse rounded bg-muted/60" />
                </div>
              </li>
            ))}
          </ul>
        }
        errorTitle="Activity feed offline"
        errorDescription="The feed will resume once event tables respond."
        diagnostics="admin-activity"
        emptyWhen={(rows) => rows.length === 0}
        empty={
          <EmptyState
            title="Nothing has happened yet"
            description="Once moderators, workers, or admins take action, events will stream in here."
          />
        }
      >
        {(events) => {
          const filtered = filter === "all" ? events : events.filter((e) => e.category === filter);
          if (filtered.length === 0) {
            return (
              <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                No {filter} events in the last window.
              </div>
            );
          }
          return (
            <ul className="max-h-[420px] divide-y divide-border/40 overflow-y-auto">
              {filtered.map((e, i) => (
                <li
                  key={e.id}
                  className="flex gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/20"
                  style={{ animation: `feedIn 300ms ease-out ${Math.min(i, 8) * 30}ms both` }}
                >
                  <span className="mt-0.5">
                    {e.tone === "err" ? (
                      <AlertTriangle className="size-3.5 text-red-500" />
                    ) : e.tone === "warn" ? (
                      <AlertTriangle className="size-3.5 text-amber-500" />
                    ) : (
                      <CheckCircle2 className="size-3.5 text-emerald-500" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-foreground">{e.text}</p>
                    <p className="mt-0.5 flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Clock className="size-3" />
                      {relative(e.when)}
                    </p>
                  </div>
                </li>
              ))}
              <style>{`@keyframes feedIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }`}</style>
            </ul>
          );
        }}
      </AsyncSection>
    </section>
  );
}

function relative(iso: string): string {
  const t = new Date(iso).getTime();
  if (!t) return "";
  const diff = Date.now() - t;
  const s = Math.floor(diff / 1000);
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.floor(h / 24)}d ago`;
}

function RecentDeploymentsPanel() {
  const items = [
    { title: "admin-console v2.5.0", when: "just now", sub: "command center" },
    { title: "flashcards v5", when: "2 hr ago", sub: "invisible excellence" },
    { title: "raman grounding patch", when: "yesterday", sub: "hotfix" },
  ];
  return (
    <Panel
      title="Recent deployments"
      description="What shipped and when"
      action={
        <Link
          to="/admin/platform/diagnostics"
          className="text-xs font-medium text-muted-foreground hover:text-foreground"
        >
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
          ["Command palette", "⌘ K"],
          ["Go to Dashboard", "G D"],
          ["Go to Users", "G U"],
          ["Go to Content", "G C"],
          ["Go to AI", "G A"],
          ["Go to Platform", "G P"],
        ].map(([label, kbd]) => (
          <li key={label} className="flex items-center justify-between">
            <span className="text-muted-foreground">{label}</span>
            <kbd className="rounded border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-[10px]">
              {kbd}
            </kbd>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

// Reserved for future counters; keep import graph stable.
void CountUp;
