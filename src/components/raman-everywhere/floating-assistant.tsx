/**
 * Floating Raman assistant — intelligent, non-intrusive companion.
 *
 * Presentation redesign:
 *  • Auto-adapts size by surface (reader → small dot, dashboard → slightly bigger).
 *  • Draggable with edge-snap and persisted position.
 *  • Auto-hides while the page is scrolling, reappears when it stops.
 *  • Docks above the mobile bottom-nav on small screens.
 *  • Respects safe-area insets and never covers page chrome.
 *
 * Behaviour, memory, actions and privacy handling are unchanged — only the
 * shell/positioning around the existing conversation UI has been redesigned.
 */

import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { Link } from "@tanstack/react-router";
import { Sparkles, Minimize2, Send, Trash2, Shield, ExternalLink, GripVertical } from "lucide-react";
import { useUniversalContext } from "@/lib/raman-everywhere/context-bus";
import {
  appendTurn, clearConversation, useConversation,
} from "@/lib/raman-everywhere/conversation-memory";
import { usePrivacyFlags, setPrivacyFlag } from "@/lib/raman-everywhere/privacy";
import { AI_ACTIONS, runAiAction } from "@/lib/raman-everywhere/actions";

let externalOpen: ((v?: boolean) => void) | null = null;
export function openRamanAssistant() { externalOpen?.(true); }

type Corner = "br" | "tr" | "bl" | "tl";
type Pos = { corner: Corner; y: number }; // y = vertical offset from that corner (px)

const POS_KEY = "raman.fab.pos.v1";
const EDGE = 16;         // horizontal safe gutter
const MOBILE_BOTTOM = 88; // px above bottom-nav on mobile
const DESKTOP_BOTTOM = 24;

function loadPos(): Pos {
  try {
    const raw = typeof window !== "undefined" ? window.localStorage.getItem(POS_KEY) : null;
    if (raw) {
      const p = JSON.parse(raw) as Pos;
      if (p && (p.corner === "br" || p.corner === "tr" || p.corner === "bl" || p.corner === "tl")) return p;
    }
  } catch { /* ignore */ }
  return { corner: "br", y: 0 };
}

function useIsMobile() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 640px)");
    const on = () => setM(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return m;
}

/** True while the page is actively scrolling; flips false ~250ms after it stops. */
function useIsScrolling() {
  const [scrolling, setScrolling] = useState(false);
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const on = () => {
      setScrolling(true);
      if (t) clearTimeout(t);
      t = setTimeout(() => setScrolling(false), 260);
    };
    window.addEventListener("scroll", on, { passive: true });
    return () => {
      window.removeEventListener("scroll", on);
      if (t) clearTimeout(t);
    };
  }, []);
  return scrolling;
}

/** Decide the presentation mode from the current UniversalContext surface. */
function useMode(surface?: string): "reader" | "dashboard" | "default" {
  return useMemo(() => {
    const s = (surface ?? "").toLowerCase();
    if (!s) return "default";
    if (s.includes("reader") || s.includes("pdf") || s.includes("notebook") || s.includes("document") || s.includes("study")) return "reader";
    if (s.includes("dashboard") || s.includes("home") || s.includes("classroom")) return "dashboard";
    return "default";
  }, [surface]);
}

