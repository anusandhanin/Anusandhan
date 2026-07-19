import { useEffect, useMemo, useRef, useState } from "react";
import type { KnowledgeGraph, GraphNode } from "./types";
import { layoutGraph } from "./layout";
import { STATE_COLOR, nodeRadius } from "./node-visuals";

/**
 * SVG-based interactive canvas with pan + zoom.
 * Rendering-only: state (focus/expand/search) lives in useGraph.
 * Kept lightweight to hold 60 FPS even on medium graphs.
 */
export interface GraphCanvasProps {
  graph: KnowledgeGraph;
  visibleNodeIds: Set<string>;
  expanded: Set<string>;
  focusId: string | null;
  onToggle: (id: string) => void;
  onSelect: (node: GraphNode | null) => void;
  selectedId: string | null;
  highlightIds?: Set<string>;
}

export function GraphCanvas({
  graph,
  visibleNodeIds,
  expanded,
  focusId,
  onToggle,
  onSelect,
  selectedId,
  highlightIds,
}: GraphCanvasProps) {
  const layout = useMemo(
    () => layoutGraph(graph, visibleNodeIds),
    [graph, visibleNodeIds],
  );
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState<{ x: number; y: number } | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);

  useEffect(() => {
    // Re-center when focus changes.
    if (!focusId) return;
    const p = layout.positions.get(focusId);
    if (!p || !svgRef.current) return;
    const box = svgRef.current.getBoundingClientRect();
    setPan({ x: box.width / 2 - p.x * zoom, y: box.height / 2 - p.y * zoom });
  }, [focusId, layout, zoom]);

  const onWheel: React.WheelEventHandler<SVGSVGElement> = (e) => {
    if (!e.ctrlKey && !e.metaKey && Math.abs(e.deltaY) < 30) return;
    e.preventDefault();
    setZoom((z) => Math.min(2.4, Math.max(0.4, z - e.deltaY * 0.0015)));
  };

  const onMouseDown: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if ((e.target as SVGElement).tagName === "svg" || (e.target as SVGElement).tagName === "g") {
      setDragging({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    }
  };
  const onMouseMove: React.MouseEventHandler<SVGSVGElement> = (e) => {
    if (!dragging) return;
    setPan({ x: e.clientX - dragging.x, y: e.clientY - dragging.y });
  };
  const onMouseUp = () => setDragging(null);

  const hoverNode = hoverId ? graph.byId.get(hoverId) : null;
  const hoverPos = hoverId ? layout.positions.get(hoverId) : null;

  return (
    <div className="relative rounded-2xl border border-border/60 bg-gradient-to-b from-background to-muted/40 overflow-hidden">
      <div className="absolute top-3 right-3 z-10 flex items-center gap-1 rounded-full border border-border/60 bg-background/80 backdrop-blur px-1 py-1 shadow-sm text-xs">
        <button
          onClick={() => setZoom((z) => Math.max(0.4, z - 0.15))}
          className="h-6 w-6 rounded-full hover:bg-muted"
          aria-label="Zoom out"
        >−</button>
        <span className="tabular-nums w-10 text-center text-muted-foreground">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(2.4, z + 0.15))}
          className="h-6 w-6 rounded-full hover:bg-muted"
          aria-label="Zoom in"
        >+</button>
        <button
          onClick={() => { setZoom(1); setPan({ x: 0, y: 0 }); }}
          className="ml-1 px-2 h-6 rounded-full hover:bg-muted text-muted-foreground"
        >
          Reset
        </button>
      </div>

      <svg
        ref={svgRef}
        className="w-full h-[520px] cursor-grab active:cursor-grabbing select-none"
        onWheel={onWheel}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseUp}
      >
        <g transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Edges */}
          {graph.edges.map((e) => {
            const a = layout.positions.get(e.from);
            const b = layout.positions.get(e.to);
            if (!a || !b) return null;
            const dim = highlightIds && !(highlightIds.has(e.from) && highlightIds.has(e.to));
            const midX = (a.x + b.x) / 2;
            return (
              <path
                key={`${e.from}->${e.to}`}
                d={`M ${a.x} ${a.y} C ${midX} ${a.y}, ${midX} ${b.y}, ${b.x} ${b.y}`}
                fill="none"
                stroke="currentColor"
                className={dim ? "text-border/30" : "text-border"}
                strokeWidth={1.1}
              />
            );
          })}
          {/* Nodes */}
          {[...layout.positions.values()].map((p) => {
            const n = graph.byId.get(p.id);
            if (!n) return null;
            const color = STATE_COLOR[n.state];
            const r = nodeRadius(n.kind);
            const dim = highlightIds && !highlightIds.has(n.id);
            const isSel = selectedId === n.id;
            const kids = graph.children.get(n.id) ?? [];
            const canToggle = kids.length > 0;
            return (
              <g
                key={n.id}
                transform={`translate(${p.x}, ${p.y})`}
                className="cursor-pointer"
                onMouseEnter={() => setHoverId(n.id)}
                onMouseLeave={() => setHoverId((h) => (h === n.id ? null : h))}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect(n);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (canToggle) onToggle(n.id);
                }}
                style={{ opacity: dim ? 0.35 : 1 }}
              >
                <circle
                  r={r + (isSel ? 4 : 0)}
                  fill={color.fill}
                  stroke={color.stroke}
                  strokeWidth={isSel ? 2.5 : 1.5}
                />
                {canToggle && (
                  <circle
                    r={3}
                    cx={r + 4}
                    cy={-r + 4}
                    className={expanded.has(n.id) ? "fill-primary" : "fill-muted-foreground/60"}
                  />
                )}
                <text
                  x={r + 8}
                  y={4}
                  className="fill-foreground text-[11px]"
                  style={{ pointerEvents: "none" }}
                >
                  {truncate(n.label, n.kind === "subject" ? 28 : 22)}
                </text>
                <text
                  x={r + 8}
                  y={17}
                  className="fill-muted-foreground text-[10px]"
                  style={{ pointerEvents: "none" }}
                >
                  {n.mastery}% · {color.label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>

      {hoverNode && hoverPos && (
        <div
          className="pointer-events-none absolute z-20"
          style={{
            left: Math.min(
              (svgRef.current?.getBoundingClientRect().width ?? 400) - 280,
              Math.max(8, hoverPos.x * zoom + pan.x + 16),
            ),
            top: Math.max(8, hoverPos.y * zoom + pan.y - 40),
          }}
        >
          <MiniPeek node={hoverNode} />
        </div>
      )}
    </div>
  );
}

function MiniPeek({ node }: { node: GraphNode }) {
  const color = STATE_COLOR[node.state];
  return (
    <div className="rounded-lg border border-border/60 bg-popover shadow-md px-3 py-2 text-xs">
      <div className="flex items-center gap-1.5">
        <span className={`h-1.5 w-1.5 rounded-full ${color.dot}`} />
        <span className="font-medium text-foreground">{node.label}</span>
      </div>
      <div className="text-muted-foreground mt-0.5">
        {node.mastery}% · {node.counters.questions} Qs · {node.counters.flashcards} FC
      </div>
    </div>
  );
}

function truncate(s: string, n: number): string {
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
}
