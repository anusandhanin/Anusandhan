import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search, RefreshCw, ZoomIn, ZoomOut, Maximize2, Network,
  Sparkles, Target, Clock, Trophy, AlertTriangle, TrendingUp,
  BookOpen, GraduationCap, Zap, Brain, Route as RouteIcon,
} from "lucide-react";
import { AppShell } from "@/components/site/app-shell";
import { PageCanvas } from "@/components/canvas";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { LoadingState, EmptyState } from "@/components/ui/state";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  getLearningGraph, recomputeMastery, getConceptExplanation,
  getRootBlockers, getLearningInsights,
  type ConceptNode, type ConceptEdge, type ConceptStatus, type MasteryRow,
  type ExamWeightRow, type ConceptExplanation, type RootBlocker,
  type LearningInsights,
} from "@/lib/learning-map.functions";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/learning-map")({
  head: () => ({
    meta: [
      { title: "Learning Map — Anusandhan" },
      { name: "description", content: "Your personal knowledge graph. See how every concept connects, what's mastered, and what to study next." },
      { property: "og:title", content: "Learning Map — Anusandhan" },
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

// ─── goals & exams ──────────────────────────────────────────────────────────

type Goal = "exam" | "fastest" | "deep" | "interview" | "school" | "competitive" | "custom";
type ExamSlug = "none" | "jee_main" | "neet" | "boards";

const GOAL_META: Record<Goal, { label: string; hint: string; icon: React.ReactNode }> = {
  exam:        { label: "Exam preparation",   hint: "Prioritize high-weight, frequently-tested concepts.", icon: <GraduationCap className="size-3.5" /> },
  fastest:     { label: "Fastest revision",   hint: "Surface concepts closest to mastery first.",           icon: <Zap className="size-3.5" /> },
  deep:        { label: "Deep understanding", hint: "Follow prerequisite depth — foundations first.",       icon: <Brain className="size-3.5" /> },
  interview:   { label: "Interview prep",     hint: "Weight high-importance conceptual topics.",            icon: <Sparkles className="size-3.5" /> },
  school:      { label: "School curriculum",  hint: "Chapter order, board weighting.",                      icon: <BookOpen className="size-3.5" /> },
  competitive: { label: "Competitive exam",   hint: "Boost weak weighted topics with many downstreams.",    icon: <Trophy className="size-3.5" /> },
  custom:      { label: "Custom",             hint: "Balanced across all signals.",                         icon: <RouteIcon className="size-3.5" /> },
};

const EXAMS: { value: ExamSlug; label: string }[] = [
  { value: "none",     label: "No exam overlay" },
  { value: "jee_main", label: "JEE Main" },
  { value: "neet",     label: "NEET" },
  { value: "boards",   label: "Boards" },
];

// Rank a concept by goal. Higher = higher priority for the current goal.
function priorityFor(
  c: ConceptNode,
  mastery: MasteryRow | undefined,
  goal: Goal,
  exam: ExamSlug,
  ew: Record<string, Record<string, ExamWeightRow>>,
): number {
  const m = mastery?.mastery ?? 0;
  const weight = exam !== "none"
    ? (ew[c.id]?.[exam]?.weight ?? c.exam_weight)
    : c.exam_weight;
  const gap = 1 - m;
  switch (goal) {
    case "exam":        return weight * 2 + gap * 3 + c.importance;
    case "fastest":     return (m > 0.4 && m < 0.85 ? 5 : 0) + gap * 2 - c.difficulty * 0.4;
    case "deep":        return c.importance * 2 + (1 - c.difficulty / 5) + gap;
    case "interview":   return c.importance * 2 + (1 - c.difficulty / 5) * 1.5 + gap;
    case "school":      return weight + c.importance;
    case "competitive": return weight * 2 + gap * 2.5 + c.importance * 0.5;
    case "custom":      return weight + c.importance + gap;
  }
}

// ─── layout: layered by longest-prereq-depth ────────────────────────────────

type PositionedNode = ConceptNode & { x: number; y: number; depth: number };

function layoutGraph(concepts: ConceptNode[], edges: ConceptEdge[]) {
  const prereqEdges = edges.filter((e) => e.relation === "prerequisite");
  const byId = new Map(concepts.map((c) => [c.id, c]));
  const incoming = new Map<string, string[]>();
  for (const c of concepts) incoming.set(c.id, []);
  for (const e of prereqEdges) incoming.get(e.to_concept)?.push(e.from_concept);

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

  const subjects = Array.from(new Set(concepts.map((c) => c.subject))).sort();
  const colWidth = 220, rowHeight = 90, subjectGap = 60;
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
      const col = (byDepth.get(d) ?? []).slice().sort((a, b) =>
        (a.chapter ?? "").localeCompare(b.chapter ?? "") || a.title.localeCompare(b.title));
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
  const loadInsights = useServerFn(getLearningInsights);
  const loadBlockers = useServerFn(getRootBlockers);

  const { data, isLoading } = useQuery({
    queryKey: ["learning-graph"],
    queryFn: () => load(),
    staleTime: 60_000,
  });
  const { data: insights } = useQuery<LearningInsights>({
    queryKey: ["learning-insights"], queryFn: () => loadInsights(), staleTime: 60_000,
  });
  const { data: blockers } = useQuery<RootBlocker[]>({
    queryKey: ["learning-blockers"], queryFn: () => loadBlockers(), staleTime: 60_000,
  });

  const recomputeMut = useMutation({
    mutationFn: () => recompute(),
    onSuccess: (r) => {
      toast.success(`Learning Map refreshed (${r.updated} concept${r.updated === 1 ? "" : "s"} updated).`);
      qc.invalidateQueries({ queryKey: ["learning-graph"] });
      qc.invalidateQueries({ queryKey: ["learning-insights"] });
      qc.invalidateQueries({ queryKey: ["learning-blockers"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedSlug, setSelectedSlug] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [goal, setGoal] = useState<Goal>("custom");
  const [exam, setExam] = useState<ExamSlug>("none");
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

  // Priority ranking by current goal/exam
  const priorityRank = useMemo(() => {
    if (!data) return new Map<string, number>();
    const scored = data.concepts.map((c) => ({
      id: c.id,
      score: priorityFor(c, data.mastery[c.id], goal, exam, data.examWeights),
    }));
    scored.sort((a, b) => b.score - a.score);
    const rank = new Map<string, number>();
    scored.forEach((s, i) => rank.set(s.id, i));
    return rank;
  }, [data, goal, exam]);

  // Top 5 for current goal — the "path"
  const topPath = useMemo(() => {
    if (!data) return [] as ConceptNode[];
    return data.concepts
      .filter((c) => (data.mastery[c.id]?.status ?? "not_started") !== "mastered")
      .slice()
      .sort((a, b) => (priorityRank.get(a.id) ?? 0) - (priorityRank.get(b.id) ?? 0))
      .slice(0, 5);
  }, [data, priorityRank]);

  const selected = selectedId ? nodeById.get(selectedId) ?? data?.concepts.find((c) => c.id === selectedId) : null;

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

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { setSelectedId(null); setSelectedSlug(null); } };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const subjects = useMemo(() => Array.from(new Set(data?.concepts.map((c) => c.subject) ?? [])).sort(), [data]);

  return (
    <AppShell>
      <PageCanvas>
      <div className="max-w-7xl mx-auto p-4 sm:p-6 space-y-5">
        {/* header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight flex items-center gap-2">
              <Network className="size-6 text-brand" aria-hidden />
              Learning Map
            </h1>
            <p className="text-sm text-muted-foreground mt-1 max-w-2xl">
              Every recommendation is evidence-based. Choose a goal to reorder the path — mastery updates from quizzes, flashcards, Raman chats, notes, and study sessions.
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

        {/* insights strip */}
        {insights && (
          <InsightsStrip insights={insights} />
        )}

        {/* stats */}
        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <StatChip icon={<Network className="size-4" />} label="Concepts" value={stats.total} />
            <StatChip icon={<Trophy className="size-4" />} label="Mastered" value={stats.mastered} tint={STATUS_COLOR.mastered} />
            <StatChip icon={<Target className="size-4" />} label="Weak" value={stats.weak} tint={STATUS_COLOR.weak} />
            <StatChip icon={<Sparkles className="size-4" />} label="Not started" value={stats.notStarted} tint={STATUS_COLOR.not_started} />
          </div>
        )}

        {/* root blockers banner */}
        {blockers && blockers.length > 0 && (
          <Card className="p-4 border-warning/40 bg-warning/5">
            <div className="flex items-start gap-3">
              <div className="rounded-lg p-2 bg-warning/15 text-warning-foreground">
                <AlertTriangle className="size-4" aria-hidden />
              </div>
              <div className="flex-1 min-w-0">
                <div className="text-sm font-semibold">Root-cause blockers detected</div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  These prerequisite concepts are quietly holding back several weak topics. Fix one to unblock many.
                </p>
                <ul className="mt-2 grid sm:grid-cols-2 gap-1.5">
                  {blockers.slice(0, 4).map((b) => (
                    <li key={b.concept_id}>
                      <button
                        onClick={() => { setSelectedId(b.concept_id); setSelectedSlug(b.slug); }}
                        className="w-full text-left rounded-md border border-warning/30 bg-background/60 hover:bg-background px-2 py-1.5 text-xs flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                      >
                        <span className="font-medium truncate flex-1">{b.title}</span>
                        <span className="tabular-nums text-muted-foreground">{Math.round(b.mastery * 100)}%</span>
                        <Badge variant="outline" className="text-[10px] py-0 px-1.5">blocks {b.blocks}</Badge>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Card>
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
          <div className="flex items-center gap-2 ml-auto">
            <Select value={goal} onValueChange={(v) => setGoal(v as Goal)}>
              <SelectTrigger className="w-[190px] h-9" aria-label="Learning goal"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(GOAL_META) as Goal[]).map((g) => (
                  <SelectItem key={g} value={g}>
                    <span className="inline-flex items-center gap-2">{GOAL_META[g].icon}{GOAL_META[g].label}</span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={exam} onValueChange={(v) => setExam(v as ExamSlug)}>
              <SelectTrigger className="w-[150px] h-9" aria-label="Exam overlay"><SelectValue /></SelectTrigger>
              <SelectContent>
                {EXAMS.map((e) => <SelectItem key={e.value} value={e.value}>{e.label}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button size="icon" variant="ghost" onClick={() => setZoom((z) => Math.max(0.4, z - 0.1))} aria-label="Zoom out"><ZoomOut className="size-4" /></Button>
            <span className="text-xs tabular-nums w-10 text-center text-muted-foreground">{Math.round(zoom * 100)}%</span>
            <Button size="icon" variant="ghost" onClick={() => setZoom((z) => Math.min(2, z + 0.1))} aria-label="Zoom in"><ZoomIn className="size-4" /></Button>
            <Button size="icon" variant="ghost" onClick={() => setZoom(1)} aria-label="Reset zoom"><Maximize2 className="size-4" /></Button>
          </div>
        </Card>

        {/* goal hint + suggested path */}
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="secondary" className="gap-1">{GOAL_META[goal].icon}{GOAL_META[goal].label}</Badge>
          <span>{GOAL_META[goal].hint}</span>
          {topPath.length > 0 && (
            <>
              <span className="text-muted-foreground/50">·</span>
              <span className="font-medium text-foreground">Suggested path:</span>
              <div className="flex flex-wrap items-center gap-1">
                {topPath.map((c, i) => (
                  <button
                    key={c.id}
                    onClick={() => { setSelectedId(c.id); setSelectedSlug(c.slug); }}
                    className="inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                  >
                    <span className="tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="truncate max-w-[140px]">{c.title}</span>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* legend */}
        <div className="flex flex-wrap gap-3 text-xs text-muted-foreground" role="list" aria-label="Mastery legend">
          {(Object.keys(STATUS_COLOR) as ConceptStatus[]).map((k) => (
            <div key={k} role="listitem" className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-full" style={{ background: STATUS_COLOR[k] }} aria-hidden />
              {STATUS_LABEL[k]}
            </div>
          ))}
          {exam !== "none" && (
            <div className="flex items-center gap-1.5" role="listitem">
              <span className="inline-block size-2.5 rounded-sm bg-brand" aria-hidden />
              High weight for {EXAMS.find((e) => e.value === exam)?.label}
            </div>
          )}
        </div>

        {/* graph + panel */}
        <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-4">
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
                  className="block"
                >
                  <defs>
                    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M0,0 L10,5 L0,10 z" fill="currentColor" className="text-muted-foreground" />
                    </marker>
                  </defs>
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
                  <g>
                    {positioned.map((n) => {
                      const s = statusOf(data!.mastery, n.id);
                      const color = STATUS_COLOR[s];
                      const dim = !!selected && !highlightNodes.has(n.id);
                      const isSel = selectedId === n.id;
                      const rank = priorityRank.get(n.id) ?? 999;
                      const isTop = rank < 5;
                      const w = exam !== "none" ? (data!.examWeights[n.id]?.[exam]?.weight ?? n.exam_weight) : null;
                      return (
                        <g
                          key={n.id}
                          transform={`translate(${n.x}, ${n.y})`}
                          className="cursor-pointer focus:outline-none"
                          onClick={() => { setSelectedId(isSel ? null : n.id); setSelectedSlug(isSel ? null : n.slug); }}
                          tabIndex={0}
                          role="button"
                          aria-label={`${n.title} — ${STATUS_LABEL[s]}${w ? `, exam weight ${w}` : ""}`}
                          onKeyDown={(ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); setSelectedId(isSel ? null : n.id); setSelectedSlug(isSel ? null : n.slug); } }}
                          style={{ opacity: dim ? 0.35 : 1, transition: "opacity 200ms" }}
                        >
                          <rect
                            width={180} height={44} rx={10} ry={10}
                            fill="hsl(var(--card))"
                            stroke={isTop ? "hsl(var(--brand))" : color}
                            strokeWidth={isSel ? 2.5 : isTop ? 2 : 1.5}
                          />
                          <circle cx={12} cy={22} r={5} fill={color} />
                          <text x={24} y={20} className="fill-foreground" style={{ fontSize: 12, fontWeight: 600 }}>
                            {n.title.length > 20 ? n.title.slice(0, 19) + "…" : n.title}
                          </text>
                          <text x={24} y={34} className="fill-muted-foreground" style={{ fontSize: 10 }}>
                            {n.subject}{n.chapter ? ` · ${n.chapter}` : ""}
                          </text>
                          {w && w >= 4 && (
                            <rect x={158} y={6} width={16} height={12} rx={3} fill="hsl(var(--brand))" />
                          )}
                          {w && w >= 4 && (
                            <text x={166} y={15} textAnchor="middle" className="fill-brand-foreground" style={{ fontSize: 9, fontWeight: 700 }}>
                              {w}
                            </text>
                          )}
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
            {selected && selectedSlug ? (
              <ConceptDetailPanel
                node={selected}
                slug={selectedSlug}
                graph={data!}
                exam={exam}
                onSelectSlug={(id, slug) => { setSelectedId(id); setSelectedSlug(slug); }}
              />
            ) : (
              <Card className="p-4 text-sm text-muted-foreground">
                <div className="font-semibold text-foreground mb-1">Tip</div>
                Tap any concept to see evidence for why it's recommended, a predicted path to mastery, and its recent history. Press <kbd className="rounded bg-muted px-1">Esc</kbd> to clear.
              </Card>
            )}
          </div>
        </div>
      </div>
          </PageCanvas>
    </AppShell>
  );
}

// ─── side panel with explanation query ───────────────────────────────────────

function ConceptDetailPanel({
  node, slug, graph, exam, onSelectSlug,
}: {
  node: ConceptNode; slug: string;
  graph: { concepts: ConceptNode[]; edges: ConceptEdge[]; mastery: Record<string, MasteryRow>; examWeights: Record<string, Record<string, ExamWeightRow>> };
  exam: ExamSlug;
  onSelectSlug: (id: string, slug: string) => void;
}) {
  const explain = useServerFn(getConceptExplanation);
  const { data: exp, isLoading } = useQuery<ConceptExplanation>({
    queryKey: ["concept-explanation", slug],
    queryFn: () => explain({ data: { slug } }),
    staleTime: 30_000,
  });

  const status = (exp?.status ?? statusOf(graph.mastery, node.id)) as ConceptStatus;
  const pct = Math.round(((exp?.mastery ?? graph.mastery[node.id]?.mastery ?? 0)) * 100);
  const byId = new Map(graph.concepts.map((c) => [c.id, c]));
  const w = exam !== "none" ? graph.examWeights[node.id]?.[exam] : null;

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
        <MiniStat icon={<Sparkles className="size-3.5" />} label={exam !== "none" ? `${exam.toUpperCase()} wt.` : "Exam wt."} value={`${w?.weight ?? node.exam_weight}/5`} />
        <MiniStat icon={<Clock className="size-3.5" />} label="Est." value={`${node.est_minutes}m`} />
      </div>

      {/* Evidence — why this recommendation */}
      <section>
        <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Recommended because</div>
        {isLoading ? (
          <div className="text-xs text-muted-foreground">Gathering evidence…</div>
        ) : exp && exp.evidence.length > 0 ? (
          <ul className="space-y-1 text-sm">
            {exp.evidence.map((e, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className="mt-1 inline-block size-1.5 rounded-full bg-brand shrink-0" aria-hidden />
                <span>{e.label}.</span>
              </li>
            ))}
          </ul>
        ) : (
          <div className="text-xs text-muted-foreground">No evidence yet — try a practice quiz first.</div>
        )}
      </section>

      {/* Prediction */}
      {exp && (
        <section className="rounded-lg border bg-muted/30 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-muted-foreground mb-1 flex items-center gap-1.5">
            <TrendingUp className="size-3.5" /> Prediction
          </div>
          <ul className="text-sm space-y-1">
            {exp.prediction.sessions_to_master > 0 && (
              <li>You're about <span className="font-semibold">{exp.prediction.sessions_to_master}</span> focused session{exp.prediction.sessions_to_master === 1 ? "" : "s"} away from mastery.</li>
            )}
            {exp.prediction.downstream_count > 0 && (
              <li>Mastering this is expected to unlock <span className="font-semibold">{exp.prediction.downstream_count}</span> downstream concept{exp.prediction.downstream_count === 1 ? "" : "s"}.</li>
            )}
            {exp.prediction.sessions_to_master === 0 && exp.mastery >= 0.85 && (
              <li>You've reached mastery here — keep it fresh with a quick review.</li>
            )}
          </ul>
        </section>
      )}

      {/* Weak prereqs */}
      {exp && exp.weak_prereqs.length > 0 && (
        <section className="rounded-lg border border-warning/30 bg-warning/5 p-3">
          <div className="text-xs font-semibold text-warning-foreground mb-1">Fix these first</div>
          <ul className="text-xs space-y-1">
            {exp.weak_prereqs.map((p) => (
              <li key={p.id}>
                <button
                  onClick={() => onSelectSlug(p.id, p.slug)}
                  className="w-full flex items-center justify-between gap-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded"
                >
                  <span className="text-left">{p.title}</span>
                  <span className="text-muted-foreground tabular-nums">{Math.round(p.mastery * 100)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Timeline */}
      {exp && exp.timeline.length > 0 && (
        <section>
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1.5">Recent activity</div>
          <ol className="space-y-1.5 border-l-2 border-border pl-3">
            {exp.timeline.slice(0, 6).map((t, i) => (
              <li key={i} className="relative text-xs">
                <span className="absolute -left-[15px] top-1 size-2 rounded-full bg-brand" aria-hidden />
                <div className="text-muted-foreground">{new Date(t.at).toLocaleDateString()}</div>
                <div className="text-foreground">{t.detail}</div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* Structural prereq + unlocks lists */}
      <PrereqUnlockLists node={node} graph={graph} byId={byId} onSelect={(id) => {
        const c = byId.get(id); if (c) onSelectSlug(id, c.slug);
      }} />
    </Card>
  );
}

function PrereqUnlockLists({
  node, graph, byId, onSelect,
}: {
  node: ConceptNode;
  graph: { edges: ConceptEdge[]; mastery: Record<string, MasteryRow> };
  byId: Map<string, ConceptNode>;
  onSelect: (id: string) => void;
}) {
  const prereqEdges = graph.edges.filter((e) => e.relation === "prerequisite" && e.to_concept === node.id);
  const depEdges = graph.edges.filter((e) => e.relation === "prerequisite" && e.from_concept === node.id);
  return (
    <>
      {prereqEdges.length > 0 && (
        <NodeList title="Prerequisites" ids={prereqEdges.map((e) => e.from_concept)} byId={byId} mastery={graph.mastery} onSelect={onSelect} />
      )}
      {depEdges.length > 0 && (
        <NodeList title="Unlocks" ids={depEdges.map((e) => e.to_concept)} byId={byId} mastery={graph.mastery} onSelect={onSelect} />
      )}
    </>
  );
}

function NodeList({
  title, ids, byId, mastery, onSelect,
}: {
  title: string; ids: string[];
  byId: Map<string, ConceptNode>;
  mastery: Record<string, MasteryRow>;
  onSelect: (id: string) => void;
}) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-1">{title}</div>
      <ul className="text-sm space-y-1">
        {ids.map((id) => {
          const n = byId.get(id); if (!n) return null;
          const s = statusOf(mastery, id);
          return (
            <li key={id}>
              <button
                onClick={() => onSelect(id)}
                className="w-full flex items-center gap-2 text-left rounded px-1 py-0.5 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span className="inline-block size-2 rounded-full" style={{ background: STATUS_COLOR[s] }} aria-hidden />
                <span className="flex-1 truncate">{n.title}</span>
                <span className="text-xs text-muted-foreground">{n.subject}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ─── insights strip ─────────────────────────────────────────────────────────

function InsightsStrip({ insights }: { insights: LearningInsights }) {
  const pct = Math.round((insights.overall_mastery ?? 0) * 100);
  const strong = insights.strongest_subject;
  const weak = insights.weakest_subject;
  return (
    <Card className="p-4">
      <div className="grid gap-3 md:grid-cols-[auto_1fr] items-start">
        <div className="flex items-center gap-3">
          <div className="size-12 rounded-full grid place-items-center bg-brand/10 text-brand">
            <Brain className="size-5" aria-hidden />
          </div>
          <div>
            <div className="text-2xl font-bold tabular-nums leading-none">{pct}%</div>
            <div className="text-xs text-muted-foreground">Overall mastery</div>
          </div>
        </div>
        <div className="grid gap-2">
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
            {strong && <span>✨ Strongest area: <span className="font-medium">{strong}</span></span>}
            {weak && weak !== strong && <span>🎯 Focus area: <span className="font-medium">{weak}</span></span>}
          </div>
          {insights.subjects.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {insights.subjects.map((s) => (
                <div key={s.subject} className="rounded-md border p-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium">{s.subject}</span>
                    <span className="tabular-nums text-muted-foreground">{Math.round(s.mastery * 100)}% · {s.mastered}/{s.total}</span>
                  </div>
                  <div className="mt-1 h-1 rounded-full bg-muted overflow-hidden" aria-hidden>
                    <div className="h-full bg-brand transition-all" style={{ width: `${Math.round(s.mastery * 100)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Card>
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
