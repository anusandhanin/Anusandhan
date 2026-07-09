import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  costOverview,
  deadLetterQueue,
  inspectWorkflow,
  knowledgeGraphSnapshot,
  listEvaluations,
  listPrompts,
  listProviders,
  listQueues,
  listWorkflows,
  performanceSnapshot,
  reliabilitySnapshot,
  replayWorkflow,
  type WorkflowRow,
} from "@/lib/developer-console.functions";
import { DevBar, DevPanel, DevTable, StatTile, StatusPill } from "./primitives";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const TABS = [
  "workflows",
  "events",
  "replay",
  "knowledge",
  "evaluations",
  "prompts",
  "providers",
  "tokens",
  "cost",
  "pipeline",
  "dag",
  "queues",
  "retries",
  "dead-letter",
  "agents",
  "traces",
  "state",
  "logs",
  "performance",
  "reliability",
] as const;
type Tab = (typeof TABS)[number];

export function DeveloperConsole() {
  const [tab, setTab] = useState<Tab>("workflows");
  const [query, setQuery] = useState("");

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-2">
        <div className="flex items-center gap-3">
          <div className="font-mono text-sm font-semibold">raman.dev</div>
          <span className="text-[10px] uppercase tracking-wider text-zinc-500">developer console</span>
        </div>
        <div className="flex items-center gap-2">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="search everywhere ⌘K"
            className="h-8 w-72 border-zinc-800 bg-zinc-900 text-xs"
          />
        </div>
      </header>
      <div className="flex">
        <nav className="w-52 shrink-0 border-r border-zinc-800 py-2">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`block w-full px-3 py-1.5 text-left text-xs font-mono ${
                tab === t ? "bg-zinc-800/70 text-zinc-100" : "text-zinc-400 hover:bg-zinc-900"
              }`}
            >
              {t}
            </button>
          ))}
        </nav>
        <main className="flex-1 space-y-3 p-3">
          {tab === "workflows" && <WorkflowsView query={query} />}
          {tab === "events" && <EventsView />}
          {tab === "replay" && <ReplayView />}
          {tab === "knowledge" && <KnowledgeView />}
          {tab === "evaluations" && <EvaluationsView />}
          {tab === "prompts" && <PromptsView />}
          {tab === "providers" && <ProvidersView />}
          {tab === "tokens" && <TokensView />}
          {tab === "cost" && <CostView />}
          {tab === "pipeline" && <PipelineView />}
          {tab === "dag" && <DagView />}
          {tab === "queues" && <QueuesView />}
          {tab === "retries" && <RetriesView />}
          {tab === "dead-letter" && <DeadLetterView />}
          {tab === "agents" && <AgentsView />}
          {tab === "traces" && <TracesView />}
          {tab === "state" && <StateView />}
          {tab === "logs" && <LogsView />}
          {tab === "performance" && <PerformanceView />}
          {tab === "reliability" && <ReliabilityView />}
        </main>
      </div>
    </div>
  );
}

// ------------------------------------------------------------------
// Workflows + inspector
// ------------------------------------------------------------------

