import { useMemo, useRef, useEffect, useState } from "react";
import type { NotebookIndex } from "./derive";
import { buildNotebookGraph } from "./derive";

/**
 * Lightweight SVG force-ish layout for the notebook graph. Deterministic:
 * positions come from a radial polar layout so the same inputs render the
 * same picture (no simulation frames). Pans + zooms with pointer.
 */
export function KnowledgeGraphView({
  idx,
  onOpenConcept,
}: {
  idx: NotebookIndex;
  onOpenConcept: (id: string) => void;
}) {
  const graph = useMemo(() => buildNotebookGraph(idx), [idx]);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [transform, setTransform] = useState({ x: 0, y: 0, k: 1 });
  const drag = useRef<{ x: number; y: number } | null>(null);

  const width = 900, height = 560;
  const cx = width / 2, cy = height / 2;

  const positions = useMemo(() => {
    const map = new Map<string, { x: number; y: number }>();
    const subjects = graph.nodes.filter((n) => n.kind === "subject");
    const chapters = graph.nodes.filter((n) => n.kind === "chapter");
    const concepts = graph.nodes.filter((n) => n.kind === "concept");
    subjects.forEach((s, i) => {
      const a = (i / Math.max(1, subjects.length)) * Math.PI * 2;
      map.set(s.id, { x: cx + Math.cos(a) * 80, y: cy + Math.sin(a) * 60 });
    });
    // chapters around their subject
    const subjById = new Map(subjects.map((s) => [s.id, s]));
    const chaptersBySub = new Map<string, typeof chapters>();
    for (const c of chapters) {
      const subjId = (c.id.split("::")[0]);
      if (!chaptersBySub.has(subjId)) chaptersBySub.set(subjId, []);
      chaptersBySub.get(subjId)!.push(c);
    }
    for (const [subjId, list] of chaptersBySub) {
      const s = subjById.get(subjId);
      const anchor = s ? map.get(s.id)! : { x: cx, y: cy };
      list.forEach((c, i) => {
        const a = (i / list.length) * Math.PI * 2;
        map.set(c.id, { x: anchor.x + Math.cos(a) * 100, y: anchor.y + Math.sin(a) * 90 });
      });
    }
    // concepts around chapter
    const chById = new Map(chapters.map((c) => [c.id, c]));
    const conceptsByChap = new Map<string, typeof concepts>();
    for (const c of concepts) {
      const chapId = c.id.split("::").slice(0, 2).join("::");
      if (!conceptsByChap.has(chapId)) conceptsByChap.set(chapId, []);
      conceptsByChap.get(chapId)!.push(c);
    }
    for (const [chapId, list] of conceptsByChap) {
      const ch = chById.get(chapId);
      const anchor = ch ? map.get(ch.id)! : { x: cx, y: cy };
      list.forEach((c, i) => {
        const a = (i / list.length) * Math.PI * 2 + 0.3;
        map.set(c.id, { x: anchor.x + Math.cos(a) * 70, y: anchor.y + Math.sin(a) * 60 });
      });
    }
    return map;
  }, [graph, cx, cy]);

  useEffect(() => {
    const el = svgRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setTransform((t) => ({ ...t, k: Math.max(0.4, Math.min(3, t.k * (e.deltaY > 0 ? 0.9 : 1.1))) }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  return (
    <div className="rounded-3xl border border-canvas-line bg-white overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-canvas-line/70">
        <div>
          <div className="text-sm font-semibold text-canvas-ink">Knowledge graph</div>
          <div className="text-[11px] text-canvas-ink/60">{graph.nodes.length} nodes · {graph.edges.length} edges · drag to pan · scroll to zoom</div>
        </div>
        <button
          onClick={() => setTransform({ x: 0, y: 0, k: 1 })}
          className="rounded-full border border-canvas-line px-3 py-1 text-xs text-canvas-ink hover:bg-canvas-cream/60"
        >
          Reset view
        </button>
      </div>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-[560px] cursor-grab active:cursor-grabbing bg-gradient-to-br from-emerald-50/30 to-white"
        onPointerDown={(e) => { drag.current = { x: e.clientX - transform.x, y: e.clientY - transform.y }; }}
        onPointerMove={(e) => { if (drag.current) setTransform((t) => ({ ...t, x: e.clientX - drag.current!.x, y: e.clientY - drag.current!.y })); }}
        onPointerUp={() => { drag.current = null; }}
        onPointerLeave={() => { drag.current = null; }}
      >
        <g transform={`translate(${transform.x} ${transform.y}) scale(${transform.k})`}>
          {graph.edges.map((e, i) => {
            const a = positions.get(e.from); const b = positions.get(e.to);
            if (!a || !b) return null;
            return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={e.kind === "appears_in" ? "#a7f3d0" : "#e5e7eb"} strokeWidth={e.kind === "appears_in" ? 1.5 : 0.8} />;
          })}
          {graph.nodes.map((n) => {
            const p = positions.get(n.id); if (!p) return null;
            const style = n.kind === "subject"
              ? { r: 10, fill: "#059669", ink: "#064e3b", size: 11 }
              : n.kind === "chapter"
              ? { r: 7, fill: "#0284c7", ink: "#0c4a6e", size: 10 }
              : { r: 4.5, fill: "#7c3aed", ink: "#3b0764", size: 9 };
            return (
              <g key={n.id} className="cursor-pointer" onClick={() => n.kind === "concept" && onOpenConcept(n.id)}>
                <circle cx={p.x} cy={p.y} r={style.r} fill={style.fill} opacity={0.9} />
                <text x={p.x + style.r + 3} y={p.y + 3} fontSize={style.size} fill={style.ink} style={{ pointerEvents: "none" }}>{n.title}</text>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}
