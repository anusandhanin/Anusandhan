import { createFileRoute, redirect } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { getBetaOverview } from "@/lib/beta.functions";

export const Route = createFileRoute("/_authenticated/admin/beta")({
  head: () => ({ meta: [{ title: "Beta Operations — Admin" }] }),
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
  component: AdminBeta,
});

function AdminBeta() {
  const fetchOverview = useServerFn(getBetaOverview);
  const { data, isLoading, error } = useQuery({
    queryKey: ["admin-beta-overview"],
    queryFn: () => fetchOverview(),
    refetchInterval: 60_000,
  });

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-heading text-3xl font-bold">Beta operations</h1>
        <p className="text-muted-foreground">
          Waitlist, invites, referrals, experiments, remote config, releases, and product insights in one place.
        </p>
      </header>

      {isLoading && <p className="text-muted-foreground">Loading beta diagnostics…</p>}
      {error && <p className="text-destructive">{(error as Error).message}</p>}

      {data && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle>Waitlist</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Total</span>
                <span>{data.waitlist.total}</span>
              </div>
              {Object.entries(data.waitlist.counts).map(([status, count]) => (
                <div key={status} className="flex justify-between">
                  <span className="capitalize">{status}</span>
                  <span>{count as number}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Referrals</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Total</span>
                <span>{data.referrals.total}</span>
              </div>
              {Object.entries(data.referrals.counts).map(([status, count]) => (
                <div key={status} className="flex justify-between">
                  <span className="capitalize">{status}</span>
                  <span>{count as number}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Product insights</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span>Events (24h/7d/30d)</span>
                <span>
                  {data.insights.activeUsers.last24h} · {data.insights.activeUsers.last7d} · {data.insights.activeUsers.last30d}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Unique users</span>
                <span>{data.insights.events.unique}</span>
              </div>
              <div className="flex justify-between">
                <span>Total events</span>
                <span>{data.insights.events.total}</span>
              </div>
              <div className="flex justify-between">
                <span>Cohorts</span>
                <span>{data.insights.cohorts}</span>
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2 lg:col-span-3">
            <CardHeader>
              <CardTitle>Onboarding funnel</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-sm">
                {data.insights.funnels.onboarding.map((s) => (
                  <div key={s.step} className="rounded border border-border p-3">
                    <div className="font-mono text-xs text-muted-foreground">{s.step}</div>
                    <div className="text-lg font-semibold">{s.users}</div>
                    <div className="text-xs text-muted-foreground">
                      drop-off {(s.dropOff * 100).toFixed(1)}%
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card className="md:col-span-2 lg:col-span-3">
            <CardHeader>
              <CardTitle>Recent invites</CardTitle>
            </CardHeader>
            <CardContent>
              {data.invites.length === 0 ? (
                <p className="text-sm text-muted-foreground">No invites created yet.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.invites.map((i) => (
                    <li key={i.id} className="flex justify-between border-b border-border/50 py-1">
                      <span>
                        <Badge variant="outline">{i.tier}</Badge>
                        <span className="ml-2 text-muted-foreground">
                          {i.uses}/{i.max_uses} used
                        </span>
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(i.created_at).toLocaleDateString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="md:col-span-2 lg:col-span-3">
            <CardHeader>
              <CardTitle>Experiments</CardTitle>
            </CardHeader>
            <CardContent>
              {data.experiments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No experiments yet.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.experiments.map((e) => (
                    <li key={e.id} className="flex justify-between border-b border-border/50 py-1">
                      <span>
                        <span className="font-mono">{e.key}</span>
                        <span className="ml-2 text-muted-foreground">{e.name}</span>
                      </span>
                      <Badge>{e.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card className="md:col-span-2 lg:col-span-3">
            <CardHeader>
              <CardTitle>Releases</CardTitle>
            </CardHeader>
            <CardContent>
              {data.releases.length === 0 ? (
                <p className="text-sm text-muted-foreground">No releases recorded yet.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {data.releases.map((r) => (
                    <li key={r.id} className="flex justify-between border-b border-border/50 py-1">
                      <span>
                        <span className="font-mono">{r.version}</span>
                        <span className="ml-2 text-muted-foreground">{r.environment}</span>
                      </span>
                      <span className="text-muted-foreground">
                        {r.active ? "active" : "retired"} · {new Date(r.deployed_at).toLocaleString()}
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