function WorkflowsView({ query }: { query: string }) {
  const list = useServerFn(listWorkflows);
  const inspect = useServerFn(inspectWorkflow);
  const { data } = useQuery({ queryKey: ["dev.workflows"], queryFn: () => list() });
  const [active, setActive] = useState<string | null>(null);
  const filtered = useMemo(() => {
    if (!data) return [];
    const q = query.trim().toLowerCase();
    return q ? data.rows.filter((r) => r.id.includes(q) || r.name.includes(q)) : data.rows;
  }, [data, query]);
  const { data: detail } = useQuery({
    queryKey: ["dev.workflow", active],
    queryFn: () => inspect({ data: { id: active! } }),
    enabled: !!active,
  });

  return (
    <div className="grid grid-cols-[1fr_460px] gap-3">
      <DevPanel title="workflows" subtitle={`${filtered.length} rows`}>
        <DevTable
          columns={[
            { key: "id", label: "id", render: (r: WorkflowRow) => r.id },
            { key: "name", label: "name", render: (r) => r.name },
            { key: "status", label: "status", render: (r) => <StatusPill status={r.status} /> },
            { key: "provider", label: "provider", render: (r) => `${r.provider}/${r.model}` },
            { key: "lat", label: "lat", render: (r) => `${r.latencyMs}ms` },
            { key: "tok", label: "tok", render: (r) => `${r.tokens.prompt + r.tokens.completion}` },
            { key: "cost", label: "cost", render: (r) => `$${r.costUsd}` },
            { key: "retry", label: "retry", render: (r) => r.retries },
          ]}
          rows={filtered}
          rowKey={(r) => r.id}
          onRowClick={(r) => setActive(r.id)}
          activeKey={active ?? undefined}
        />
      </DevPanel>
      <DevPanel title="inspector" subtitle={active ?? "select a workflow"}>
        {!detail ? (
          <div className="text-xs text-zinc-500">no selection</div>
        ) : (
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <StatTile label="status" value={<StatusPill status={detail.workflow.status} />} />
              <StatTile label="latency" value={`${detail.workflow.latencyMs}ms`} />
              <StatTile label="cost" value={`$${detail.workflow.costUsd}`} />
              <StatTile label="provider" value={detail.workflow.provider} />
              <StatTile label="model" value={detail.workflow.model} />
              <StatTile label="prompt" value={detail.workflow.promptVersion} />
            </div>
            <Timeline events={detail.events} />
            <DevPanel title="state" className="bg-zinc-900/40">
              <pre className="max-h-40 overflow-auto text-[11px] text-zinc-300">
                {JSON.stringify(detail.state, null, 2)}
              </pre>
            </DevPanel>
            <DevPanel title="trace" className="bg-zinc-900/40">
              <TraceTree nodes={detail.trace} />
            </DevPanel>
          </div>
        )}
      </DevPanel>
    </div>
  );
}

function Timeline({ events }: { events: Array<{ id: string; type: string; ts: string }> }) {
  return (
    <ol className="relative border-l border-zinc-800 pl-4">
      {events.map((e) => (
        <li key={e.id} className="mb-2">
          <span className="absolute -left-1.5 h-3 w-3 rounded-full border border-zinc-700 bg-zinc-950" />
          <div className="font-mono text-xs text-zinc-300">{e.type}</div>
          <div className="text-[10px] text-zinc-500">{new Date(e.ts).toLocaleTimeString()}</div>
        </li>
      ))}
    </ol>
  );
}

