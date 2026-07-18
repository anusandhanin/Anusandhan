import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getObservability } from "@/lib/observability.functions";

export const Route = createFileRoute("/_authenticated/admin/platform/health")({
  head: () => ({
    meta: [
      { title: "Observability — Admin" },
      { name: "description", content: "AI provider health, request telemetry, cost tracking, and diagnostics." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ObservabilityPage,
});

function ObservabilityPage() {
  const router = useRouter();
  const fetchSnapshot = useServerFn(getObservability);
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ["admin", "observability"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 15_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Observability</h1>
            <p className="text-sm text-muted-foreground">
              AI telemetry, health checks, and cost tracking for this Worker isolate.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => router.invalidate()}>Reload</Button>
            <Button size="sm" onClick={() => refetch()} disabled={isFetching}>
              {isFetching ? "Refreshing…" : "Refresh"}
            </Button>
          </div>
        </header>

        {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
        {isError && (
          <Card>
            <CardContent className="py-6 text-sm text-destructive">
              {error instanceof Error ? error.message : "Failed to load diagnostics"}
            </CardContent>
          </Card>
        )}

        {data && (
          <>
            <section className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader><CardTitle className="text-base">Health</CardTitle></CardHeader>
                <CardContent className="space-y-2 text-sm">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={data.health.status} /> aggregate
                  </div>
                  <ul className="divide-y">
                    {data.health.checks.map((c) => (
                      <li key={c.name} className="flex items-center justify-between py-1.5">
                        <span>{c.name}</span>
                        <span className="flex items-center gap-2">
                          <span className="text-muted-foreground">{c.latencyMs ?? 0}ms</span>
                          <StatusBadge status={c.status} />
                        </span>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Totals</CardTitle></CardHeader>
                <CardContent className="grid grid-cols-2 gap-3 text-sm">
                  <Stat label="Requests" value={data.metrics.totals.requests} />
                  <Stat label="Failures" value={data.metrics.totals.failures} />
                  <Stat label="Cache hits" value={data.metrics.totals.cacheHits} />
                  <Stat label="Cache misses" value={data.metrics.totals.cacheMisses} />
                  <Stat label="Rate limits" value={data.metrics.totals.rateLimits} />
                  <Stat label="Failovers" value={data.metrics.totals.failovers} />
                  <Stat label="Est. cost (USD)" value={data.metrics.totals.estimatedCostUsd.toFixed(4)} />
                  <Stat label="Retained events" value={`${data.metrics.window.retainedEvents}/${data.metrics.window.capacity}`} />
                </CardContent>
              </Card>
            </section>

            <Card>
              <CardHeader><CardTitle className="text-base">Latency (ms)</CardTitle></CardHeader>
              <CardContent className="grid gap-3 text-sm md:grid-cols-4">
                {(["request", "ai", "embedding", "streaming"] as const).map((k) => {
                  const s = data.metrics.latency[k];
                  return (
                    <div key={k} className="rounded-md border p-3">
                      <div className="text-xs uppercase text-muted-foreground">{k}</div>
                      <div className="mt-1 font-medium">avg {s.avg} · p95 {s.p95} · p99 {s.p99}</div>
                      <div className="text-xs text-muted-foreground">n={s.count} · max {s.max}</div>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Providers</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                {data.metrics.providers.length === 0 && (
                  <p className="text-muted-foreground">No AI traffic recorded yet.</p>
                )}
                {data.metrics.providers.map((p) => (
                  <div key={p.provider} className="rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{p.provider}</span>
                      <span className="text-xs text-muted-foreground">
                        {p.requests} req · {p.failures} fail · {p.failovers} failover · ${p.estimatedCostUsd.toFixed(4)}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      latency avg {p.latency.avg}ms · p95 {p.latency.p95}ms · cache {p.cacheHits} · rate-limit {p.rateLimits}
                    </div>
                    {p.topModels.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {p.topModels.map((m) => (
                          <Badge key={m.model} variant="secondary" className="text-[10px]">
                            {m.model} · {m.requests}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>

            <section className="grid gap-4 md:grid-cols-2">
              <CostTable title="Cost by model" rows={data.metrics.costs.perModel} />
              <CostTable title="Cost by feature" rows={data.metrics.costs.perFeature} />
              <CostTable title="Cost by day" rows={data.metrics.costs.perDay} />
              <CostTable title="Cost by user" rows={data.metrics.costs.perUser} />
            </section>

            <Card>
              <CardHeader><CardTitle className="text-base">Recent errors</CardTitle></CardHeader>
              <CardContent>
                {data.metrics.recentErrors.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No errors in the retained window.</p>
                ) : (
                  <ul className="space-y-1 text-xs">
                    {data.metrics.recentErrors.map((e, i) => (
                      <li key={i} className="flex items-center justify-between rounded border px-2 py-1">
                        <span>
                          <Badge variant="destructive" className="mr-2">{e.category}</Badge>
                          {e.message}
                        </span>
                        <span className="text-muted-foreground">{new Date(e.timestamp).toLocaleTimeString()}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}

function StatusBadge({ status }: { status: "healthy" | "degraded" | "unavailable" }) {
  const variant = status === "healthy" ? "default" : status === "degraded" ? "secondary" : "destructive";
  return <Badge variant={variant}>{status}</Badge>;
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md border p-2">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-medium">{value}</div>
    </div>
  );
}

function CostTable({ title, rows }: { title: string; rows: Array<{ key: string; requests: number; totalCostUsd: number }> }) {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">{title}</CardTitle></CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted-foreground">No data yet.</p>
        ) : (
          <ul className="space-y-1 text-xs">
            {rows.slice(0, 10).map((r) => (
              <li key={r.key} className="flex items-center justify-between border-b py-1 last:border-none">
                <span className="truncate pr-2">{r.key}</span>
                <span className="whitespace-nowrap text-muted-foreground">
                  {r.requests} · ${r.totalCostUsd.toFixed(4)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
