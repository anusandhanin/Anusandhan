import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/site/app-shell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { getOcrDiagnostics } from "@/lib/ocr.functions";

export const Route = createFileRoute("/_authenticated/admin/content/ocr")({
  head: () => ({
    meta: [
      { title: "OCR — Admin" },
      { name: "description", content: "OCR ingestion diagnostics: strategy mix, latency, and failures." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: OcrPage,
});

function pct(n: number) {
  return `${(n * 100).toFixed(1)}%`;
}

function OcrPage() {
  const fetchSnapshot = useServerFn(getOcrDiagnostics);
  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: ["admin", "ocr"],
    queryFn: () => fetchSnapshot(),
    refetchInterval: 15_000,
  });

  return (
    <AppShell>
      <div className="container mx-auto space-y-6 py-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">OCR</h1>
            <p className="text-sm text-muted-foreground">
              Native vs. vision fallback usage for this Worker isolate.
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
              <CardHeader><CardTitle>Attempts</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Total</span><span>{data.attempts}</span></div>
                <div className="flex justify-between"><span>Failures</span><span>{data.failures}</span></div>
                <div className="flex justify-between"><span>Avg latency</span><span>{data.avgLatencyMs} ms</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Strategy Mix</CardTitle></CardHeader>
              <CardContent className="space-y-2 text-sm">
                <div className="flex justify-between"><span>Native hits</span><span>{data.nativeHits}</span></div>
                <div className="flex justify-between"><span>Vision hits</span><span>{data.visionHits}</span></div>
                <div className="flex justify-between"><span>Native hit ratio</span><span>{pct(data.nativeHitRatio)}</span></div>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle>Notes</CardTitle></CardHeader>
              <CardContent className="text-xs text-muted-foreground space-y-2">
                <p>Native strategy runs only when the caller supplies pre-extracted text (e.g. pdf.js on the client).</p>
                <p>Vision strategy routes through the Lovable AI Gateway (Gemini 2.5 Flash) — Workers-safe.</p>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AppShell>
  );
}
