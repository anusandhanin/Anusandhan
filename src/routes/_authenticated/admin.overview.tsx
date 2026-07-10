import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { getAdminOverview } from "@/lib/admin-platform.functions";

export const Route = createFileRoute("/_authenticated/admin/overview")({
  head: () => ({ meta: [{ title: "Admin Overview — Operations" }] }),
  beforeLoad: async ({ context }) => {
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
  component: AdminOverview,
});

function AdminOverview() {
  const fetchOverview = useServerFn(getAdminOverview);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-overview"],
    queryFn: () => fetchOverview(),
    refetchInterval: 30_000,
  });

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold">Operations control center</h1>
        <p className="text-muted-foreground">
          Unified view over providers, observability, retrieval, runtime, storage, security, and cost.
        </p>
      </header>

      {isLoading && <p className="text-muted-foreground">Loading diagnostics…</p>}
      {error && <p className="text-destructive">{(error as Error).message}</p>}

      {data && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>Release readiness</CardTitle>
              <Badge variant={data.release.ready ? "default" : "destructive"}>
                {data.release.ready ? "READY" : "BLOCKED"}
              </Badge>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {data.release.ready ? (
                <p className="text-muted-foreground">All release checks pass.</p>
              ) : (
                <ul className="list-disc pl-4">
                  {data.release.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>System health</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center gap-2">
                <Badge>{data.observability.health.status}</Badge>
                <span className="text-muted-foreground">
                  {data.observability.health.checks.length} checks
                </span>
              </div>
              <ul className="space-y-1">
                {data.observability.health.checks.slice(0, 6).map((c) => (
                  <li key={c.name} className="flex justify-between">
                    <span>{c.name}</span>
                    <span className="text-muted-foreground">{c.status}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Cost (rolling window)</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Estimated AI spend</span>
                <span>${data.costs.aiCostUsd.toFixed(4)}</span>
              </div>
              <div className="flex justify-between">
                <span>Requests</span>
                <span>{data.costs.windowSamples}</span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Providers</span>
                <span>{data.costs.providerCostUsd.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Secrets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Status</span>
                <Badge variant={data.secrets.ok ? "default" : "destructive"}>
                  {data.secrets.ok ? "OK" : "ATTENTION"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Missing required</span>
                <span>{data.secrets.missingRequired.length}</span>
              </div>
              <div className="flex justify-between">
                <span>Invalid</span>
                <span>{data.secrets.invalid.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Backups</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              {data.backups.entries.map((e) => (
                <div key={e.resource} className="flex justify-between">
                  <span>{e.resource}</span>
                  <span className="text-muted-foreground">
                    every {e.frequencyHours}h · {e.retentionDays}d
                  </span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Maintenance</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Ready</span>
                <Badge variant={data.maintenance.ready ? "default" : "destructive"}>
                  {data.maintenance.ready ? "YES" : "NO"}
                </Badge>
              </div>
              <div className="flex justify-between">
                <span>Pending migrations</span>
                <span>{data.maintenance.pendingMigrations}</span>
              </div>
              <div className="flex justify-between">
                <span>Cleanup runs</span>
                <span>{data.maintenance.cleanupHistory.length}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2 lg:col-span-3">
            <CardHeader>
              <CardTitle>Recent audit events ({data.audit.total})</CardTitle>
            </CardHeader>
            <CardContent>
              {data.audit.events.length === 0 ? (
                <p className="text-sm text-muted-foreground">No audit events recorded.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.audit.events.slice(0, 10).map((e) => (
                    <li key={e.id} className="flex justify-between border-b border-border/50 py-1">
                      <span>
                        <span className="font-mono">{e.action}</span>
                        {e.actorId ? <span className="text-muted-foreground"> · {e.actorId}</span> : null}
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(e.timestamp).toLocaleTimeString()} · {e.outcome}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