export function FloatingRamanAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [pos, setPos] = useState<Pos>(() => (typeof window !== "undefined" ? loadPos() : { corner: "br", y: 0 }));
  const [dragging, setDragging] = useState(false);
  const ctx = useUniversalContext();
  const conv = useConversation();
  const privacy = usePrivacyFlags();
  const scrollRef = useRef<HTMLDivElement>(null);
  const isMobile = useIsMobile();
  const scrolling = useIsScrolling();
  const mode = useMode(ctx.surface);

  useEffect(() => {
    externalOpen = (v) => setOpen(v ?? true);
    return () => { externalOpen = null; };
  }, []);

  useEffect(() => {
    if (open && scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [open, conv.length]);

  useEffect(() => {
    try { window.localStorage.setItem(POS_KEY, JSON.stringify(pos)); } catch { /* ignore */ }
  }, [pos]);

  const submit = () => {
    const q = input.trim();
    if (!q) return;
    appendTurn({ role: "user", surface: ctx.surface, content: q, context: privacy.crossWorkspaceMemory ? ctx : undefined });
    appendTurn({
      role: "assistant", surface: ctx.surface,
      content: `Got it. Continue in the Raman workspace to see a grounded answer — I've kept this in your unified memory.`,
    });
    setInput("");
  };

  // Drag handling — pointer based, snaps to nearest horizontal edge on release.
  const dragRef = useRef<{ startY: number; startX: number; baseY: number } | null>(null);
  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (isMobile) return; // don't drag on mobile — docked position
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setDragging(true);
    dragRef.current = { startY: e.clientY, startX: e.clientX, baseY: pos.y };
  }, [pos.y, isMobile]);

  const onPointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging || !dragRef.current) return;
    const dy = e.clientY - dragRef.current.startY;
    const vh = window.innerHeight;
    const nextY = Math.max(-vh * 0.4, Math.min(vh * 0.4, dragRef.current.baseY - dy));
    setPos((p) => ({ ...p, y: nextY }));
  }, [dragging]);

  const onPointerUp = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    setDragging(false);
    // Snap horizontally to closest edge based on pointer X.
    const midX = window.innerWidth / 2;
    const midY = window.innerHeight / 2;
    const left = e.clientX < midX;
    const top = e.clientY < midY;
    const corner: Corner = top ? (left ? "tl" : "tr") : (left ? "bl" : "br");
    setPos((p) => ({ corner, y: p.y }));
  }, [dragging]);

  // Position style — respects mobile dock, safe-area, corner snap.
  const positionStyle = useMemo<React.CSSProperties>(() => {
    if (isMobile) {
      return {
        right: EDGE,
        bottom: `calc(env(safe-area-inset-bottom, 0px) + ${MOBILE_BOTTOM}px)`,
      };
    }
    const bottomOffset = DESKTOP_BOTTOM;
    const style: React.CSSProperties = {};
    if (pos.corner === "br") { style.right = EDGE; style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${bottomOffset - pos.y}px)`; }
    if (pos.corner === "bl") { style.left = EDGE;  style.bottom = `calc(env(safe-area-inset-bottom, 0px) + ${bottomOffset - pos.y}px)`; }
    if (pos.corner === "tr") { style.right = EDGE; style.top    = `calc(env(safe-area-inset-top, 0px) + ${bottomOffset + pos.y}px)`; }
    if (pos.corner === "tl") { style.left = EDGE;  style.top    = `calc(env(safe-area-inset-top, 0px) + ${bottomOffset + pos.y}px)`; }
    return style;
  }, [pos, isMobile]);

  // Auto-hide while scrolling (only when collapsed, never when the panel is open).
  const hidden = scrolling && !open && !dragging;

  if (!open) {
    // Reader → 40px orb, dashboard → 52px orb, default → 48px.
    const size = mode === "reader" ? 40 : mode === "dashboard" ? 52 : 48;
    const iconSize = mode === "reader" ? 16 : mode === "dashboard" ? 22 : 20;
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        aria-label="Open Raman assistant"
        style={{
          ...positionStyle,
          width: size,
          height: size,
          opacity: hidden ? 0 : 1,
          transform: hidden ? "translateY(8px) scale(0.9)" : "translateY(0) scale(1)",
          transition: dragging
            ? "none"
            : "opacity 220ms ease, transform 260ms cubic-bezier(0.22, 1, 0.36, 1), width 220ms ease, height 220ms ease",
          touchAction: "none",
          pointerEvents: hidden ? "none" : "auto",
          cursor: dragging ? "grabbing" : "grab",
        }}
        className="fixed z-40 grid place-items-center rounded-full bg-foreground text-background shadow-lg ring-1 ring-black/5 hover:opacity-90 active:scale-95"
      >
        <Sparkles style={{ width: iconSize, height: iconSize }} />
      </button>
    );
  }

  const anchor = ctx.selection || ctx.concept?.title || ctx.chapter?.title || ctx.document?.title || ctx.subject || ctx.exam;

  // Expanded panel width — a bit smaller on reader to stay out of the way.
  const panelWidth = mode === "reader" ? "min(340px, 92vw)" : "min(380px, 92vw)";

  return (
    <div
      role="dialog"
      aria-label="Raman assistant"
      style={{
        ...positionStyle,
        width: panelWidth,
        maxHeight: "min(70vh, 640px)",
        transformOrigin: pos.corner === "br" ? "bottom right" : pos.corner === "bl" ? "bottom left" : pos.corner === "tr" ? "top right" : "top left",
        animation: "raman-fab-in 220ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
      className="fixed z-50 rounded-2xl border border-border/60 bg-card shadow-2xl flex flex-col overflow-hidden backdrop-blur"
    >
      <style>{`
        @keyframes raman-fab-in {
          from { opacity: 0; transform: translateY(6px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
      `}</style>

      <header
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        style={{ cursor: isMobile ? "default" : (dragging ? "grabbing" : "grab"), touchAction: "none" }}
        className="flex items-center gap-2 px-3 py-2 border-b border-border/60 select-none"
      >
        {!isMobile && <GripVertical className="size-3.5 text-muted-foreground/60" aria-hidden />}
        <Sparkles className="size-4 text-primary" />
        <div className="flex-1 min-w-0">
          <div className="text-sm font-semibold truncate">Raman</div>
          {anchor && <div className="text-[11px] text-muted-foreground truncate">Context: {anchor}</div>}
        </div>
        <Link to="/raman" className="text-muted-foreground hover:text-foreground" title="Open workspace">
          <ExternalLink className="size-4" />
        </Link>
        <button type="button" aria-label="Clear conversation" onClick={clearConversation} className="text-muted-foreground hover:text-foreground">
          <Trash2 className="size-4" />
        </button>
        <button type="button" aria-label="Minimize" onClick={() => setOpen(false)} className="text-muted-foreground hover:text-foreground">
          <Minimize2 className="size-4" />
        </button>
      </header>

      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-2 space-y-2 text-sm">
        {conv.length === 0 && (
          <div className="text-xs text-muted-foreground py-4 text-center">
            Ask anything. Raman already knows {anchor ? `you're on "${anchor}"` : "what you're studying"}.
          </div>
        )}
        {conv.slice(-30).map((t) => (
          <div key={t.id} className={t.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div className={`rounded-lg px-2.5 py-1.5 max-w-[85%] whitespace-pre-wrap ${t.role === "user" ? "bg-primary/10 text-foreground" : "bg-muted text-foreground"}`}>
              {t.content}
            </div>
          </div>
        ))}
      </div>

      <div className="px-3 py-1.5 border-t border-border/60 flex gap-1 overflow-x-auto">
        {AI_ACTIONS.slice(0, 6).map((a) => {
          const Icon = a.icon;
          return (
            <button
              key={a.id}
              type="button"
              onClick={() => runAiAction({ action: a.id, context: ctx })}
              className="inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 text-[11px] text-muted-foreground hover:text-foreground hover:bg-muted/70"
              title={a.description}
            >
              <Icon className="size-3.5" /> {a.label}
            </button>
          );
        })}
      </div>

      <form onSubmit={(e) => { e.preventDefault(); submit(); }} className="flex items-center gap-2 px-3 py-2 border-t border-border/60">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Raman…"
          className="flex-1 min-w-0 bg-transparent text-sm outline-none placeholder:text-muted-foreground"
          autoFocus
        />
        <button type="submit" aria-label="Send" className="grid size-8 place-items-center rounded-full bg-foreground text-background hover:opacity-90">
          <Send className="size-4" />
        </button>
      </form>

      <div className="px-3 py-1.5 border-t border-border/60 flex items-center gap-2 text-[10px] text-muted-foreground">
        <Shield className="size-3" />
        <label className="inline-flex items-center gap-1 cursor-pointer">
          <input
            type="checkbox"
            checked={privacy.crossWorkspaceMemory}
            onChange={(e) => setPrivacyFlag("crossWorkspaceMemory", e.target.checked)}
          />
          Cross-workspace memory
        </label>
      </div>
    </div>
  );
}
