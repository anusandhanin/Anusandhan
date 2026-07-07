// Slice 10 — PYQ Intelligence Operations Dashboard.
// Admin-only. Tabs: Coverage · Intelligence · Clusters · Gaps · Workers ·
// Analytics · Search · Audit. Every action is a real backend call.

import { useState } from "react";
import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Activity, BarChart3, Search, Database, AlertTriangle, GitBranch, History,
  RefreshCw, Loader2, ShieldCheck, Sparkles, TrendingUp, TrendingDown, Layers,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import {
  opsCoverageStats, opsIntelligenceSignals, opsListClusters, opsCoverageGaps,
  opsWorkerHealth, opsAnalyticsSummary, opsGlobalSearch, opsAuditLog,
  opsRetryFailedJobs, opsRefreshConceptWeights, opsTriggerReindex,
} from "@/lib/pyq-ops.functions";

export const Route = createFileRoute("/_authenticated/admin/pyq-ops")({
  head: () => ({ meta: [
    { title: "PYQ Ops · Admin · Anusandhan" },
    { name: "description", content: "Monitor, maintain, and improve the PYQ Intelligence Engine." },
    { name: "robots", content: "noindex" },
  ] }),
  beforeLoad: async ({ context }) => {
    const userId = (context as { user?: { id: string } }).user?.id;
    if (!userId) throw redirect({ to: "/auth" });
    const { data } = await supabase.from("user_roles").select("role")
      .eq("user_id", userId).eq("role", "admin").maybeSingle();
    if (!data) throw redirect({ to: "/dashboard" });
  },
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load PYQ Ops</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Retry</Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => <AppShell><div className="p-8">Not found.</div></AppShell>,
  component: PyqOpsPage,
});

type Tab = "coverage" | "intel" | "clusters" | "gaps" | "workers" | "analytics" | "search" | "audit";

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "coverage",  label: "Coverage",     icon: Database },
  { id: "intel",     label: "Intelligence", icon: Sparkles },
  { id: "clusters",  label: "Clusters",     icon: GitBranch },
  { id: "gaps",      label: "Gaps",         icon: AlertTriangle },
  { id: "workers",   label: "Workers",      icon: Activity },
  { id: "analytics", label: "Analytics",    icon: BarChart3 },
  { id: "search",    label: "Search",       icon: Search },
  { id: "audit",     label: "Audit",        icon: History },
];

