import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, Activity, DollarSign, Route as RouteIcon, RefreshCw } from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated/admin.ai-health")({
  head: () => ({
    meta: [
      { title: "AI Ops — Anusandhan Admin" },
      { name: "description", content: "Provider health, cost intelligence, and routing chains for the Anusandhan AI stack." },
      { name: "robots", content: "noindex" },
    ],
  }),
  beforeLoad: async ({ context }) => {
    // Reuse the pattern from /admin: check user_roles.
    const userId = (context as { user?: { id?: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  component: AiHealthPage,
});

type ProviderHealth = {
  provider: string;
  circuit: "closed" | "open" | "half_open";
  openUntil: number | null;
  successRate: number | null;
  avgLatencyMs: number | null;
  lastLatencyMs: number | null;
  successes: number;
  failures: number;
  timeouts: number;
  rateLimited: number;
  fivexx: number;
  lastSuccessAt: number | null;
  lastFailureAt: number | null;
  lastError: { code: string; message: string } | null;
};

type CostBucket = { key: string; requests: number; inputTokens: number; outputTokens: number; usd: number };
type HealthResponse = {
  providers: ProviderHealth[];
  cost: {
    byProvider: CostBucket[];
    byKind: CostBucket[];
    topUsers: CostBucket[];
    totals: { requests: number; usd: number; inputTokens: number; outputTokens: number };
  };
  chains: Record<string, Array<{ key: string; model?: string }>>;
  env: { forcedProvider: string | null; defaultModel: string | null };
  at: string;
};

async function fetchHealth(): Promise<HealthResponse> {
  const { data: { session } } = await supabase.auth.getSession();
  const res = await fetch("/api/ai/health", {
    headers: session?.access_token ? { authorization: `Bearer ${session.access_token}` } : {},
  });
  if (!res.ok) throw new Error(`Health endpoint returned ${res.status}`);
  return res.json();
}

function AiHealthPage() {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["ai-health"],
    queryFn: fetchHealth,
    refetchInterval: 15_000,
  });

  return (
    <AppShell>
      <header className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="font-heading text-3xl font-bold">AI Operations</h1>
          <p className="text-muted-foreground text-sm">
            Real-time provider health, failover chains, and cost intelligence.
            Auto-refreshes every 15 s.
          </p>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex items-center gap-2 rounded-md border border-border bg-card px-3 py-2 text-sm hover:bg-muted"
        >
          <RefreshCw className={`size-4 ${isFetching ? "animate-spin" : ""}`} />
          Refresh
        </button>
      </header>

      {isLoading && <div className="text-sm text-muted-foreground">Loading…</div>}
      {error && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive">
          Failed to load health: {(error as Error).message}
        </div>
      )}

      {data && (
        <div className="space-y-8">
          <Totals data={data} />
          <Providers rows={data.providers} />
          <CostTables cost={data.cost} />
          <Chains chains={data.chains} env={data.env} />
          <p className="text-[11px] text-muted-foreground">
            Snapshot: {new Date(data.at).toLocaleString()} · In-memory, per-worker · Costs are approximate estimates for internal tracking only.
          </p>
        </div>
      )}
    </AppShell>
  );
}

function Totals({ data }: { data: HealthResponse }) {
  const totalReq = data.cost.totals.requests;
  const anyOpen = data.providers.some((p) => p.circuit !== "closed");
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <Stat icon={<Activity className="size-4" />} label="Requests" value={String(totalReq)} />
      <Stat icon={<DollarSign className="size-4" />} label="Estimated spend" value={`$${data.cost.totals.usd.toFixed(4)}`} />
      <Stat icon={<RouteIcon className="size-4" />} label="Providers tracked" value={String(data.providers.length)} />
      <Stat
        icon={<AlertTriangle className={`size-4 ${anyOpen ? "text-destructive" : ""}`} />}
        label="Circuit state"
        value={anyOpen ? "Degraded" : "Healthy"}
        tone={anyOpen ? "warn" : "ok"}
      />
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: "ok" | "warn" }) {
  return (
    <div className={`rounded-lg border p-3 ${tone === "warn" ? "border-destructive/40 bg-destructive/5" : "border-border bg-card"}`}>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">{icon}{label}</div>
      <div className="mt-1 text-lg font-semibold">{value}</div>
    </div>
  );
}

