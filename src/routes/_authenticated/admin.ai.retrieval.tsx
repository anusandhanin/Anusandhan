import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getRetrievalDiagnostics } from "@/lib/retrieval.functions";

export const Route = createFileRoute("/_authenticated/admin/ai/retrieval")({
  head: () => ({
    meta: [
      { title: "Retrieval — Admin" },
      { name: "description", content: "Embedding cache, vector index, and semantic retrieval diagnostics." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: RetrievalPage,
});

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function RetrievalPage() {
  const fetchSnapshot = useServerFn(getRetrievalDiagnostics);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "retrieval"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 15_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Retrieval</h1>
            <p className="text-sm text-muted-foreground">
              Embeddings cache, vector index, and semantic search health for this isolate.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            {isFetching ? "Refreshing…" : "Refresh"}
          </Button>
        </header>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : !data ? (
          <p className="text-sm text-muted-foreground">No data.</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Embedding Cache</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Entries</span><span>{data.cache.size}</span></div>
                <div className="flex justify-between"><span>Hits</span><span>{data.cache.hits}</span></div>
                <div className="flex justify-between"><span>Misses</span><span>{data.cache.misses}</span></div>
                <div className="flex justify-between"><span>Hit ratio</span><span>{pct(data.cache.hitRatio)}</span></div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Vector Index</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Vectors</span><span>{data.vectorCount}</span></div>
                <div className="text-xs text-muted-foreground">In-memory adapter (Workers-safe). Swap via VectorIndexAdapter.</div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>AI Requests</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Total</span><span>{data.ai.metrics.totals.requests}</span></div>
                <div className="flex justify-between"><span>Failures</span><span>{data.ai.metrics.totals.failures}</span></div>
                <div className="flex justify-between"><span>Avg latency</span><span>{data.ai.metrics.latency.ai.avg.toFixed(0)} ms</span></div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
