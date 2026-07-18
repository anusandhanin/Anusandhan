// Renders a Raman answer as a calm study document, not a chat bubble.
// - Extracts an outline from markdown headings (##, ###) and bolded section
//   labels ("**Overview**") so long answers become navigable.
// - Renders a sticky mini outline on desktop; collapsible on mobile.
// - Ends with a small progress ribbon so the student knows what to do next
//   without dominating the reading surface.

import { useEffect, useMemo, useRef, useState } from "react";
import { List, ChevronDown, TrendingUp } from "lucide-react";
import { InteractiveMessage } from "@/components/ai/interactive-message";
import type { DoubtMode } from "@/lib/doubt-solver";

export type OutlineItem = { id: string; label: string; level: 2 | 3 };

function slugify(s: string, i: number) {
  const base = s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  return `${base || "section"}-${i}`;
}

export function extractOutline(markdown: string): OutlineItem[] {
  const out: OutlineItem[] = [];
  const lines = markdown.split(/\r?\n/);
  let i = 0;
  for (const raw of lines) {
    const line = raw.trim();
    const h = /^(#{2,3})\s+(.*)$/.exec(line);
    if (h) {
      const level = h[1].length === 2 ? 2 : 3;
      out.push({ id: slugify(h[2], i), label: h[2].replace(/[*_`]/g, "").trim(), level });
    } else {
      // Common Raman pattern: "**Overview**" as a section label on its own line.
      const b = /^\*\*(.+?)\*\*:?$/.exec(line);
      if (b && b[1].length <= 40) out.push({ id: slugify(b[1], i), label: b[1].trim(), level: 2 });
    }
    i++;
  }
  // Dedupe by label (keep first occurrence).
  const seen = new Set<string>();
  return out.filter((o) => (seen.has(o.label.toLowerCase()) ? false : (seen.add(o.label.toLowerCase()), true)));
}

export function AnswerDocument({
  id,
  text,
  mode,
  onAction,
  progress,
  footer,
}: {
  id: string;
  text: string;
  mode?: DoubtMode;
  onAction: (prompt: string) => void;
  progress?: { mastery?: number; xp?: number; nextReview?: string };
  footer?: React.ReactNode;
}) {
  const outline = useMemo(() => extractOutline(text), [text]);
  const articleRef = useRef<HTMLDivElement>(null);
  const [openMobile, setOpenMobile] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  // After render, decorate headings with data-outline-id anchors by matching
  // rendered heading text (h2/h3/strong) to the outline order.
  useEffect(() => {
    const root = articleRef.current;
    if (!root || outline.length === 0) return;
    const nodes = Array.from(root.querySelectorAll("h2, h3, p > strong:first-child"));
    let oi = 0;
    for (const node of nodes) {
      if (oi >= outline.length) break;
      const label = (node.textContent ?? "").replace(/[:•]/g, "").trim().toLowerCase();
      if (!label) continue;
      if (label === outline[oi].label.toLowerCase()) {
        (node as HTMLElement).setAttribute("data-outline-id", outline[oi].id);
        (node as HTMLElement).id = outline[oi].id;
        oi++;
      }
    }
  }, [outline, text]);

  const jump = (oid: string) => {
    setActiveId(oid);
    setOpenMobile(false);
    const el = articleRef.current?.querySelector(`[data-outline-id="${oid}"]`) as HTMLElement | null;
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const hasOutline = outline.length >= 3;

  return (
    <article className="w-full" aria-labelledby={`answer-${id}`}>
      <div className={hasOutline ? "grid lg:grid-cols-[180px_minmax(0,1fr)] gap-6" : ""}>
        {hasOutline && (
          <>
            {/* Mobile outline — collapsible */}
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setOpenMobile((v) => !v)}
                aria-expanded={openMobile}
                className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-muted/60 text-[12.5px] font-medium text-foreground hover:bg-muted transition duration-150"
              >
                <span className="inline-flex items-center gap-1.5"><List className="size-3.5" /> In this answer</span>
                <ChevronDown className={`size-4 transition duration-150 ${openMobile ? "rotate-180" : ""}`} />
              </button>
              {openMobile && (
                <nav aria-label="Answer outline" className="mt-2 space-y-0.5 pl-1">
                  {outline.map((o) => (
                    <button key={o.id} onClick={() => jump(o.id)}
                      className={`block w-full text-left text-[12.5px] py-1 pl-2 rounded ${o.level === 3 ? "pl-5 text-muted-foreground" : "text-foreground"} hover:text-brand`}>
                      {o.label}
                    </button>
                  ))}
                </nav>
              )}
            </div>
            {/* Desktop outline — sticky */}
            <aside className="hidden lg:block">
              <nav aria-label="Answer outline" className="sticky top-4 space-y-0.5 border-l border-border/60 pl-3">
                <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-2 inline-flex items-center gap-1.5">
                  <List className="size-3" /> In this answer
                </div>
                {outline.map((o) => (
                  <button key={o.id} onClick={() => jump(o.id)}
                    className={`block w-full text-left text-[12.5px] leading-snug py-1 rounded transition duration-150 ${
                      o.level === 3 ? "pl-3 text-muted-foreground" : "text-foreground"
                    } ${activeId === o.id ? "text-brand font-medium" : "hover:text-brand"}`}>
                    {o.label}
                  </button>
                ))}
              </nav>
            </aside>
          </>
        )}

        <div ref={articleRef} id={`answer-${id}`} className="min-w-0 raman-answer">
          <InteractiveMessage id={id} text={text} onAction={onAction} />
          {footer}
          {progress && (
            <ProgressRibbon mastery={progress.mastery} xp={progress.xp} nextReview={progress.nextReview} mode={mode} />
          )}
        </div>
      </div>
    </article>
  );
}

function ProgressRibbon({
  mastery,
  xp,
  nextReview,
  mode,
}: {
  mastery?: number;
  xp?: number;
  nextReview?: string;
  mode?: DoubtMode;
}) {
  const m = Math.max(0, Math.min(100, Math.round(mastery ?? 68)));
  return (
    <div className="mt-5 rounded-xl bg-muted/50 border border-border/50 px-3.5 py-2.5 flex items-center gap-4 flex-wrap text-[12px]" role="status">
      <div className="inline-flex items-center gap-2">
        <TrendingUp className="size-3.5 text-brand" />
        <span className="font-semibold text-foreground">Mastery</span>
        <div className="w-24 h-1.5 bg-background rounded-full overflow-hidden">
          <div className="h-full bg-brand transition-all duration-500" style={{ width: `${m}%` }} />
        </div>
        <span className="text-muted-foreground tabular-nums">{m}%</span>
      </div>
      <span className="text-muted-foreground">·</span>
      <span className="text-muted-foreground">+{xp ?? 8} XP today</span>
      <span className="text-muted-foreground">·</span>
      <span className="text-muted-foreground">Next review {nextReview ?? "tomorrow"}</span>
      {mode && <>
        <span className="text-muted-foreground">·</span>
        <span className="text-muted-foreground">Mode: <span className="font-medium text-foreground capitalize">{mode.replace(/-/g, " ")}</span></span>
      </>}
    </div>
  );
}