function Providers({ rows }: { rows: ProviderHealth[] }) {
  if (rows.length === 0) {
    return (
      <section>
        <h2 className="mb-2 font-heading text-lg font-semibold">Providers</h2>
        <div className="rounded-lg border border-border bg-card p-4 text-sm text-muted-foreground">
          No AI requests observed yet on this worker.
        </div>
      </section>
    );
  }
  return (
    <section>
      <h2 className="mb-2 font-heading text-lg font-semibold">Providers</h2>
      <div className="overflow-x-auto rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <Th>Provider</Th><Th>Circuit</Th><Th>Success rate</Th><Th>Avg / last latency</Th>
              <Th>Ok</Th><Th>Fail</Th><Th>Timeout</Th><Th>429</Th><Th>5xx</Th><Th>Last error</Th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.provider} className="border-t border-border">
                <Td className="font-mono">{r.provider}</Td>
                <Td>
                  <span className={
                    r.circuit === "closed" ? "text-emerald-600" :
                    r.circuit === "half_open" ? "text-amber-600" : "text-destructive font-semibold"
                  }>{r.circuit}</span>
                </Td>
                <Td>{r.successRate === null ? "—" : `${(r.successRate * 100).toFixed(1)}%`}</Td>
                <Td>{r.avgLatencyMs ?? "—"} / {r.lastLatencyMs ?? "—"} ms</Td>
                <Td>{r.successes}</Td><Td>{r.failures}</Td><Td>{r.timeouts}</Td><Td>{r.rateLimited}</Td><Td>{r.fivexx}</Td>
                <Td className="max-w-[240px] truncate" title={r.lastError?.message}>
                  {r.lastError ? `${r.lastError.code}: ${r.lastError.message}` : "—"}
                </Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function CostTables({ cost }: { cost: HealthResponse["cost"] }) {
  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <CostTable title="By provider · model" rows={cost.byProvider} />
      <CostTable title="By feature (kind)" rows={cost.byKind} />
      <CostTable title="Top users (by spend)" rows={cost.topUsers} />
    </section>
  );
}

function CostTable({ title, rows }: { title: string; rows: CostBucket[] }) {
  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold">{title}</h3>
      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/40 text-xs text-muted-foreground">
            <tr><Th>Key</Th><Th>Requests</Th><Th>In / Out tokens</Th><Th>USD</Th></tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><Td className="text-muted-foreground" >—</Td><Td>0</Td><Td>0 / 0</Td><Td>$0</Td></tr>
            ) : rows.map((r) => (
              <tr key={r.key} className="border-t border-border">
                <Td className="font-mono max-w-[220px] truncate" title={r.key}>{r.key}</Td>
                <Td>{r.requests}</Td>
                <Td>{r.inputTokens} / {r.outputTokens}</Td>
                <Td>${r.usd.toFixed(6)}</Td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Chains({ chains, env }: { chains: HealthResponse["chains"]; env: HealthResponse["env"] }) {
  return (
    <section>
      <h2 className="mb-2 font-heading text-lg font-semibold">Routing chains</h2>
      <div className="grid gap-2 rounded-lg border border-border bg-card p-4 text-sm">
        {Object.entries(chains).map(([kind, specs]) => (
          <div key={kind} className="grid grid-cols-[120px_1fr] items-start gap-3">
            <span className="text-muted-foreground">{kind}</span>
            <span className="font-mono text-xs">
              {specs.map((s) => `${s.key}${s.model ? `:${s.model}` : ""}`).join("  →  ")}
            </span>
          </div>
        ))}
        <div className="mt-2 border-t border-border pt-2 text-xs text-muted-foreground">
          AI_PROVIDER = <code>{env.forcedProvider ?? "unset"}</code> · AI_DEFAULT_MODEL = <code>{env.defaultModel ?? "unset"}</code>
        </div>
      </div>
    </section>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return <th className="px-3 py-2 font-medium">{children}</th>;
}
function Td({ children, className, title }: { children: React.ReactNode; className?: string; title?: string }) {
  return <td className={`px-3 py-2 ${className ?? ""}`} title={title}>{children}</td>;
}