function TraceTree({ nodes }: { nodes: Array<{ span: string; durationMs: number; children?: Array<{ span: string; durationMs: number }> }> }) {
  return (
    <ul className="space-y-1 text-xs">
      {nodes.map((n) => (
        <li key={n.span}>
          <div className="flex items-center justify-between">
            <span className="font-mono">{n.span}</span>
            <span className="text-zinc-500">{n.durationMs}ms</span>
          </div>
          <DevBar value={n.durationMs} max={5000} />
          {n.children ? (
            <ul className="ml-4 mt-1 space-y-1">
              {n.children.map((c) => (
                <li key={c.span}>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-zinc-400">{c.span}</span>
                    <span className="text-zinc-500">{c.durationMs}ms</span>
                  </div>
                  <DevBar value={c.durationMs} max={5000} tone="warn" />
                </li>
              ))}
            </ul>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------
// Other views
// ------------------------------------------------------------------

function EventsView() {
  const list = useServerFn(listWorkflows);
  const inspect = useServerFn(inspectWorkflow);
  const { data } = useQuery({ queryKey: ["dev.wf.first"], queryFn: () => list() });
  const first = data?.rows[0]?.id;
  const { data: detail } = useQuery({
    queryKey: ["dev.events", first],
    queryFn: () => inspect({ data: { id: first! } }),
    enabled: !!first,
  });
  return (
    <DevPanel title="event timeline" subtitle="chronological execution events">
      {detail ? <Timeline events={detail.events} /> : <div className="text-xs text-zinc-500">loading…</div>}
    </DevPanel>
  );
}

function ReplayView() {
  const list = useServerFn(listWorkflows);
  const replay = useServerFn(replayWorkflow);
  const { data } = useQuery({ queryKey: ["dev.wf.replay"], queryFn: () => list() });
  const [selected, setSelected] = useState<string | null>(null);
  const [mode, setMode] = useState<"fast" | "step" | "breakpoint">("fast");
  const [result, setResult] = useState<string | null>(null);
  return (
    <DevPanel
      title="replay"
      subtitle="deterministic re-execution"
      actions={
        <div className="flex gap-1">
          {(["fast", "step", "breakpoint"] as const).map((m) => (
            <Button key={m} size="sm" variant={mode === m ? "default" : "outline"} onClick={() => setMode(m)}>
              {m}
            </Button>
          ))}
        </div>
      }
    >
      <div className="grid grid-cols-[1fr_1fr] gap-2">
        <DevTable
          columns={[
            { key: "id", label: "id", render: (r: WorkflowRow) => r.id },
            { key: "st", label: "status", render: (r) => <StatusPill status={r.status} /> },
          ]}
          rows={data?.rows ?? []}
          rowKey={(r) => r.id}
          onRowClick={(r) => setSelected(r.id)}
          activeKey={selected ?? undefined}
        />
        <div className="space-y-2">
          <Button
            size="sm"
            disabled={!selected}
            onClick={async () => {
              const r = await replay({ data: { id: selected!, mode } });
              setResult(`${r.replayId} · ${mode}`);
            }}
          >
            Replay
          </Button>
          {result ? <div className="text-xs text-emerald-400 font-mono">✓ {result}</div> : null}
          <div className="rounded border border-zinc-800 p-2 text-[11px] text-zinc-500">
            Step Into · Step Over · Step Out · Breakpoints · Time-travel
          </div>
        </div>
      </div>
    </DevPanel>
  );
}

function KnowledgeView() {
  const fn = useServerFn(knowledgeGraphSnapshot);
  const { data } = useQuery({ queryKey: ["dev.kg"], queryFn: () => fn() });
  return (
    <div className="grid grid-cols-2 gap-3">
      <DevPanel title="nodes" subtitle={`${data?.nodes.length ?? 0} concepts`}>
        <DevTable
          columns={[
            { key: "id", label: "id", render: (n: NonNullable<typeof data>["nodes"][number]) => n.id },
            { key: "label", label: "label", render: (n) => n.label },
            { key: "conf", label: "conf", render: (n) => n.confidence.toFixed(2) },
            { key: "src", label: "src", render: (n) => n.source },
            { key: "v", label: "v", render: (n) => n.version },
          ]}
          rows={data?.nodes ?? []}
          rowKey={(n) => n.id}
        />
      </DevPanel>
      <DevPanel title="edges" subtitle={`${data?.edges.length ?? 0} relations`}>
        <DevTable
          columns={[
            { key: "from", label: "from", render: (e: NonNullable<typeof data>["edges"][number]) => e.from },
            { key: "to", label: "to", render: (e) => e.to },
            { key: "kind", label: "kind", render: (e) => e.kind },
          ]}
          rows={data?.edges ?? []}
          rowKey={(e) => `${e.from}->${e.to}`}
        />
      </DevPanel>
    </div>
  );
}

function EvaluationsView() {
  const fn = useServerFn(listEvaluations);
  const { data } = useQuery({ queryKey: ["dev.eval"], queryFn: () => fn() });
  return (
    <DevPanel title="evaluations" subtitle="quality scores per artifact">
      <DevTable
        columns={[
          { key: "id", label: "id", render: (r) => r.id },
          { key: "wf", label: "workflow", render: (r) => r.workflowId },
          { key: "art", label: "artifact", render: (r) => r.artifact },
          { key: "score", label: "score", render: (r) => r.score },
          { key: "hall", label: "halluc.", render: (r) => r.hallucination },
          { key: "faith", label: "faith.", render: (r) => r.faithfulness },
          { key: "acc", label: "acc.", render: (r) => r.accuracy },
          { key: "lat", label: "lat", render: (r) => `${r.latencyMs}ms` },
          { key: "pass", label: "pass", render: (r) => <StatusPill status={r.pass ? "ok" : "failed"} /> },
        ]}
        rows={data?.rows ?? []}
        rowKey={(r) => r.id}
      />
    </DevPanel>
  );
}

function PromptsView() {
  const fn = useServerFn(listPrompts);
  const { data } = useQuery({ queryKey: ["dev.prompts"], queryFn: () => fn() });
  const [active, setActive] = useState<string | null>(null);
  const p = data?.rows.find((r) => r.id === active) ?? data?.rows[0];
  return (
    <div className="grid grid-cols-[280px_1fr] gap-3">
      <DevPanel title="prompts">
        <DevTable
          columns={[
            { key: "name", label: "name", render: (r) => r.name },
            { key: "v", label: "v", render: (r) => r.version },
          ]}
          rows={data?.rows ?? []}
          rowKey={(r) => r.id}
          onRowClick={(r) => setActive(r.id)}
          activeKey={p?.id}
        />
      </DevPanel>
      <DevPanel title={p ? `${p.name} · ${p.version}` : "prompt viewer"}>
        {p ? (
          <div className="space-y-2 font-mono text-xs">
            <PromptBlock label="system" body={p.system} />
            <PromptBlock label="developer" body={p.developer} />
            <PromptBlock label="user" body={p.user} />
            <PromptBlock label="context" body={p.context} />
            <PromptBlock label="variables" body={JSON.stringify(p.variables, null, 2)} />
          </div>
        ) : (
          <div className="text-xs text-zinc-500">no prompt</div>
        )}
      </DevPanel>
    </div>
  );
}

function PromptBlock({ label, body }: { label: string; body: string }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
      <pre className="rounded border border-zinc-800 bg-zinc-900/60 p-2 text-[11px] text-zinc-200 whitespace-pre-wrap">
        {body}
      </pre>
    </div>
  );
}

function ProvidersView() {
  const fn = useServerFn(listProviders);
  const { data } = useQuery({ queryKey: ["dev.providers"], queryFn: () => fn() });
  return (
    <DevPanel title="providers">
      <DevTable
        columns={[
          { key: "p", label: "provider", render: (r) => r.provider },
          { key: "req", label: "requests", render: (r) => r.requests },
          { key: "fail", label: "failures", render: (r) => r.failures },
          { key: "p50", label: "p50", render: (r) => `${r.p50}ms` },
          { key: "p95", label: "p95", render: (r) => `${r.p95}ms` },
          { key: "av", label: "avail", render: (r) => `${(r.availability * 100).toFixed(2)}%` },
          { key: "tok", label: "tokens", render: (r) => r.tokens.toLocaleString() },
          { key: "cost", label: "cost", render: (r) => `$${r.costUsd}` },
        ]}
        rows={data?.rows ?? []}
        rowKey={(r) => r.provider}
      />
    </DevPanel>
  );
}

function TokensView() {
  const fn = useServerFn(listWorkflows);
  const { data } = useQuery({ queryKey: ["dev.tokens"], queryFn: () => fn() });
  return (
    <DevPanel title="token inspector">
      <DevTable
        columns={[
          { key: "id", label: "workflow", render: (r: WorkflowRow) => r.id },
          { key: "p", label: "prompt tok", render: (r) => r.tokens.prompt },
          { key: "c", label: "completion tok", render: (r) => r.tokens.completion },
          { key: "t", label: "total", render: (r) => r.tokens.prompt + r.tokens.completion },
          { key: "cost", label: "cost", render: (r) => `$${r.costUsd}` },
        ]}
        rows={data?.rows ?? []}
        rowKey={(r) => r.id}
      />
    </DevPanel>
  );
}

function CostView() {
  const fn = useServerFn(costOverview);
  const { data } = useQuery({ queryKey: ["dev.cost"], queryFn: () => fn() });
  if (!data) return <div className="text-xs text-zinc-500">loading…</div>;
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        <StatTile label="14d total" value={`$${data.total}`} />
        <StatTile label="budget" value={`$${data.budget}`} />
        <StatTile label="forecast" value={`$${data.forecastUsd}`} tone={data.forecastUsd > data.budget ? "bad" : "good"} />
        <StatTile label="used" value={`${((data.total / data.budget) * 100).toFixed(1)}%`} />
      </div>
      <DevPanel title="daily spend">
        <div className="flex h-32 items-end gap-1">
          {data.days.map((d) => (
            <div key={d.day} className="flex-1">
              <div className="mx-auto w-full rounded-t bg-sky-500/70" style={{ height: `${(d.costUsd / 20) * 100}%` }} />
              <div className="mt-1 text-center text-[9px] text-zinc-500">{d.day.slice(5)}</div>
            </div>
          ))}
        </div>
      </DevPanel>
      <DevPanel title="by provider">
        <DevTable
          columns={[
            { key: "p", label: "provider", render: (r) => r.provider },
            { key: "c", label: "cost", render: (r) => `$${r.costUsd}` },
          ]}
          rows={data.byProvider}
          rowKey={(r) => r.provider}
        />
      </DevPanel>
    </div>
  );
}

const PIPELINE = [
  "input", "router", "planner", "knowledge.retrieval", "prompt.builder",
  "provider", "evaluation", "knowledge.update", "output",
];

function PipelineView() {
  return (
    <DevPanel title="pipeline visualizer" subtitle="canonical AI orchestration path">
      <div className="flex flex-wrap items-center gap-2">
        {PIPELINE.map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            <div className="rounded border border-zinc-700 bg-zinc-900 px-3 py-1.5 font-mono text-xs">{s}</div>
            {i < PIPELINE.length - 1 && <span className="text-zinc-600">→</span>}
          </div>
        ))}
      </div>
    </DevPanel>
  );
}

function DagView() {
  return (
    <DevPanel title="workflow DAG" subtitle="parallel + conditional branches">
      <pre className="whitespace-pre font-mono text-xs text-zinc-300">
{`   ┌─ retrieve.kg ─┐
input ─┤              ├─ prompt.build ─ provider.call ─┬─ evaluation ─ persist ─ output
   └─ retrieve.rag┘                                  └─ retry?`}
      </pre>
    </DevPanel>
  );
}

function QueuesView() {
  const fn = useServerFn(listQueues);
  const { data } = useQuery({ queryKey: ["dev.queues"], queryFn: () => fn() });
  return (
    <DevPanel title="queues">
      <DevTable
        columns={[
          { key: "n", label: "queue", render: (r) => r.name },
          { key: "p", label: "pending", render: (r) => r.pending },
          { key: "r", label: "running", render: (r) => r.running },
          { key: "c", label: "completed", render: (r) => r.completed },
          { key: "f", label: "failed", render: (r) => r.failed },
          { key: "s", label: "scheduled", render: (r) => r.scheduled },
          { key: "d", label: "delayed", render: (r) => r.delayed },
        ]}
        rows={data?.rows ?? []}
        rowKey={(r) => r.name}
      />
    </DevPanel>
  );
}

function RetriesView() {
  const fn = useServerFn(listWorkflows);
  const { data } = useQuery({ queryKey: ["dev.retries"], queryFn: () => fn() });
  const rows = (data?.rows ?? []).filter((r) => r.retries > 0);
  return (
    <DevPanel title="retries" subtitle={`${rows.length} workflows with retries`}>
      <DevTable
        columns={[
          { key: "id", label: "id", render: (r) => r.id },
          { key: "n", label: "attempts", render: (r) => r.retries },
          { key: "st", label: "status", render: (r) => <StatusPill status={r.status} /> },
          { key: "err", label: "error", render: (r) => r.errors[0] ?? "—" },
          { key: "p", label: "provider", render: (r) => r.provider },
        ]}
        rows={rows}
        rowKey={(r) => r.id}
      />
    </DevPanel>
  );
}

function DeadLetterView() {
  const fn = useServerFn(deadLetterQueue);
  const { data } = useQuery({ queryKey: ["dev.dl"], queryFn: () => fn() });
  return (
    <DevPanel title="dead letter queue">
      <DevTable
        columns={[
          { key: "id", label: "id", render: (r) => r.id },
          { key: "wf", label: "workflow", render: (r) => r.workflowId },
          { key: "err", label: "error", render: (r) => r.error },
          { key: "att", label: "attempts", render: (r) => r.attempts },
          { key: "p", label: "provider", render: (r) => r.provider },
          { key: "ts", label: "first failed", render: (r) => new Date(r.firstFailedAt).toLocaleString() },
        ]}
        rows={data?.rows ?? []}
        rowKey={(r) => r.id}
      />
    </DevPanel>
  );
}

function AgentsView() {
  const fn = useServerFn(listWorkflows);
  const { data } = useQuery({ queryKey: ["dev.agents"], queryFn: () => fn() });
  const rows = data?.rows ?? [];
  return (
    <DevPanel title="AI agents">
      <DevTable
        columns={[
          { key: "a", label: "agent", render: (r) => r.agent },
          { key: "task", label: "task", render: (r) => r.name },
          { key: "st", label: "status", render: (r) => <StatusPill status={r.status} /> },
          { key: "prov", label: "provider", render: (r) => `${r.provider}/${r.model}` },
          { key: "lat", label: "lat", render: (r) => `${r.latencyMs}ms` },
        ]}
        rows={rows}
        rowKey={(r) => r.id + r.agent}
      />
    </DevPanel>
  );
}

function TracesView() {
  const list = useServerFn(listWorkflows);
  const inspect = useServerFn(inspectWorkflow);
  const { data } = useQuery({ queryKey: ["dev.trace.list"], queryFn: () => list() });
  const first = data?.rows[0]?.id;
  const { data: detail } = useQuery({
    queryKey: ["dev.trace.detail", first],
    queryFn: () => inspect({ data: { id: first! } }),
    enabled: !!first,
  });
  return (
    <DevPanel title="trace viewer" subtitle={first}>
      {detail ? <TraceTree nodes={detail.trace} /> : <div className="text-xs text-zinc-500">loading…</div>}
    </DevPanel>
  );
}

function StateView() {
  const list = useServerFn(listWorkflows);
  const inspect = useServerFn(inspectWorkflow);
  const { data } = useQuery({ queryKey: ["dev.state.list"], queryFn: () => list() });
  const first = data?.rows[0]?.id;
  const { data: detail } = useQuery({
    queryKey: ["dev.state.detail", first],
    queryFn: () => inspect({ data: { id: first! } }),
    enabled: !!first,
  });
  return (
    <DevPanel title="state snapshot" subtitle={first}>
      <pre className="max-h-96 overflow-auto text-[11px] text-zinc-300">
        {detail ? JSON.stringify(detail.state, null, 2) : "loading…"}
      </pre>
    </DevPanel>
  );
}

function LogsView() {
  const list = useServerFn(listWorkflows);
  const inspect = useServerFn(inspectWorkflow);
  const { data } = useQuery({ queryKey: ["dev.logs.list"], queryFn: () => list() });
  const first = data?.rows[0]?.id;
  const { data: detail } = useQuery({
    queryKey: ["dev.logs.detail", first],
    queryFn: () => inspect({ data: { id: first! } }),
    enabled: !!first,
  });
  return (
    <DevPanel title="logs">
      <div className="space-y-1 font-mono text-xs">
        {(detail?.logs ?? []).map((l, i) => (
          <div key={i} className="flex gap-2">
            <span className="text-zinc-500">{new Date(l.ts).toLocaleTimeString()}</span>
            <span className={l.level === "error" ? "text-rose-400" : "text-emerald-400"}>{l.level}</span>
            <span className="text-zinc-200">{l.msg}</span>
          </div>
        ))}
      </div>
    </DevPanel>
  );
}

function PerformanceView() {
  const fn = useServerFn(performanceSnapshot);
  const { data } = useQuery({ queryKey: ["dev.perf"], queryFn: () => fn() });
  if (!data) return <div className="text-xs text-zinc-500">loading…</div>;
  return (
    <div className="grid grid-cols-5 gap-2">
      <StatTile label="p50" value={`${data.p50}ms`} />
      <StatTile label="p95" value={`${data.p95}ms`} />
      <StatTile label="p99" value={`${data.p99}ms`} />
      <StatTile label="rps" value={data.rps} />
      <StatTile label="throughput" value={data.throughput} />
      <StatTile label="cpu" value={`${(data.cpu * 100).toFixed(0)}%`} tone={data.cpu > 0.8 ? "bad" : "good"} />
      <StatTile label="mem" value={`${(data.memory * 100).toFixed(0)}%`} tone={data.memory > 0.8 ? "warn" : "good"} />
      <StatTile label="fail/s" value={data.failuresPerSec} />
      <StatTile label="queue" value={data.queueDepth} />
      <StatTile label="cold starts" value={data.coldStarts} />
    </div>
  );
}

function ReliabilityView() {
  const fn = useServerFn(reliabilitySnapshot);
  const { data } = useQuery({ queryKey: ["dev.rel"], queryFn: () => fn() });
  if (!data) return <div className="text-xs text-zinc-500">loading…</div>;
  return (
    <div className="space-y-3">
      <DevPanel title="SLOs">
        <DevTable
          columns={[
            { key: "n", label: "slo", render: (r) => r.name },
            { key: "t", label: "target", render: (r) => String(r.target) },
            { key: "a", label: "actual", render: (r) => String(r.actual) },
            { key: "b", label: "budget", render: (r) => `${(r.budgetRemaining * 100).toFixed(0)}%` },
          ]}
          rows={data.slos}
          rowKey={(r) => r.name}
        />
      </DevPanel>
      <DevPanel title="provider health">
        <DevTable
          columns={[
            { key: "p", label: "provider", render: (r) => r.provider },
            { key: "s", label: "status", render: (r) => <StatusPill status={r.status} /> },
          ]}
          rows={data.providerHealth}
          rowKey={(r) => r.provider}
        />
      </DevPanel>
      <StatTile label="KG consistency" value={`${(data.kgConsistency * 100).toFixed(2)}%`} tone="good" />
    </div>
  );
}
