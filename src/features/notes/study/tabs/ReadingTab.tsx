import { useEffect, useMemo, useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";

import { MarkdownView } from "@/components/ai/markdown-view";
import { extractHeadings, readingMinutes, timeRemaining } from "../derive";
import { SelectionToolbar } from "../SelectionToolbar";
import type { StudyNoteRow } from "../types";

const CONTAINER_ID = "study-workspace-reader";

export default function ReadingTab({
  note, onActiveHeading,
}: {
  note: StudyNoteRow;
  onActiveHeading?: (id: string | null) => void;
}) {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const width = useSpring(scrollYProgress, reduce ? { duration: 0 } : { stiffness: 240, damping: 34 });

  const headings = useMemo(() => extractHeadings(note.content || ""), [note.content]);

  // Slug headings after render so anchors + active-heading tracking work.
  useEffect(() => {
    const root = document.getElementById(CONTAINER_ID);
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3, h4"));
    let i = 0;
    els.forEach((el) => { if (headings[i]) { el.id = headings[i].id; i++; } });
  }, [headings, note.content]);

  // Observe active heading.
  useEffect(() => {
    if (!onActiveHeading) return;
    const root = document.getElementById(CONTAINER_ID);
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>("h1[id], h2[id], h3[id], h4[id]"));
    if (els.length === 0) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) onActiveHeading((visible.target as HTMLElement).id);
      },
      { rootMargin: "-96px 0px -70% 0px", threshold: [0, 1] },
    );
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [note.content, onActiveHeading]);

  const total = readingMinutes(note.content, note.reading_time_minutes);
  const remaining = timeRemaining(note);

  return (
    <div className="relative">
      {/* Reading progress bar */}
      <div className="sticky top-14 z-10 -mx-4 px-4">
        <div className="h-[3px] w-full rounded-full bg-canvas-line/40 overflow-hidden">
          <motion.div style={{ width: width.get() ? `${width.get() * 100}%` : undefined, scaleX: width }} className="h-full origin-left bg-gradient-to-r from-emerald-400 to-lime-400" />
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-canvas-ink/50">
          <span>{total} min total</span>
          <span>{remaining} min remaining</span>
        </div>
      </div>

      <motion.article
        ref={ref}
        id={CONTAINER_ID}
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className="mx-auto max-w-[68ch] px-2 md:px-4 py-8 study-reading-typography"
        style={{ contain: "layout paint style" }}
      >
        <MarkdownView text={note.content || "*This note has no content yet.*"} />
      </motion.article>

      <SelectionToolbar containerId={CONTAINER_ID} noteId={note.id} noteTitle={note.title} />
    </div>
  );
}
