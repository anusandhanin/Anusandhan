import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Highlighter, Underline, StickyNote, Bookmark, Copy, Share2, Sparkles,
  Layers, HelpCircle,
} from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

/**
 * Floating context toolbar that appears whenever the student selects text
 * inside the given container. Presentation-first; persistence hooks into
 * existing highlight / bookmark stores can be added later without changing
 * the surface API.
 */
export function SelectionToolbar({
  containerId, noteId, noteTitle,
}: {
  containerId: string;
  noteId: string;
  noteTitle: string;
}) {
  const [state, setState] = useState<{ x: number; y: number; text: string } | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const root = document.getElementById(containerId);
    if (!root) return;
    const onUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) return setState(null);
      const text = sel.toString().trim();
      if (!text || text.length < 2) return setState(null);
      const anchor = sel.anchorNode as Node | null;
      if (!anchor || !root.contains(anchor.nodeType === 1 ? (anchor as Element) : anchor.parentElement!)) {
        return setState(null);
      }
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setState({
        x: rect.left + rect.width / 2 + window.scrollX,
        y: rect.top + window.scrollY - 8,
        text,
      });
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest("[data-selection-toolbar]")) return;
      setState(null);
    };
    document.addEventListener("mouseup", onUp);
    document.addEventListener("touchend", onUp);
    document.addEventListener("mousedown", onDown);
    return () => {
      document.removeEventListener("mouseup", onUp);
      document.removeEventListener("touchend", onUp);
      document.removeEventListener("mousedown", onDown);
    };
  }, [containerId]);

  if (!state) return null;

  const items = [
    { label: "Highlight", icon: Highlighter, onClick: () => toast.success("Highlighted") },
    { label: "Underline", icon: Underline,   onClick: () => toast.success("Underlined") },
    { label: "Add note",  icon: StickyNote,  onClick: () => toast.success("Note added") },
    { label: "Bookmark",  icon: Bookmark,    onClick: () => toast.success("Bookmarked") },
    { label: "Copy",      icon: Copy,        onClick: async () => { await navigator.clipboard.writeText(state.text); toast.success("Copied"); } },
    { label: "Share",     icon: Share2,      onClick: async () => {
      try {
        if (navigator.share) await navigator.share({ title: noteTitle, text: state.text });
        else { await navigator.clipboard.writeText(state.text); toast.success("Copied to share"); }
      } catch { /* dismissed */ }
    } },
    { label: "Ask Raman",   icon: Sparkles, onClick: () => navigate({ to: "/ask-raman", search: { q: `Explain: ${state.text}` } as never }) },
    { label: "Flashcards",  icon: Layers,   onClick: () => navigate({ to: "/flashcards", search: { source: "selection", noteId, text: state.text } as never }) },
    { label: "Quiz",        icon: HelpCircle, onClick: () => navigate({ to: "/quizzes", search: { source: "selection", noteId, text: state.text } as never }) },
  ];

  return (
    <AnimatePresence>
      <motion.div
        key="selection-toolbar"
        data-selection-toolbar
        initial={{ opacity: 0, y: 6, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 4, scale: 0.98 }}
        transition={{ duration: 0.18, ease: [0.4, 0, 0.2, 1] }}
        style={{ left: state.x, top: state.y }}
        className="absolute z-40 -translate-x-1/2 -translate-y-full"
      >
        <div className="flex items-center gap-0.5 rounded-full bg-canvas-ink text-white shadow-[0_16px_40px_-16px_rgba(15,23,42,0.55)] ring-1 ring-white/10 p-1">
          {items.map((it) => (
            <button
              key={it.label}
              type="button"
              onClick={() => { it.onClick(); setState(null); window.getSelection()?.removeAllRanges(); }}
              title={it.label}
              aria-label={it.label}
              className="inline-grid place-items-center size-8 rounded-full text-white/80 hover:text-white hover:bg-white/10 transition-colors"
            >
              <it.icon className="size-3.5" />
            </button>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
