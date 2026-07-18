import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useDiagnostics } from "@/hooks/use-diagnostics";

export const Route = createFileRoute("/_authenticated/admin/platform/diagnostics")({
  head: () => ({
    meta: [
      { title: "Diagnostics — Admin" },
      { name: "description", content: "Live health of signal wiring, observability, KG integration, and end-to-end flow." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DiagnosticsPage,
});

function DiagnosticsPage() {
  const { snapshot, refresh, runProbe, lastProbe, probing } = useDiagnostics();

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Diagnostics</h1>
            <p className="text-sm text-muted-foreground">
              Additive subsystem health · updated {new Date(snapshot.generated_at).toLocaleTimeString()}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={refresh}>Refresh</Button>
            <Button size="sm" onClick={() => runProbe()} disabled={probing}>
              {probing ? "Probing…" : "Run probe"}
            </Button>
          </div>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-3">
              Subsystems
              <Badge variant={snapshot.overall_ok ? "default" : "destructive"}>
                {snapshot.overall_ok ? "healthy" : "degraded"}
              </Badge>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 md:grid-cols-2">
              {snapshot.subsystems.map((s) => (
                <div key={s.name} className="rounded-md border border-border p-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{s.name}</span>
                    <Badge variant={s.ok ? "secondary" : "destructive"}>{s.ok ? "ok" : "fail"}</Badge>
                  </div>
                  {s.detail && <p className="mt-1 text-xs text-muted-foreground">{s.detail}</p>}
                  {s.metrics && (
                    <pre className="mt-2 overflow-x-auto text-xs text-muted-foreground">
                      {JSON.stringify(s.metrics, null, 2)}
                    </pre>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <div className="grid gap-6 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Observability</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>Total events: <span className="font-mono">{snapshot.observability.total}</span></div>
              <div className="text-xs text-muted-foreground">
                <div className="font-medium text-foreground">By category</div>
                <pre className="mt-1 overflow-x-auto">{JSON.stringify(snapshot.observability.by_category, null, 2)}</pre>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Knowledge Graph</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div>Concepts: <span className="font-mono">{snapshot.knowledge_graph.summary.concept_count}</span></div>
              <div>Chapters: <span className="font-mono">{snapshot.knowledge_graph.summary.chapter_count}</span></div>
              <div>Edges: <span className="font-mono">{snapshot.knowledge_graph.summary.edge_count}</span></div>
              <div>Total touches: <span className="font-mono">{snapshot.knowledge_graph.summary.total_touches}</span></div>
              {snapshot.knowledge_graph.top_concepts.length > 0 && (
                <div className="text-xs text-muted-foreground">
                  <div className="font-medium text-foreground">Top concepts</div>
                  <ul className="mt-1 space-y-1">
                    {snapshot.knowledge_graph.top_concepts.map((c) => (
                      <li key={c.concept_id} className="font-mono">
                        {c.concept_id} · {c.touches}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {lastProbe && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                Last probe
                <Badge variant={lastProbe.ok ? "default" : "destructive"}>
                  {lastProbe.ok ? "ok" : "errors"}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {lastProbe.duration_ms}ms · {lastProbe.flow.recommendations_count} recs
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <pre className="overflow-x-auto text-xs">{JSON.stringify(lastProbe.flow.steps, null, 2)}</pre>
              {lastProbe.errors.length > 0 && (
                <div className="mt-3 text-xs text-destructive">
                  {lastProbe.errors.map((e, i) => <div key={i}>{e}</div>)}
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