function PyqOpsPage() {
  const [tab, setTab] = useState<Tab>("coverage");
  const [examId, setExamId] = useState<string | null>(null);

  return (
    <AppShell>
      <div className="mb-6 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-brand-soft grid place-items-center">
          <ShieldCheck className="w-5 h-5 text-brand" />
        </div>
        <div className="flex-1">
          <h1 className="font-heading text-2xl font-bold">PYQ Intelligence Ops</h1>
          <p className="text-sm text-muted-foreground">Monitor coverage, run maintenance, and inspect the intelligence engine.</p>
        </div>
        <ExamPicker value={examId} onChange={setExamId} />
      </div>

      <div className="flex flex-wrap gap-2 mb-6">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 border ${
              tab === t.id ? "bg-brand text-brand-foreground border-brand" : "border-border hover:bg-muted"
            }`}
          >
            <t.icon className="w-3.5 h-3.5" /> {t.label}
          </button>
        ))}
      </div>

      {tab === "coverage"  && <CoverageTab examId={examId} />}
      {tab === "intel"     && <IntelTab examId={examId} />}
      {tab === "clusters"  && <ClustersTab examId={examId} />}
      {tab === "gaps"      && <GapsTab examId={examId} />}
      {tab === "workers"   && <WorkersTab />}
      {tab === "analytics" && <AnalyticsTab />}
      {tab === "search"    && <SearchTab />}
      {tab === "audit"     && <AuditTab />}
    </AppShell>
  );
}

function ExamPicker({ value, onChange }: { value: string | null; onChange: (v: string | null) => void }) {
  const q = useQuery({
    queryKey: ["ops-exams"],
    queryFn: async () => {
      const { data } = await supabase.from("exams").select("id,name").order("name").limit(100);
      return (data ?? []) as Array<{ id: string; name: string }>;
    },
  });
  return (
    <select value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}
      className="px-3 py-2 rounded-lg border bg-background text-xs">
      <option value="">All exams</option>
      {(q.data ?? []).map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  );
}

function Stat({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="p-4 rounded-xl border bg-card">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-2xl font-bold mt-1">{value}</div>
      {hint && <div className="text-[10px] text-muted-foreground mt-0.5">{hint}</div>}
    </div>
  );
}

function CoverageTab({ examId }: { examId: string | null }) {
  const q = useQuery({
    queryKey: ["ops-coverage", examId],
    queryFn: () => opsCoverageStats({ data: { exam_id: examId } }),
  });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Stat label="Total PYQs" value={d.total_pyqs.toLocaleString()} />
      <Stat label="Embedded" value={`${d.embedded_pct}%`} hint={`${d.embedded.toLocaleString()} rows`} />
      <Stat label="Clustered" value={`${d.clustered_pct}%`} hint={`${d.clustered.toLocaleString()} rows`} />
      <Stat label="Weighted concepts" value={d.weighted_concepts.toLocaleString()} />
      <Stat label="Reviewed (explained)" value={`${d.reviewed_pct}%`} />
      <Stat label="Published" value={`${d.published_pct}%`} />
      <Stat label="Exams" value={d.exams} />
      <Stat label="Subjects" value={d.subjects} />
      <Stat label="Chapters" value={d.chapters} />
      <Stat label="Topics" value={d.topics} />
    </div>
  );
}

function IntelTab({ examId }: { examId: string | null }) {
  const q = useQuery({
    queryKey: ["ops-intel", examId],
    queryFn: () => opsIntelligenceSignals({ data: { exam_id: examId } }),
  });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;
  return (
    <div className="grid md:grid-cols-2 gap-4">
      <SignalList title="Top weighted concepts" icon={Sparkles} items={d.top} field="predicted_importance" />
      <SignalList title="Emerging (positive trend)" icon={TrendingUp} items={d.emerging} field="trend_slope" />
      <SignalList title="Declining" icon={TrendingDown} items={d.declining} field="trend_slope" />
      <SignalList title="Most repeated" icon={Layers} items={d.repeated} field="frequency" />
      <Card className="p-4 md:col-span-2 text-sm">
        <span className="text-muted-foreground">Concepts never asked in a PYQ:</span>{" "}
        <strong>{d.never_asked.toLocaleString()}</strong>
      </Card>
    </div>
  );
}

function SignalList({ title, icon: Icon, items, field }: { title: string; icon: any; items: any[]; field: string }) {
  return (
    <Card className="p-4">
      <div className="text-xs font-semibold mb-3 flex items-center gap-1.5"><Icon className="w-3.5 h-3.5" /> {title}</div>
      <ul className="space-y-1 text-xs">
        {items.slice(0, 10).map((r) => (
          <li key={r.concept_id} className="flex items-center justify-between gap-2">
            <span className="truncate text-muted-foreground font-mono text-[10px]">{r.concept_id.slice(0, 8)}…</span>
            <Badge variant="secondary">{Number(r[field]).toFixed(2)}</Badge>
          </li>
        ))}
        {items.length === 0 && <li className="text-muted-foreground">No data</li>}
      </ul>
    </Card>
  );
}

function ClustersTab({ examId }: { examId: string | null }) {
  const [search, setSearch] = useState("");
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const q = useQuery({
    queryKey: ["ops-clusters", examId, search, offset],
    queryFn: () => opsListClusters({ data: { exam_id: examId, search: search || null, limit, offset } }),
  });
  const d = q.data;

  return (
    <div className="space-y-3">
      <Input placeholder="Search cluster labels…" value={search} onChange={(e) => { setSearch(e.target.value); setOffset(0); }} />
      {q.isLoading && <Loading />}
      {d && (
        <>
          <div className="text-xs text-muted-foreground">{d.total.toLocaleString()} clusters</div>
          <div className="space-y-2">
            {d.items.map((c) => (
              <Card key={c.id} className="p-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium truncate">{c.label ?? "(unlabeled cluster)"}</div>
                    <div className="text-xs text-muted-foreground truncate">{c.canonical?.stem ?? "No canonical set"}</div>
                    {c.years.length > 0 && (
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.years.map((y) => <Badge key={y} variant="outline" className="text-[9px]">{y}</Badge>)}
                      </div>
                    )}
                  </div>
                  <Badge>{c.size}</Badge>
                </div>
              </Card>
            ))}
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Prev</Button>
            <Button size="sm" variant="outline" disabled={d.items.length < limit} onClick={() => setOffset(offset + limit)}>Next</Button>
          </div>
        </>
      )}
    </div>
  );
}

function GapsTab({ examId }: { examId: string | null }) {
  const q = useQuery({ queryKey: ["ops-gaps", examId], queryFn: () => opsCoverageGaps({ data: { exam_id: examId } }) });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <Stat label="Missing embeddings" value={d.missing_embeddings.toLocaleString()} />
        <Stat label="Unclustered" value={d.unclustered.toLocaleString()} />
        <Stat label="Missing explanations" value={d.missing_explanations.toLocaleString()} />
        <Stat label="Missing concept tag" value={d.missing_concept.toLocaleString()} />
        <Stat label="Missing year metadata" value={d.missing_metadata.toLocaleString()} />
        <Stat label="Weak chapters" value={d.weak_chapters.length} hint="<3 concepts" />
      </div>
      <Card className="p-4">
        <div className="text-xs font-semibold mb-2">Weak chapters</div>
        <ul className="space-y-1 text-xs">
          {d.weak_chapters.map((c) => (
            <li key={c.chapter_id} className="flex justify-between">
              <span className="font-mono text-[10px] text-muted-foreground">{c.chapter_id.slice(0, 8)}…</span>
              <Badge variant="secondary">{c.concept_count} concept{c.concept_count === 1 ? "" : "s"}</Badge>
            </li>
          ))}
          {d.weak_chapters.length === 0 && <li className="text-muted-foreground">All chapters well-covered</li>}
        </ul>
      </Card>
    </div>
  );
}

function WorkersTab() {
  const q = useQuery({ queryKey: ["ops-workers"], queryFn: () => opsWorkerHealth(), refetchInterval: 15_000 });
  const retry = useMutation({
    mutationFn: () => opsRetryFailedJobs(),
    onSuccess: (r) => { toast.success(`Retried ${r.retried} jobs`); q.refetch(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const refresh = useMutation({
    mutationFn: () => opsRefreshConceptWeights({ data: { exam_id: null } }),
    onSuccess: (r) => toast.success(`Rebuilt ${r.rows} concept weights`),
    onError: (e: Error) => toast.error(e.message),
  });
  const reindex = useMutation({
    mutationFn: () => opsTriggerReindex({ data: { exam_id: null } }),
    onSuccess: (r: any) => r?.ok ? toast.success("Reindex started") : toast.error(r?.error ?? "Reindex failed"),
    onError: (e: Error) => toast.error(e.message),
  });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat label="Queued" value={d.queued} />
        <Stat label="In progress" value={d.leased} />
        <Stat label="Failed" value={d.failed} />
        <Stat label="Completed 24h" value={d.completed_24h} />
        <Stat label="Avg latency" value={d.avg_latency_ms ? `${d.avg_latency_ms}ms` : "—"} />
        <Stat label="Rate / min" value={d.processing_rate_per_min ?? "—"} />
        <Stat label="Total retries" value={d.total_retries} />
        <Stat label="Last reindex" value={d.last_reindex_at ? new Date(d.last_reindex_at).toLocaleString() : "Never"} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" onClick={() => reindex.mutate()} disabled={reindex.isPending}>
          {reindex.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Trigger reindex
        </Button>
        <Button size="sm" variant="outline" onClick={() => refresh.mutate()} disabled={refresh.isPending}>
          {refresh.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Refresh concept weights
        </Button>
        <Button size="sm" variant="outline" onClick={() => retry.mutate()} disabled={retry.isPending || d.failed === 0}>
          Retry {d.failed} failed job{d.failed === 1 ? "" : "s"}
        </Button>
      </div>
    </div>
  );
}

function AnalyticsTab() {
  const q = useQuery({ queryKey: ["ops-analytics"], queryFn: () => opsAnalyticsSummary() });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Stat label="Daily ingestion" value={d.daily_ingestion} />
      <Stat label="Daily promotions" value={d.daily_promotions} />
      <Stat label="Embeddings (total)" value={d.embedding_growth_7d} />
      <Stat label="Clusters +7d" value={d.cluster_growth_7d} />
      <Stat label="Raman PYQ uses (7d)" value={d.raman_pyq_uses_7d} />
      <Stat label="Mock generations (7d)" value={d.mock_generations_7d} />
      <Stat label="Quiz generations (7d)" value={d.quiz_generations_7d} />
      <Stat label="Revision generations (7d)" value={d.revision_generations_7d} />
      <Stat label="Planner generations (7d)" value={d.planner_generations_7d} />
      <Stat label="Retrieval hits (7d)" value={d.retrieval_hits_7d} />
    </div>
  );
}

function SearchTab() {
  const [query, setQuery] = useState("");
  const q = useQuery({
    queryKey: ["ops-search", query],
    queryFn: () => opsGlobalSearch({ data: { query, limit: 8 } }),
    enabled: query.trim().length >= 2,
  });
  return (
    <div className="space-y-3">
      <Input placeholder="Search exams, subjects, chapters, topics, concepts, questions, clusters…"
        value={query} onChange={(e) => setQuery(e.target.value)} />
      {q.isLoading && <Loading />}
      {q.data && (
        <div className="space-y-1">
          {q.data.length === 0 && <div className="text-xs text-muted-foreground">No matches</div>}
          {q.data.map((h) => (
            <Card key={`${h.kind}-${h.id}`} className="p-3 text-xs flex items-center gap-3">
              <Badge variant="outline">{h.kind}</Badge>
              <div className="flex-1 min-w-0 truncate">{h.label}</div>
              {h.hint && <span className="text-muted-foreground">{h.hint}</span>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function AuditTab() {
  const q = useQuery({ queryKey: ["ops-audit"], queryFn: () => opsAuditLog({ data: { limit: 100 } }) });
  const d = q.data;
  if (q.isLoading || !d) return <Loading />;
  return (
    <div className="space-y-1">
      {d.length === 0 && <div className="text-xs text-muted-foreground">No audit events yet</div>}
      {d.map((e) => (
        <Card key={e.id} className="p-3 text-xs flex items-start gap-3">
          <div className="text-[10px] text-muted-foreground w-32 flex-shrink-0">{new Date(e.at).toLocaleString()}</div>
          <Badge variant="outline">{e.kind}</Badge>
          <div className="flex-1 min-w-0 truncate text-muted-foreground">{e.detail}</div>
        </Card>
      ))}
    </div>
  );
}

function Loading() {
  return <div className="p-12 flex items-center justify-center text-muted-foreground"><Loader2 className="w-5 h-5 animate-spin" /></div>;
}
