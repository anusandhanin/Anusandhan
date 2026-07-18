import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getAuthDiagnostics } from "@/lib/auth.functions";

export const Route = createFileRoute("/_authenticated/admin/users/audit")({
  head: () => ({
    meta: [
      { title: "Auth — Admin" },
      { name: "description", content: "Active sessions, audit trail, and permission failures." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthAdminPage,
});

function AuthAdminPage() {
  const fetchSnapshot = useServerFn(getAuthDiagnostics);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "auth"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 20_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Authentication</h1>
            <p className="text-sm text-muted-foreground">
              Active sessions and audit trail for this Worker isolate.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </header>

        {isLoading || !data ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader><CardTitle className="text-sm">Active sessions</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">{data.activeSessions}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Permission denials</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">{data.permissionDenials}</CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-sm">Recent audit events</CardTitle></CardHeader>
              <CardContent className="text-2xl font-semibold">{data.audit.length}</CardContent>
            </Card>
          </div>
        )}

        {data && (
          <Card>
            <CardHeader><CardTitle className="text-sm">Audit trail</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              {data.audit.length === 0 ? (
                <p className="text-muted-foreground">No events yet.</p>
              ) : data.audit.map((e) => (
                <div key={e.id} className="flex justify-between gap-4 border-b py-1">
                  <span className="font-mono text-xs">{e.action}</span>
                  <span className="text-muted-foreground">{e.outcome}</span>
                  <span className="text-muted-foreground">{new Date(e.timestamp).toLocaleTimeString()}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
