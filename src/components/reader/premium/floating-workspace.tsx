import { memo, useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { GripVertical, Minimize2, Maximize2, Pin, PinOff, PanelLeft, PanelRight, BookOpen } from "lucide-react";
import { usePersistentState } from "./use-persistent-state";
import { cn } from "@/lib/utils";

export type WorkspaceDock = "left" | "right" | "float";

export type WorkspaceState = {
  dock: WorkspaceDock;
  x: number;          // used only when floating
  y: number;
  w: number;
  collapsed: boolean;
  pinned: boolean;    // pinned = docked, drag disabled
};

const DEFAULT: WorkspaceState = {
  dock: "right",
  x: 0,
  y: 96,
  w: 340,
  collapsed: false,
  pinned: true,
};

const MIN_W = 280;
const MAX_W = 520;
const HEADER_H = 44;

type Props = {
  storageKey?: string;
  title?: string;
  children: ReactNode;
};

/**
 * Glassmorphic, draggable, dockable floating panel.
 * - Drag uses transform on the RAF frame; only commits state on pointerup.
 * - Snap to left/right dock if released within 60px of edge.
 * - Collapse to a small floating icon button.
 * - Persists { dock, x, y, w, collapsed, pinned } in localStorage.
 */
export const FloatingWorkspace = memo(function FloatingWorkspace({
  storageKey = "reader.workspace.v1",
  title = "Workspace",
  children,
}: Props) {
  const [state, setState] = usePersistentState<WorkspaceState>(storageKey, DEFAULT);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const rafRef = useRef<number | null>(null);
  const [dragging, setDragging] = useState(false);
  const [resizing, setResizing] = useState(false);

  // Clamp position on mount / resize so panel stays on-screen.
  useEffect(() => {
    const clamp = () => {
      setState((prev) => {
        if (prev.dock !== "float") return prev;
        const maxX = Math.max(0, window.innerWidth - prev.w - 8);
        const maxY = Math.max(0, window.innerHeight - HEADER_H - 8);
        const nx = Math.min(Math.max(8, prev.x), maxX);
        const ny = Math.min(Math.max(8, prev.y), maxY);
        return nx === prev.x && ny === prev.y ? prev : { ...prev, x: nx, y: ny };
      });
    };
    clamp();
    window.addEventListener("resize", clamp, { passive: true });
    return () => window.removeEventListener("resize", clamp);
  }, [setState]);

  const onPointerDownHeader = useCallback((e: React.PointerEvent) => {
    if (state.pinned) return;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    // If currently docked, convert to floating at its current visual location.
    setState((prev) => {
      if (prev.dock === "float") return prev;
      const rect = panelRef.current?.getBoundingClientRect();
      return {
        ...prev,
        dock: "float",
        x: rect?.left ?? 16,
        y: rect?.top ?? 96,
      };
    });
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: state.x,
      origY: state.y,
    };
    setDragging(true);
  }, [state.pinned, state.x, state.y, setState]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const el = panelRef.current;
      if (!el) return;
      // Direct transform for smoothness — commit to state on pointerup only.
      el.style.transform = `translate3d(${d.origX + dx}px, ${d.origY + dy}px, 0)`;
    });
  }, []);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const d = dragRef.current;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    dragRef.current = null;
    setDragging(false);
    const finalX = d.origX + dx;
    const finalY = d.origY + dy;
    // Snap to dock if near edge.
    const nearLeft = finalX < 60;
    const nearRight = finalX + state.w > window.innerWidth - 60;
    setState((prev) => {
      if (nearRight) return { ...prev, dock: "right", pinned: true };
      if (nearLeft) return { ...prev, dock: "left", pinned: true };
      return { ...prev, dock: "float", x: Math.max(8, finalX), y: Math.max(8, finalY) };
    });
    // Reset transform — position now driven by state.
    if (panelRef.current) panelRef.current.style.transform = "";
  }, [setState, state.w]);

  // Resize (width only, west edge when docked right, east edge otherwise).
  const resizeRef = useRef<{ startX: number; startW: number; dir: 1 | -1 } | null>(null);
  const onResizePointerDown = useCallback((e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const dir: 1 | -1 = state.dock === "right" ? -1 : 1;
    resizeRef.current = { startX: e.clientX, startW: state.w, dir };
    setResizing(true);
  }, [state.dock, state.w]);
  const onResizePointerMove = useCallback((e: React.PointerEvent) => {
    if (!resizeRef.current) return;
    const r = resizeRef.current;
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(() => {
      rafRef.current = null;
      const dx = (e.clientX - r.startX) * r.dir;
      const w = Math.min(MAX_W, Math.max(MIN_W, r.startW + dx));
      setState((prev) => (prev.w === w ? prev : { ...prev, w }));
    });
  }, [setState]);
  const onResizePointerUp = useCallback(() => {
    resizeRef.current = null;
    setResizing(false);
  }, []);

  const setDock = useCallback((dock: WorkspaceDock) => {
    setState((prev) => ({ ...prev, dock, pinned: dock !== "float" ? true : prev.pinned }));
  }, [setState]);
  const togglePin = useCallback(() => {
    setState((prev) => ({ ...prev, pinned: !prev.pinned }));
  }, [setState]);
  const toggleCollapsed = useCallback(() => {
    setState((prev) => ({ ...prev, collapsed: !prev.collapsed }));
  }, [setState]);

  // ---- Render collapsed pill ----
  if (state.collapsed) {
    const dockedRight = state.dock !== "left";
    return (
      <button
        type="button"
        onClick={toggleCollapsed}
        aria-label="Expand study workspace"
        className={cn(
          "fixed z-40 hidden lg:inline-flex items-center justify-center size-11 rounded-full",
          "reader-glass reader-dock-shadow hover:scale-105 transition-transform duration-200",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          dockedRight ? "right-4" : "left-4",
        )}
        style={{ top: "50%", transform: "translateY(-50%)" }}
      >
        <BookOpen className="size-5 text-foreground" />
      </button>
    );
  }

  // ---- Render full panel ----
  const positionStyle: React.CSSProperties =
    state.dock === "float"
      ? { top: state.y, left: state.x, width: state.w }
      : state.dock === "right"
      ? { top: 88, right: 12, width: state.w }
      : { top: 88, left: 12, width: state.w };

  return (
    <div
      ref={panelRef}
      className={cn(
        "fixed z-40 hidden lg:flex flex-col reader-glass reader-dock-shadow rounded-2xl overflow-hidden",
        "transition-[opacity] duration-200",
        (dragging || resizing) && "select-none",
      )}
      style={{
        ...positionStyle,
        maxHeight: "calc(100dvh - 120px)",
        willChange: dragging || resizing ? "transform, width" : undefined,
      }}
      role="complementary"
      aria-label={title}
    >
      <div
        onPointerDown={onPointerDownHeader}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className={cn(
          "flex items-center gap-1 px-3 h-11 border-b border-border/50",
          state.pinned ? "cursor-default" : "cursor-grab active:cursor-grabbing",
        )}
      >
        <GripVertical className={cn("size-4", state.pinned ? "text-muted-foreground/40" : "text-muted-foreground")} />
        <span className="flex-1 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground truncate">
          {title}
        </span>
        <HeaderBtn label="Dock left" onClick={() => setDock("left")} active={state.dock === "left"}>
          <PanelLeft className="size-3.5" />
        </HeaderBtn>
        <HeaderBtn label="Dock right" onClick={() => setDock("right")} active={state.dock === "right"}>
          <PanelRight className="size-3.5" />
        </HeaderBtn>
        <HeaderBtn label={state.pinned ? "Unpin (allow drag)" : "Pin"} onClick={togglePin}>
          {state.pinned ? <Pin className="size-3.5" /> : <PinOff className="size-3.5" />}
        </HeaderBtn>
        <HeaderBtn label="Collapse" onClick={toggleCollapsed}>
          <Minimize2 className="size-3.5" />
        </HeaderBtn>
      </div>

      <div className="flex-1 overflow-y-auto p-3">{children}</div>

      {/* Resize handle */}
      <div
        onPointerDown={onResizePointerDown}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        onPointerCancel={onResizePointerUp}
        className={cn(
          "absolute top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-brand/30 transition-colors",
          state.dock === "right" ? "left-0" : "right-0",
        )}
        aria-label="Resize workspace"
        role="separator"
      />
    </div>
  );
});

function HeaderBtn({
  children, label, onClick, active,
}: { children: ReactNode; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      aria-pressed={active}
      className={cn(
        "inline-flex items-center justify-center size-7 rounded-md transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active ? "bg-brand/10 text-brand" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}

// Expose an imperative "expand" helper via a separate small hook consumer if needed.
export { HeaderBtn as _HeaderBtn };

/** Read-only helper to check collapsed state from outside (rarely needed). */
export function useIsWorkspaceCollapsed(storageKey = "reader.workspace.v1"): boolean {
  const [state] = usePersistentState<WorkspaceState>(storageKey, DEFAULT);
  return state.collapsed;
}
