import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, RefreshCw, ZoomIn, ZoomOut, Maximize2, Network,
  Sparkles, Target, Clock, Trophy,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadingState, EmptyState } from "@/components/ui/state";
import {
  getLearningGraph, recomputeMastery,
  type ConceptNode, type ConceptEdge, type ConceptStatus, type MasteryRow,
} from "@/lib/learning-map.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/learning-map")({
  head: () => ({
    meta: [
      { title: "AI Learning Map — Anusandhan" },
      { name: "description", content: "Your personal knowledge graph. See how every concept connects, what's mastered, and what to study next." },
      { property: "og:title", content: "AI Learning Map — Anusandhan" },
      { property: "og:description", content: "Concept graph guided by Raman AI. Understand prerequisites, spot bottlenecks, and follow the optimal path." },
    ],
  }),
  errorComponent: ({ error, reset }) => {
    const router = useRouter();
    return (
      <AppShell>
        <div className="p-8">
          <Card className="p-6">
            <h2 className="text-lg font-semibold">Couldn't load your Learning Map</h2>
            <p className="text-sm text-muted-foreground mt-2">{error.message}</p>
            <Button className="mt-4" onClick={() => { reset(); router.invalidate(); }}>Try again</Button>
          </Card>
        </div>
      </AppShell>
    );
  },
  notFoundComponent: () => (
    <AppShell><div className="p-8">Not found.</div></AppShell>
  ),
  component: LearningMapPage,
});

// ─── layout: simple layered layout by longest-prereq-depth ──────────────────

type PositionedNode = ConceptNode & { x: number; y: number; depth: number };

function layoutGraph(concepts: ConceptNode[], edges: ConceptEdge[]) {
  const prereqEdges = edges.filter((e) => e.relation === "prerequisite");
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const incoming = new Map<string, string[]>();
  for (const c of concepts) incoming.set(c.id, []);
  for (const e of prereqEdges) incoming.get(e.to_concept)?.push(e.from_concept);

  // depth = longest prereq chain
  const depth = new Map<string, number>();
  const memo = (id: string, seen = new Set<string>()): number => {
    if (depth.has(id)) return depth.get(id)!;
    if (seen.has(id)) return 0;
    seen.add(id);
    const parents = incoming.get(id) ?? [];
    const d = parents.length === 0 ? 0 : 1 + Math.max(...parents.map((p) => memo(p, seen)));
    depth.set(id, d);
    return d;
  };
  concepts.forEach((c) => memo(c.id));

  // group by subject then depth column, sort within by chapter+title
  const subjects = Array.from(new Set(concepts.map((c) => c.subject))).sort();
  const colWidth = 220;
  const rowHeight = 90;
  const subjectGap = 60;

  const positioned: PositionedNode[] = [];
  let yOffset = 40;

  for (const subject of subjects) {
    const inSubject = concepts.filter((c) => c.subject === subject);
    const byDepth = new Map<number, ConceptNode[]>();
    for (const c of inSubject) {
      const d = depth.get(c.id) ?? 0;
      if (!byDepth.has(d)) byDepth.set(d, []);
      byDepth.get(d)!.push(c);
    }
    const maxDepth = Math.max(0, ...Array.from(byDepth.keys()));
    let maxRows = 0;
    for (let d = 0; d <= maxDepth; d++) {
      const col = (byDepth.get(d) ?? []).slice().sort((a, b) => (a.chapter ?? "").localeCompare(b.chapter ?? "") || a.title.localeCompare(b.title));
      col.forEach((c, i) => {
        positioned.push({ ...c, x: 60 + d * colWidth, y: yOffset + i * rowHeight, depth: d });
      });
      maxRows = Math.max(maxRows, col.length);
    }
    yOffset += maxRows * rowHeight + subjectGap;
  }

  const width = Math.max(1000, 60 + (Math.max(0, ...Array.from(depth.values())) + 1) * colWidth + 60);
  const height = yOffset + 40;
  return { positioned, width, height, byId };
}

