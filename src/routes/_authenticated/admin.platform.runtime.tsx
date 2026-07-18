import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getRuntimeDiagnostics } from "@/lib/runtime.functions";

export const Route = createFileRoute("/_authenticated/admin/platform/runtime")({
  head: () => ({
    meta: [
      { title: "Runtime — Admin" },
      { name: "description", content: "Notifications, jobs, events, and feature flags for this Worker isolate." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RuntimePage,
});

function RuntimePage() {
  const fetchSnapshot = useServerFn(getRuntimeDiagnostics);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "runtime"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 15_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Runtime</h1>
            <p className="text-sm text-muted-foreground">
              Notifications, background jobs, events, and feature flags.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </header>

        {isLoading || !data ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <>
            <div className="grid gap-4 md:grid-cols-4">
              <Card><CardHeader><CardTitle className="text-sm">Notifications</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.notifications.stats.created}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Pending jobs</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.jobs.stats.pending + data.jobs.stats.scheduled}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Dead letters</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.jobs.dead}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Events published</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.events.stats.published}</CardContent></Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-sm">Feature flags</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {data.flags.flags.length === 0 ? (
                  <p className="text-muted-foreground">No flags registered.</p>
                ) : data.flags.flags.map((f) => (
                  <div key={f.key} className="flex justify-between border-b py-1">
                    <span className="font-mono text-xs">{f.key}</span>
                    <span>{f.killSwitch ? "kill-switch" : f.enabled ? "enabled" : "disabled"}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-sm">Recent events</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {data.events.recent.length === 0 ? (
                  <p className="text-muted-foreground">No events yet.</p>
                ) : data.events.recent.map((e) => (
                  <div key={e.id} className="flex justify-between border-b py-1">
                    <span className="font-mono text-xs">{e.type}</span>
                    <span className="text-muted-foreground">{new Date(e.timestamp).toLocaleTimeString()}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </AppShell>
  );
}
