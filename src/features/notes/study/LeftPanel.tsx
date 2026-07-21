import { useEffect, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { BookMarked, Compass, ListTree, Search, PanelLeftClose } from "lucide-react";

import { ProgressRing } from "@/features/notes/dashboard/ProgressRing";
import { extractHeadings, readingMinutes, readingProgress, timeRemaining } from "./derive";
import type { StudyNoteRow } from "./types";

type Props = {
  note: StudyNoteRow;
  activeId: string | null;
  onJump: (id: string) => void;
  onClose?: () => void;
};

export function LeftPanel({ note, activeId, onJump, onClose }: Props) {
  const reduce = useReducedMotion();
  const headings = useMemo(() => extractHeadings(note.content || ""), [note.content]);
  const [query, setQuery] = useState("");
  const filtered = useMemo(() => {
    if (!query.trim()) return headings;
    const q = query.toLowerCase();
    return headings.filter((h) => h.text.toLowerCase().includes(q));
  }, [headings, query]);
  const pct = readingProgress(note);
  const remaining = timeRemaining(note);

  // Bookmarks — session-scoped stub keyed by note. Real bookmarks live under
  // `reader_bookmarks`; this keeps the panel functional without pulling in
  // the heavier reader-data hooks.
  const [bookmarks, setBookmarks] = useState<{ id: string; text: string }[]>([]);
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(`study-bookmarks:${note.id}`);
      if (raw) setBookmarks(JSON.parse(raw));
    } catch { /* noop */ }
  }, [note.id]);

  return (
    <motion.aside
      initial={reduce ? false : { opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.3, ease: [0.4, 0, 0.2, 1] }}
      aria-label="Table of contents and reading progress"
      className="hidden lg:flex flex-col gap-6 p-5 rounded-2xl bg-white border border-canvas-line/60 shadow-[0_1px_2px_rgba(0,0,0,0.02)] sticky top-4 max-h-[calc(100dvh-4rem)] overflow-hidden"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-emerald-700">
          <Compass className="size-3.5" aria-hidden /> Reading progress
        </div>
        {onClose ? (
          <button
            onClick={onClose}
            aria-label="Collapse side panel"
            className="inline-grid place-items-center size-7 rounded-lg text-canvas-ink/45 hover:text-canvas-ink hover:bg-canvas-bg transition-colors"
          >
            <PanelLeftClose className="size-4" />
          </button>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <ProgressRing value={pct} size={56} stroke={5} />
        <div className="min-w-0">
          <div className="text-sm font-semibold text-canvas-ink">{pct}% complete</div>
          <div className="text-[12px] text-canvas-ink/55">
            {remaining} min left · {readingMinutes(note.content, note.reading_time_minutes)} min total
          </div>
        </div>
      </div>

      <div>
        <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/60 mb-2">
          <ListTree className="size-3.5" aria-hidden /> Sections
        </div>
        <label className="relative block mb-2">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-canvas-ink/40" aria-hidden />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Quick jump…"
            className="w-full rounded-lg border border-canvas-line/70 bg-canvas-bg/40 pl-8 pr-3 py-1.5 text-[13px] focus:outline-none focus:ring-2 focus:ring-emerald-200 focus:border-emerald-300"
          />
        </label>
        <nav className="overflow-y-auto pr-1 max-h-64 -mx-1">
          {filtered.length === 0 ? (
            <p className="px-2 py-3 text-[12px] italic text-canvas-ink/40">
              {headings.length === 0 ? "No sections yet" : "No matches"}
            </p>
          ) : (
            <ol className="space-y-0.5">
              {filtered.map((h) => {
                const active = activeId === h.id;
                return (
                  <li key={h.id} style={{ paddingLeft: `${(h.depth - 1) * 10}px` }}>
                    <button
                      type="button"
                      onClick={() => onJump(h.id)}
                      className={`group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[13px] transition-colors ${
                        active
                          ? "bg-emerald-50 text-emerald-800 font-medium"
                          : "text-canvas-ink/70 hover:text-canvas-ink hover:bg-canvas-bg"
                      }`}
                    >
                      <span
                        className={`inline-block w-1 self-stretch rounded-full ${
                          active ? "bg-emerald-500" : "bg-transparent group-hover:bg-canvas-line"
                        }`}
                        aria-hidden
                      />
                      <span className="truncate">{h.text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </nav>
      </div>

      <div>
        <div className="flex items-center gap-2 text-[11px] font-semibold tracking-wider uppercase text-canvas-ink/60 mb-2">
          <BookMarked className="size-3.5" aria-hidden /> Bookmarks
        </div>
        {bookmarks.length === 0 ? (
          <p className="px-2 py-2 text-[12px] italic text-canvas-ink/40">
            Highlight text to bookmark a paragraph
          </p>
        ) : (
          <ul className="space-y-1">
            {bookmarks.map((b) => (
              <li key={b.id}>
                <button
                  onClick={() => onJump(b.id)}
                  className="w-full rounded-md px-2 py-1.5 text-left text-[12px] text-canvas-ink/75 hover:bg-canvas-bg hover:text-canvas-ink truncate"
                >
                  {b.text || "Bookmark"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </motion.aside>
  );
}
