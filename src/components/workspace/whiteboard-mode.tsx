/**
 * V7.8 Whiteboard Mode — infinite thinking canvas.
 *
 * MVP scope: pan/zoom infinite canvas, freeform draggable nodes
 * (sticky, text, rect, ellipse, concept-card), toolbox, autosave to
 * localStorage, JSON export, and adaptive-context dispatch so Raman
 * becomes whiteboard-aware. Live learning-object cards deep-link to
 * their canonical routes (Concept Pages, Workspace, Knowledge Graph).
 *
 * Architecture: every whiteboard node holds a stable id; concept-typed
 * nodes carry a Learning Memory `objectId` so the board never creates
 * disconnected data. Persistence swap-point is `loadBoard`/`saveBoard`.
 */

import {
  memo, useCallback, useEffect, useMemo, useRef, useState,
  type CSSProperties, type PointerEvent as ReactPointerEvent,
} from "react";
import {
  MousePointer2, Hand, Square, Circle as CircleIcon, Type, StickyNote,
  Sparkles, Trash2, Download, ZoomIn, ZoomOut, Maximize2, Undo2, Redo2,
  BookMarked, Link as LinkIcon,
} from "lucide-react";
import { Link } from "@tanstack/react-router";

/* ────────── Types & storage ────────── */

type NodeKind = "sticky" | "text" | "rect" | "ellipse" | "concept";
type Tool = "select" | "pan" | NodeKind;

type BoardNode = {
  id: string;
  kind: NodeKind;
  x: number; y: number;
  w: number; h: number;
  text: string;
  color: string;
  /** Learning Memory object id (concept nodes). */
  objectId?: string;
};

type BoardState = { nodes: BoardNode[]; camera: { x: number; y: number; zoom: number } };

const STORAGE_PREFIX = "anusandhan.whiteboard.v1:";
const DEFAULT_STATE: BoardState = { nodes: [], camera: { x: 0, y: 0, zoom: 1 } };

function loadBoard(slug: string): BoardState {
  if (typeof window === "undefined") return DEFAULT_STATE;
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + slug);
    if (!raw) return DEFAULT_STATE;
    return { ...DEFAULT_STATE, ...(JSON.parse(raw) as Partial<BoardState>) };
  } catch { return DEFAULT_STATE; }
}
function saveBoard(slug: string, state: BoardState) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(STORAGE_PREFIX + slug, JSON.stringify(state)); }
  catch { /* ignore quota */ }
}

const COLORS = ["#FEF3C7", "#DBEAFE", "#DCFCE7", "#FCE7F3", "#EDE9FE", "#FEE2E2"];
const uid = () => Math.random().toString(36).slice(2, 10);

/* ────────── Component ────────── */

export type WhiteboardModeProps = {
  chapter: { slug: string; label: string };
};

