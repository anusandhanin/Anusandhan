import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getStorageDiagnostics } from "@/lib/storage.functions";

export const Route = createFileRoute("/_authenticated/admin/platform/storage")({
  head: () => ({
    meta: [
      { title: "Storage — Admin" },
      { name: "description", content: "Object storage counts, versions, and lifecycle usage." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: StorageAdminPage,
});

function fmtBytes(n: number) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(2)} MB`;
}

function StorageAdminPage() {
  const fetchSnapshot = useServerFn(getStorageDiagnostics);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "storage"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 20_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Storage</h1>
            <p className="text-sm text-muted-foreground">
              Object counts, versions, and upload/download statistics.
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
              <Card><CardHeader><CardTitle className="text-sm">Active objects</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.stats.counts.active}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Bytes stored</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{fmtBytes(data.stats.bytes)}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Uploads</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.stats.uploads}</CardContent></Card>
              <Card><CardHeader><CardTitle className="text-sm">Versions</CardTitle></CardHeader><CardContent className="text-2xl font-semibold">{data.stats.versions.totalVersions}</CardContent></Card>
            </div>

            <Card>
              <CardHeader><CardTitle className="text-sm">Recent objects</CardTitle></CardHeader>
              <CardContent className="space-y-1 text-sm">
                {data.recent.length === 0 ? (
                  <p className="text-muted-foreground">No objects yet.</p>
                ) : data.recent.map((o) => (
                  <div key={o.id} className="flex justify-between border-b py-1">
                    <span className="font-mono text-xs">{o.kind}</span>
                    <span>{fmtBytes(o.size)}</span>
                    <span className="text-muted-foreground">v{o.version} · {o.lifecycle}</span>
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