// ─── status → color token ────────────────────────────────────────────────────

const STATUS_COLOR: Record<ConceptStatus, string> = {
  mastered: "hsl(142 71% 45%)",
  learning: "hsl(217 91% 60%)",
  needs_revision: "hsl(38 92% 50%)",
  weak: "hsl(0 84% 60%)",
  not_started: "hsl(215 20% 65%)",
};
const STATUS_LABEL: Record<ConceptStatus, string> = {
  mastered: "Mastered",
  learning: "Learning",
  needs_revision: "Needs revision",
  weak: "Weak",
  not_started: "Not started",
};

function statusOf(mastery: Record<string, MasteryRow>, id: string): ConceptStatus {
  return (mastery[id]?.status as ConceptStatus) ?? "not_started";
}

// ─── main page ───────────────────────────────────────────────────────────────

function LearningMapPage() {
  const qc = useQueryClient();
  const load = useServerFn(getLearningGraph);
  const recompute = useServerFn(recomputeMastery);

  const { data, isLoading } = useQuery({
    queryKey: ["learning-graph"],
    queryFn: () => load(),
    staleTime: 60_000,
  });

  const recomputeMut = useMutation({
    mutationFn: () => recompute(),
    onSuccess: (r) => {
      toast.success(`Learning Map refreshed (${r.updated} concept${r.updated === 1 ? "" : "s"} updated).`);
      qc.invalidateQueries({ queryKey: ["learning-graph"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const svgRef = useRef<SVGSVGElement | null>(null);

  const filtered = useMemo(() => {
    if (!data) return { concepts: [] as ConceptNode[], edges: [] as ConceptEdge[] };
    let cs = data.concepts;
    if (subjectFilter) cs = cs.filter((c) => c.subject === subjectFilter);
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      cs = cs.filter((c) => c.title.toLowerCase().includes(q) || (c.chapter ?? "").toLowerCase().includes(q));
    }
    const keep = new Set(cs.map((c) => c.id));
    return { concepts: cs, edges: data.edges.filter((e) => keep.has(e.from_concept) && keep.has(e.to_concept)) };
  }, [data, query, subjectFilter]);

  const { positioned, width, height } = useMemo(
    () => layoutGraph(filtered.concepts, filtered.edges),
    [filtered],
  );
  const nodeById = useMemo(() => new Map(positioned.map((n) => [n.id, n])), [positioned]);

  const selected = selectedId ? nodeById.get(selectedId) ?? data?.concepts.find((c) => c.id === selectedId) : null;
  const selectedMastery = selected ? data?.mastery[selected.id] : undefined;

  // path highlight — nodes reachable via prereqs to/from selected
  const highlightNodes = useMemo(() => {
    if (!selected || !data) return new Set<string>();
    const set = new Set<string>([selected.id]);
    const prereq = data.edges.filter((e) => e.relation === "prerequisite");
    const walk = (id: string, dir: "up" | "down") => {
      const next = prereq.filter((e) => (dir === "up" ? e.to_concept === id : e.from_concept === id))
        .map((e) => dir === "up" ? e.from_concept : e.to_concept);
      for (const n of next) if (!set.has(n)) { set.add(n); walk(n, dir); }
    };
    walk(selected.id, "up"); walk(selected.id, "down");
    return set;
  }, [selected, data]);

  const stats = useMemo(() => {
    if (!data) return null;
    const total = data.concepts.length;
    let mastered = 0, weak = 0, notStarted = 0;
    for (const c of data.concepts) {
      const s = statusOf(data.mastery, c.id);
      if (s === "mastered") mastered++;
      else if (s === "weak") weak++;
      else if (s === "not_started") notStarted++;
    }
    return { total, mastered, weak, notStarted };
  }, [data]);

  // keyboard: escape clears selection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSelectedId(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const subjects = useMemo(() => Array.from(new Set(data?.concepts.map((c) => c.subject) ?? [])).sort(), [data]);

  return (
    <AppShell>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
        {/* header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Network className="size-6 text-brand" aria-hidden />
              AI Learning Map
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              Your personal knowledge graph. Colors reflect mastery from your quizzes, flashcards and study activity — no manual tracking.
            </p>
          </div>
          <Button
            onClick={() => recomputeMut.mutate()}
            disabled={recomputeMut.isPending}
            variant="secondary"
            className="gap-2"
          >
            <RefreshCw className={`size-4 ${recomputeMut.isPending ? "animate-spin" : ""}`} aria-hidden />
            {recomputeMut.isPending ? "Refreshing…" : "Refresh mastery"}
          </Button>
        </div>

        {/* stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatChip icon={<Network className="size-4" />} label="Concepts" value={stats.total} />
            <StatChip icon={<Trophy className="size-4" />} label="Mastered" value={stats.mastered} tint={STATUS_COLOR.mastered} />
            <StatChip icon={<Target className="size-4" />} label="Weak" value={stats.weak} tint={STATUS_COLOR.weak} />
            <StatChip icon={<Sparkles className="size-4" />} label="Not started" value={stats.notStarted} tint={STATUS_COLOR.not_started} />
          </div>
        )}

        {/* toolbar */}
        <Card className="p-3 flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" aria-hidden />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search concepts…"
              className="pl-8"
              aria-label="Search concepts"
            />
          </div>
          <div className="flex flex-wrap gap-1">
            <FilterChip active={!subjectFilter} onClick={() => setSubjectFilter(null)}>All</FilterChip>
            {subjects.map((s) => (
              <FilterChip key={s} active={subjectFilter === s} onClick={() => setSubjectFilter(s)}>{s}</FilterChip>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-1">
            <Button size="icon" variant="ghost" onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))} aria-label="Zoom out"><ZoomOut className="size-4" /></Button>
            <span className="text-xs tabular-nums w-10 text-center text-muted-foreground">{Math.round(zoom * 100)}%</span>
            <Button size="icon" variant="ghost" onClick={() => setZoom((z) => Math.min(2, z + 0.1))} aria-label="Zoom in"><ZoomIn className="size-4" /></Button>
            <Button size="icon" variant="ghost" onClick={() => setZoom(1)} aria-label="Reset zoom"><Maximize2 className="size-4" /></Button>
          </div>
        </Card>

        {/* legend */}
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground" role="list" aria-label="Mastery legend">
          {(Object.keys(STATUS_COLOR) as ConceptStatus[]).map((k) => (
            <div key={k} role="listitem" className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full" style={{ background: STATUS_COLOR[k] }} aria-hidden />
              {STATUS_LABEL[k]}
            </div>
          ))}
        </div>

        {/* graph + panel */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_320px] gap-4">
          <Card className="p-0 overflow-hidden bg-card">
            {isLoading ? (
              <div className="p-8"><LoadingState label="Loading your Learning Map…" /></div>
            ) : positioned.length === 0 ? (
              <div className="p-8">
                <EmptyState title="No matching concepts" description="Adjust your search or subject filter." />
              </div>
            ) : (
              <div className="overflow-auto max-h-[70vh] motion-reduce:scroll-auto">
                <svg
                  ref={svgRef}
                  role="img"
                  aria-label="Concept graph"
                  width={width * zoom}
                  height={height * zoom}
                  viewBox={`0 0 ${width} ${height}`}
                  className="block bg-gradient-to-br from-transparent to-muted/30"
                >
                  <defs>
                    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M0,0 L10,5 L0,10 z" fill="currentColor" className="text-muted-foreground" />
                    </marker>
                  </defs>
                  {/* edges */}
                  <g>
                    {filtered.edges.map((e, i) => {
                      const a = nodeById.get(e.from_concept);
                      const b = nodeById.get(e.to_concept);
                      if (!a || !b) return null;
                      const dim = selected && !(highlightNodes.has(a.id) && highlightNodes.has(b.id));
                      const isPrereq = e.relation === "prerequisite";
                      return (
                        <line
                          key={i}
                          x1={a.x + 90} y1={a.y + 22}
                          x2={b.x} y2={b.y + 22}
                          stroke="currentColor"
                          strokeWidth={dim ? 0.6 : (isPrereq ? 1.3 : 0.9)}
                          strokeDasharray={isPrereq ? undefined : "4 3"}
                          className={dim ? "text-muted-foreground/30" : "text-muted-foreground"}
                          markerEnd={isPrereq ? "url(#arrow)" : undefined}
                        />
                      );
                    })}
                  </g>
                  {/* nodes */}
                  <g>
                    {positioned.map((n) => {
                      const s = statusOf(data!.mastery, n.id);
                      const color = STATUS_COLOR[s];
                      const dim = !!selected && !highlightNodes.has(n.id);
                      const isSel = selectedId === n.id;
                      return (
                        <g
                          key={n.id}
                          transform={`translate(${n.x}, ${n.y})`}
                          className="cursor-pointer focus:outline-none"
                          onClick={() => setSelectedId(isSel ? null : n.id)}
                          tabIndex={0}
                          role="button"
                          aria-label={`${n.title} — ${STATUS_LABEL[s]}`}
                          onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSelectedId(isSel ? null : n.id); } }}
                          style={{ opacity: dim ? 0.35 : 1, transition: "opacity 200ms" }}
                        >
                          <rect
                            width={180} height={44} rx={10} ry={10}
                            fill="hsl(var(--card))"
                            stroke={color}
                            strokeWidth={isSel ? 2.5 : 1.5}
                          />
                          <circle cx={12} cy={22} r={5} fill={color} />
                          <text x={24} y={20} className="fill-foreground" style={{ fontSize: 12, fontWeight: 600 }}>
                            {n.title.length > 22 ? n.title.slice(0, 21) + "…" : n.title}
                          </text>
                          <text x={24} y={34} className="fill-muted-foreground" style={{ fontSize: 10 }}>
                            {n.subject}{n.chapter ? ` · ${n.chapter}` : ""}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>
            )}
          </Card>

          {/* side panel */}
          <div className="space-y-3">
            {selected ? (
              <ConceptDetail
                node={selected}
                mastery={selectedMastery}
                graph={data!}
              />
            ) : (
              <Card className="p-4 text-sm text-muted-foreground">
                <div className="font-semibold text-foreground mb-1">Tip</div>
                Tap any concept to see its prerequisites, dependents, and a suggested path. Press <kbd className="rounded bg-muted px-1">Esc</kbd> to clear.
              </Card>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

// ─── side panel ──────────────────────────────────────────────────────────────

function ConceptDetail({
  node, mastery, graph,
}: {
  node: ConceptNode;
  mastery: MasteryRow | undefined;
  graph: { concepts: ConceptNode[]; edges: ConceptEdge[]; mastery: Record<string, MasteryRow> };
}) {
  const status = statusOf(graph.mastery, node.id);
  const prereqEdges = graph.edges.filter((e) => e.relation === "prerequisite" && e.to_concept === node.id);
  const depEdges = graph.edges.filter((e) => e.relation === "prerequisite" && e.from_concept === node.id);
  const byId = new Map(graph.concepts.map((c) => [c.id, c]));

  const weakPrereqs = prereqEdges
    .map((e) => byId.get(e.from_concept))
    .filter((c): c is ConceptNode => !!c)
    .filter((c) => (graph.mastery[c.id]?.mastery ?? 0) < 0.6);

  const pct = Math.round((mastery?.mastery ?? 0) * 100);

  return (
    <Card className="p-4 space-y-3">
      <div>
        <Badge variant="outline" className="mb-2">{node.subject}{node.chapter ? ` · ${node.chapter}` : ""}</Badge>
        <h2 className="text-lg font-bold leading-tight">{node.title}</h2>
        {node.description && <p className="text-sm text-muted-foreground mt-1">{node.description}</p>}
      </div>

      <div className="flex items-center gap-2">
        <span className="inline-block size-2.5 rounded-full" style={{ background: STATUS_COLOR[status] }} aria-hidden />
        <span className="text-sm font-medium">{STATUS_LABEL[status]}</span>
        <span className="text-xs text-muted-foreground ml-auto tabular-nums">Mastery {pct}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden>
        <div className="h-full transition-all" style={{ width: `${pct}%`, background: STATUS_COLOR[status] }} />
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <MiniStat icon={<Target className="size-3.5" />} label="Difficulty" value={`${node.difficulty}/5`} />
        <MiniStat icon={<Sparkles className="size-3.5" />} label="Exam wt." value={`${node.exam_weight}/5`} />
        <MiniStat icon={<Clock className="size-3.5" />} label="Est." value={`${node.est_minutes}m`} />
      </div>

      {weakPrereqs.length > 0 && (
        <div className="rounded-lg border border-warning/30 bg-warning/5 p-3">
          <div className="text-xs font-semibold text-warning-foreground mb-1">Learning blocker</div>
          <p className="text-xs text-muted-foreground mb-2">
            You may struggle with <span className="font-medium text-foreground">{node.title}</span> until these are stronger:
          </p>
          <ul className="text-xs space-y-1">
            {weakPrereqs.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2">
                <span>{p.title}</span>
                <span className="text-muted-foreground tabular-nums">{Math.round((graph.mastery[p.id]?.mastery ?? 0) * 100)}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {prereqEdges.length > 0 && (
        <NodeList title="Prerequisites" ids={prereqEdges.map((e) => e.from_concept)} byId={byId} mastery={graph.mastery} />
      )}
      {depEdges.length > 0 && (
        <NodeList title="Unlocks" ids={depEdges.map((e) => e.to_concept)} byId={byId} mastery={graph.mastery} />
      )}
    </Card>
  );
}

function NodeList({
  title, ids, byId, mastery,
}: { title: string; ids: string[]; byId: Map<string, ConceptNode>; mastery: Record<string, MasteryRow> }) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{title}</div>
      <ul className="text-sm space-y-1">
        {ids.map((id) => {
          const n = byId.get(id); if (!n) return null;
          const s = statusOf(mastery, id);
          return (
            <li key={id} className="flex items-center gap-2">
              <span className="inline-block size-2 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden />
              <span className="flex-1 truncate">{n.title}</span>
              <span className="text-xs text-muted-foreground">{n.subject}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── little components ──────────────────────────────────────────────────────

function StatChip({ icon, label, value, tint }: { icon: React.ReactNode; label: string; value: number; tint?: string }) {
  return (
    <Card className="p-3 flex items-center gap-3">
      <div className="size-9 rounded-lg flex items-center justify-center" style={{ background: tint ? `${tint}22` : "hsl(var(--muted))", color: tint }}>
        {icon}
      </div>
      <div>
        <div className="text-xl font-bold tabular-nums">{value}</div>
        <div className="text-xs text-muted-foreground">{label}</div>
      </div>
    </Card>
  );
}

function MiniStat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-md bg-muted/40 p-2">
      <div className="flex items-center justify-center gap-1 text-muted-foreground">{icon}</div>
      <div className="text-sm font-semibold mt-0.5">{value}</div>
      <div className="text-[10px] uppercase tracking-wide text-muted-foreground">{label}</div>
    </div>
  );
}

function FilterChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`text-xs px-2.5 py-1 rounded-full border transition ${
        active
          ? "bg-brand text-brand-foreground border-brand"
          : "bg-transparent border-border text-muted-foreground hover:text-foreground hover:border-foreground/30"
      }`}
    >
      {children}
    </button>
  );
}