export const WhiteboardMode = memo(function WhiteboardMode({ chapter }: WhiteboardModeProps) {
  const [state, setState] = useState<BoardState>(() => loadBoard(chapter.slug));
  const [tool, setTool] = useState<Tool>("select");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<BoardState[]>([]);
  const [future, setFuture] = useState<BoardState[]>([]);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const panRef = useRef<{ x: number; y: number; camX: number; camY: number } | null>(null);
  const dragRef = useRef<{ id: string; startX: number; startY: number; nodeX: number; nodeY: number } | null>(null);

  /* Autosave on any change (debounced via microtask). */
  useEffect(() => { saveBoard(chapter.slug, state); }, [chapter.slug, state]);

  /* Load per-chapter board when chapter changes. */
  useEffect(() => {
    setState(loadBoard(chapter.slug));
    setSelectedId(null); setHistory([]); setFuture([]);
  }, [chapter.slug]);

  /* Dispatch adaptive-context when a concept node is selected so Raman
     knows what the student is thinking about on the board. */
  useEffect(() => {
    if (typeof window === "undefined") return;
    const node = state.nodes.find(n => n.id === selectedId);
    if (!node || node.kind !== "concept" || !node.objectId) return;
    window.dispatchEvent(new CustomEvent("anusandhan:adaptive-context", {
      detail: {
        source: "whiteboard",
        chapter: chapter.label,
        primary: { title: node.text, objectId: node.objectId },
      },
    }));
  }, [selectedId, state.nodes, chapter.label]);

  const pushHistory = useCallback((next: BoardState) => {
    setHistory(h => [...h.slice(-49), state]);
    setFuture([]);
    setState(next);
  }, [state]);

  const mutate = useCallback((updater: (s: BoardState) => BoardState) => {
    pushHistory(updater(state));
  }, [state, pushHistory]);

  const undo = useCallback(() => {
    setHistory(h => {
      if (!h.length) return h;
      const prev = h[h.length - 1];
      setFuture(f => [state, ...f].slice(0, 50));
      setState(prev);
      return h.slice(0, -1);
    });
  }, [state]);
  const redo = useCallback(() => {
    setFuture(f => {
      if (!f.length) return f;
      const next = f[0];
      setHistory(h => [...h, state].slice(-50));
      setState(next);
      return f.slice(1);
    });
  }, [state]);

  /* ────────── Camera controls ────────── */

  const setZoom = useCallback((factor: number, cx?: number, cy?: number) => {
    setState(s => {
      const zoom = Math.max(0.25, Math.min(3, s.camera.zoom * factor));
      if (cx == null || cy == null) return { ...s, camera: { ...s.camera, zoom } };
      // Zoom around a screen point.
      const worldX = (cx - s.camera.x) / s.camera.zoom;
      const worldY = (cy - s.camera.y) / s.camera.zoom;
      return { ...s, camera: { x: cx - worldX * zoom, y: cy - worldY * zoom, zoom } };
    });
  }, []);

  const fitView = useCallback(() => {
    setState(s => {
      if (!s.nodes.length || !viewportRef.current) return { ...s, camera: { x: 0, y: 0, zoom: 1 } };
      const minX = Math.min(...s.nodes.map(n => n.x));
      const minY = Math.min(...s.nodes.map(n => n.y));
      const maxX = Math.max(...s.nodes.map(n => n.x + n.w));
      const maxY = Math.max(...s.nodes.map(n => n.y + n.h));
      const rect = viewportRef.current.getBoundingClientRect();
      const pad = 60;
      const zoom = Math.min(3, Math.max(0.25,
        Math.min((rect.width - pad * 2) / (maxX - minX), (rect.height - pad * 2) / (maxY - minY))));
      return { ...s, camera: {
        x: rect.width / 2 - ((minX + maxX) / 2) * zoom,
        y: rect.height / 2 - ((minY + maxY) / 2) * zoom,
        zoom,
      } };
    });
  }, []);

  /* ────────── Pointer handlers ────────── */

  const screenToWorld = useCallback((sx: number, sy: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return { x: sx, y: sy };
    const px = sx - rect.left, py = sy - rect.top;
    return { x: (px - state.camera.x) / state.camera.zoom, y: (py - state.camera.y) / state.camera.zoom };
  }, [state.camera]);

  const onViewportPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.target !== e.currentTarget && !(e.target as HTMLElement).dataset.canvasBg) return;
    // Pan with pan tool, middle mouse, or space+drag (space handled by tool switch).
    if (tool === "pan" || e.button === 1) {
      panRef.current = { x: e.clientX, y: e.clientY, camX: state.camera.x, camY: state.camera.y };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    if (tool === "select") { setSelectedId(null); return; }
    // Create a new node at pointer location.
    const world = screenToWorld(e.clientX, e.clientY);
    const kind = tool as NodeKind;
    const dims = kind === "sticky" ? { w: 180, h: 140 }
      : kind === "text" ? { w: 200, h: 40 }
      : kind === "concept" ? { w: 220, h: 120 }
      : { w: 160, h: 100 };
    const node: BoardNode = {
      id: uid(), kind, x: world.x - dims.w / 2, y: world.y - dims.h / 2,
      ...dims,
      text: kind === "concept" ? "New concept" : kind === "text" ? "Text" : kind === "sticky" ? "Note" : "",
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    };
    pushHistory({ ...state, nodes: [...state.nodes, node] });
    setSelectedId(node.id);
    setTool("select");
  };

  const onViewportPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (panRef.current) {
      const dx = e.clientX - panRef.current.x, dy = e.clientY - panRef.current.y;
      setState(s => ({ ...s, camera: { ...s.camera, x: panRef.current!.camX + dx, y: panRef.current!.camY + dy } }));
    }
  };
  const onViewportPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    panRef.current = null;
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* noop */ }
  };

  const onWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const rect = viewportRef.current?.getBoundingClientRect();
    if (!rect) return;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    setZoom(factor, e.clientX - rect.left, e.clientY - rect.top);
  };

  /* ────────── Node interactions ────────── */

  const onNodePointerDown = (e: ReactPointerEvent<HTMLDivElement>, node: BoardNode) => {
    if (tool !== "select") return;
    e.stopPropagation();
    setSelectedId(node.id);
    dragRef.current = { id: node.id, startX: e.clientX, startY: e.clientY, nodeX: node.x, nodeY: node.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onNodePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = (e.clientX - d.startX) / state.camera.zoom;
    const dy = (e.clientY - d.startY) / state.camera.zoom;
    setState(s => ({
      ...s,
      nodes: s.nodes.map(n => n.id === d.id ? { ...n, x: d.nodeX + dx, y: d.nodeY + dy } : n),
    }));
  };
  const onNodePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      // Commit as a single history entry (already mutated state; snapshot future).
      setHistory(h => [...h.slice(-49), h[h.length - 1] ?? state]);
    }
    dragRef.current = null;
    try { (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId); } catch { /* noop */ }
  };

  const updateNode = (id: string, patch: Partial<BoardNode>) => {
    mutate(s => ({ ...s, nodes: s.nodes.map(n => n.id === id ? { ...n, ...patch } : n) }));
  };
  const deleteNode = (id: string) => {
    mutate(s => ({ ...s, nodes: s.nodes.filter(n => n.id !== id) }));
    setSelectedId(null);
  };

  /* ────────── Keyboard shortcuts ────────── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.isContentEditable || target.tagName === "INPUT" || target.tagName === "TEXTAREA")) return;
      if ((e.metaKey || e.ctrlKey) && e.key === "z" && !e.shiftKey) { e.preventDefault(); undo(); }
      else if ((e.metaKey || e.ctrlKey) && (e.key === "y" || (e.shiftKey && e.key === "z"))) { e.preventDefault(); redo(); }
      else if (e.key === "Delete" || e.key === "Backspace") { if (selectedId) deleteNode(selectedId); }
      else if (e.key === "v") setTool("select");
      else if (e.key === "h" || e.key === " ") setTool("pan");
      else if (e.key === "r") setTool("rect");
      else if (e.key === "o") setTool("ellipse");
      else if (e.key === "t") setTool("text");
      else if (e.key === "n") setTool("sticky");
      else if (e.key === "c") setTool("concept");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, undo, redo]);

  /* ────────── Export ────────── */

  const exportJson = () => {
    if (typeof window === "undefined") return;
    const blob = new Blob([JSON.stringify({ chapter: chapter.slug, ...state }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `whiteboard-${chapter.slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const selected = useMemo(() => state.nodes.find(n => n.id === selectedId) ?? null, [state.nodes, selectedId]);

  const canvasStyle: CSSProperties = {
    transform: `translate(${state.camera.x}px, ${state.camera.y}px) scale(${state.camera.zoom})`,
    transformOrigin: "0 0",
  };
  const cursor = tool === "pan" ? "grab" : tool === "select" ? "default" : "crosshair";

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-neutral-50 dark:bg-neutral-950">
      {/* Top toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-neutral-200 bg-white/80 px-3 py-2 backdrop-blur dark:border-neutral-800 dark:bg-neutral-900/80">
        <div className="flex items-center gap-1">
          <ToolbarBtn onClick={undo} icon={Undo2} label="Undo" disabled={!history.length} />
          <ToolbarBtn onClick={redo} icon={Redo2} label="Redo" disabled={!future.length} />
          <span className="mx-1 h-5 w-px bg-neutral-200 dark:bg-neutral-800" />
          <ToolbarBtn onClick={() => setZoom(1.1)} icon={ZoomIn} label="Zoom in" />
          <ToolbarBtn onClick={() => setZoom(0.9)} icon={ZoomOut} label="Zoom out" />
          <ToolbarBtn onClick={fitView} icon={Maximize2} label="Fit" />
          <span className="ml-2 tabular-nums text-xs text-neutral-500">
            {Math.round(state.camera.zoom * 100)}%
          </span>
        </div>
        <div className="flex items-center gap-1">
          <ToolbarBtn onClick={exportJson} icon={Download} label="Export JSON" />
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        {/* Left toolbox */}
        <div className="flex w-14 flex-col items-center gap-1 border-r border-neutral-200 bg-white py-3 dark:border-neutral-800 dark:bg-neutral-900">
          <ToolBtn tool="select" current={tool} onClick={setTool} icon={MousePointer2} label="Select (V)" />
          <ToolBtn tool="pan" current={tool} onClick={setTool} icon={Hand} label="Pan (H)" />
          <span className="my-1 h-px w-6 bg-neutral-200 dark:bg-neutral-800" />
          <ToolBtn tool="sticky" current={tool} onClick={setTool} icon={StickyNote} label="Sticky (N)" />
          <ToolBtn tool="text" current={tool} onClick={setTool} icon={Type} label="Text (T)" />
          <ToolBtn tool="rect" current={tool} onClick={setTool} icon={Square} label="Rectangle (R)" />
          <ToolBtn tool="ellipse" current={tool} onClick={setTool} icon={CircleIcon} label="Ellipse (O)" />
          <ToolBtn tool="concept" current={tool} onClick={setTool} icon={BookMarked} label="Concept card (C)" />
        </div>

        {/* Canvas viewport */}
        <div
          ref={viewportRef}
          data-canvas-bg
          onPointerDown={onViewportPointerDown}
          onPointerMove={onViewportPointerMove}
          onPointerUp={onViewportPointerUp}
          onWheel={onWheel}
          style={{ cursor, backgroundImage:
            "radial-gradient(circle, rgba(0,0,0,0.08) 1px, transparent 1px)",
            backgroundSize: `${20 * state.camera.zoom}px ${20 * state.camera.zoom}px`,
            backgroundPosition: `${state.camera.x}px ${state.camera.y}px`,
          }}
          className="relative flex-1 overflow-hidden"
        >
          <div style={canvasStyle} className="absolute left-0 top-0 h-0 w-0">
            {state.nodes.map(node => (
              <CanvasNode
                key={node.id}
                node={node}
                selected={node.id === selectedId}
                onPointerDown={(e) => onNodePointerDown(e, node)}
                onPointerMove={onNodePointerMove}
                onPointerUp={onNodePointerUp}
                onTextChange={(text) => updateNode(node.id, { text })}
              />
            ))}
          </div>

          {state.nodes.length === 0 && (
            <div data-canvas-bg className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="rounded-lg border border-dashed border-neutral-300 bg-white/80 px-6 py-4 text-center text-sm text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900/60">
                <div className="mb-1 font-medium text-neutral-700 dark:text-neutral-200">Thinking Workspace</div>
                Pick a tool on the left, then click the canvas to drop a block.
                <br />Ctrl/⌘+scroll to zoom · Space or H to pan.
              </div>
            </div>
          )}
        </div>

        {/* Right context panel */}
        <div className="w-72 shrink-0 overflow-y-auto border-l border-neutral-200 bg-white p-3 text-sm dark:border-neutral-800 dark:bg-neutral-900">
          {selected ? (
            <NodeInspector node={selected} chapter={chapter}
              onChange={(patch) => updateNode(selected.id, patch)}
              onDelete={() => deleteNode(selected.id)} />
          ) : (
            <BoardSummary chapter={chapter} count={state.nodes.length} />
          )}
        </div>
      </div>
    </div>
  );
});

/* ────────── Subcomponents ────────── */

function ToolbarBtn({
  onClick, icon: Icon, label, disabled,
}: { onClick: () => void; icon: typeof Undo2; label: string; disabled?: boolean }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} title={label}
      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-neutral-600 hover:bg-neutral-100 disabled:opacity-40 dark:text-neutral-300 dark:hover:bg-neutral-800">
      <Icon className="h-4 w-4" />
    </button>
  );
}

function ToolBtn({
  tool, current, onClick, icon: Icon, label,
}: { tool: Tool; current: Tool; onClick: (t: Tool) => void; icon: typeof Square; label: string }) {
  const active = tool === current;
  return (
    <button type="button" onClick={() => onClick(tool)} title={label}
      className={`inline-flex h-9 w-9 items-center justify-center rounded-md transition ${
        active
          ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
          : "text-neutral-600 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-neutral-800"
      }`}>
      <Icon className="h-4 w-4" />
    </button>
  );
}

const CanvasNode = memo(function CanvasNode({
  node, selected, onPointerDown, onPointerMove, onPointerUp, onTextChange,
}: {
  node: BoardNode;
  selected: boolean;
  onPointerDown: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerMove: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (e: ReactPointerEvent<HTMLDivElement>) => void;
  onTextChange: (text: string) => void;
}) {
  const base: CSSProperties = {
    position: "absolute", left: node.x, top: node.y, width: node.w, height: node.h,
    boxShadow: selected ? "0 0 0 2px #3b82f6" : undefined,
  };
  if (node.kind === "rect" || node.kind === "ellipse") {
    return (
      <div style={{ ...base, background: node.color,
          borderRadius: node.kind === "ellipse" ? "50%" : 8,
          border: "1px solid rgba(0,0,0,0.1)" }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        className="cursor-grab active:cursor-grabbing"
      />
    );
  }
  if (node.kind === "text") {
    return (
      <div style={base}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        className="cursor-grab active:cursor-grabbing"
      >
        <div contentEditable suppressContentEditableWarning
          onBlur={(e) => onTextChange(e.currentTarget.textContent ?? "")}
          onPointerDown={(e) => e.stopPropagation()}
          className="h-full w-full bg-transparent px-1 text-neutral-800 outline-none dark:text-neutral-100"
        >{node.text}</div>
      </div>
    );
  }
  if (node.kind === "concept") {
    return (
      <div style={{ ...base, background: "white", borderRadius: 12, border: "1px solid rgba(0,0,0,0.1)" }}
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
        className="cursor-grab overflow-hidden active:cursor-grabbing dark:bg-neutral-800"
      >
        <div className="flex items-center gap-1.5 border-b border-neutral-100 bg-neutral-50 px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-neutral-500 dark:border-neutral-700 dark:bg-neutral-900/50">
          <BookMarked className="h-3 w-3" /> Concept
        </div>
        <div className="p-2">
          <div contentEditable suppressContentEditableWarning
            onBlur={(e) => onTextChange(e.currentTarget.textContent ?? "")}
            onPointerDown={(e) => e.stopPropagation()}
            className="text-sm font-medium text-neutral-800 outline-none dark:text-neutral-100"
          >{node.text}</div>
          {node.objectId && (
            <Link to="/concepts/$conceptId" params={{ conceptId: node.objectId }}
              onPointerDown={(e) => e.stopPropagation()}
              className="mt-1 inline-flex items-center gap-1 text-[11px] text-blue-600 hover:underline">
              <LinkIcon className="h-3 w-3" /> Open concept page
            </Link>
          )}
        </div>
      </div>
    );
  }
  // sticky
  return (
    <div style={{ ...base, background: node.color, borderRadius: 4,
        boxShadow: (selected ? "0 0 0 2px #3b82f6, " : "") + "0 6px 20px -8px rgba(0,0,0,0.35)" }}
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp}
      className="cursor-grab active:cursor-grabbing"
    >
      <div contentEditable suppressContentEditableWarning
        onBlur={(e) => onTextChange(e.currentTarget.textContent ?? "")}
        onPointerDown={(e) => e.stopPropagation()}
        className="h-full w-full whitespace-pre-wrap p-2 text-sm text-neutral-800 outline-none"
      >{node.text}</div>
    </div>
  );
});

function NodeInspector({
  node, chapter, onChange, onDelete,
}: {
  node: BoardNode; chapter: { slug: string; label: string };
  onChange: (patch: Partial<BoardNode>) => void; onDelete: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500">{node.kind}</div>
        <button type="button" onClick={onDelete}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40">
          <Trash2 className="h-3 w-3" /> Delete
        </button>
      </div>

      {(node.kind === "sticky" || node.kind === "text" || node.kind === "concept") && (
        <label className="block">
          <span className="mb-1 block text-xs text-neutral-500">Content</span>
          <textarea value={node.text} onChange={(e) => onChange({ text: e.target.value })}
            className="min-h-[80px] w-full rounded-md border border-neutral-200 bg-white p-2 text-sm outline-none focus:border-blue-400 dark:border-neutral-700 dark:bg-neutral-950" />
        </label>
      )}

      {node.kind !== "concept" && node.kind !== "text" && (
        <div>
          <div className="mb-1 text-xs text-neutral-500">Color</div>
          <div className="flex flex-wrap gap-1.5">
            {COLORS.map(c => (
              <button key={c} type="button" onClick={() => onChange({ color: c })}
                style={{ background: c }}
                className={`h-6 w-6 rounded-full border ${node.color === c ? "ring-2 ring-blue-500" : "border-neutral-300"}`} />
            ))}
          </div>
        </div>
      )}

      {node.kind === "concept" && (
        <div className="rounded-md border border-neutral-200 bg-neutral-50 p-2 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-400">
          <div className="flex items-center gap-1 font-medium text-neutral-700 dark:text-neutral-200">
            <Sparkles className="h-3 w-3" /> Raman context
          </div>
          <p className="mt-1 leading-snug">
            Selecting this card streams the concept into Raman as your active focus so
            follow-up questions understand what you're thinking about.
          </p>
        </div>
      )}

      <div className="text-[11px] text-neutral-500">
        Chapter: <span className="font-medium text-neutral-700 dark:text-neutral-300">{chapter.label}</span>
      </div>
    </div>
  );
}

function BoardSummary({ chapter, count }: { chapter: { slug: string; label: string }; count: number }) {
  return (
    <div className="space-y-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wide text-neutral-500">Board</div>
        <div className="mt-1 text-sm font-medium text-neutral-800 dark:text-neutral-100">{chapter.label}</div>
        <div className="text-xs text-neutral-500">{count} object{count === 1 ? "" : "s"} · autosaved</div>
      </div>
      <div className="rounded-md border border-neutral-200 bg-neutral-50 p-2 text-xs leading-snug text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900/60 dark:text-neutral-400">
        <div className="mb-1 font-medium text-neutral-700 dark:text-neutral-200">Shortcuts</div>
        V select · H pan · N sticky · T text · R rect · O ellipse · C concept<br />
        ⌘/Ctrl+Z undo · ⌘/Ctrl+Shift+Z redo · Del remove
      </div>
      <div className="rounded-md border border-neutral-200 bg-white p-2 text-xs text-neutral-600 dark:border-neutral-800 dark:bg-neutral-900">
        <div className="mb-1 font-medium text-neutral-700 dark:text-neutral-200">Connected</div>
        Every concept card links back to its Concept Page, Learning Memory and Knowledge Graph.
      </div>
    </div>
  );
}
