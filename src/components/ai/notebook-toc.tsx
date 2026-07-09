import { memo, useEffect, useRef, useState } from "react";
import { ChevronDown, List } from "lucide-react";
import { extractToc, type TocItem } from "@/lib/notebook-toc";
import { notesContentBus } from "@/lib/notes-content-bus";

type Props = {
  /** Container id used to scope heading queries. */
  containerId: string;
};

/** Structural signature of the heading tree — used to short-circuit updates
 * when paragraph edits leave the outline unchanged. */
function tocSignature(items: TocItem[]): string {
  let s = "";
  for (const it of items) s += it.depth + ":" + it.id + ":" + it.text + "|";
  return s;
}

/**
 * Sticky Table of Contents for a rendered note.
 * - lg+: right-side rail (`position: sticky`).
 * - <lg: collapsible disclosure at the top of the note.
 * - Active heading tracked with IntersectionObserver.
 *
 * Fully isolated from the editor: subscribes to `notesContentBus`, debounces
 * parsing (~350ms), and only re-renders when the heading signature actually
 * changes. Paragraph edits produce zero renders here.
 */
function NotebookTocImpl({ containerId }: Props) {
  const [items, setItems] = useState<TocItem[]>(() => extractToc(notesContentBus.get()));
  const [active, setActive] = useState<string | null>(null);
  const [openMobile, setOpenMobile] = useState(false);
  const sigRef = useRef<string>(tocSignature(items));

  // Debounced subscription to the shared note content bus.
  useEffect(() => {
    let t: ReturnType<typeof setTimeout> | null = null;
    const recompute = (md: string) => {
      const next = extractToc(md);
      const nextSig = tocSignature(next);
      if (nextSig === sigRef.current) return; // heading tree unchanged → skip render
      sigRef.current = nextSig;
      setItems(next);
    };
    const schedule = (md: string) => {
      if (t) clearTimeout(t);
      t = setTimeout(() => recompute(md), 350);
    };
    // Run once with current value in case bus was populated before mount.
    recompute(notesContentBus.get());
    const unsub = notesContentBus.subscribe(schedule);
    return () => {
      if (t) clearTimeout(t);
      unsub();
    };
  }, []);

  useEffect(() => {
    if (items.length < 2) return;
    const root = document.getElementById(containerId);
    if (!root) return;
    const headings = Array.from(
      root.querySelectorAll<HTMLElement>("h1, h2, h3, h4"),
    ).filter((h) => h.id);
    if (headings.length === 0) return;

    const visible = new Map<string, number>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) visible.set(e.target.id, e.intersectionRatio);
          else visible.delete(e.target.id);
        }
        let best: string | null = null;
        let bestTop = Infinity;
        for (const id of visible.keys()) {
          const el = document.getElementById(id);
          if (!el) continue;
          const top = el.getBoundingClientRect().top;
          if (top < bestTop && top > -8) { bestTop = top; best = id; }
        }
        if (best) setActive((prev) => (prev === best ? prev : best));
      },
      { rootMargin: "-96px 0px -60% 0px", threshold: [0, 0.5, 1] },
    );
    headings.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [items, containerId]);

  if (items.length < 2) return null;

  const jump = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActive(id);
    setOpenMobile(false);
  };

  const list = (
    <ol className="space-y-0.5">
      {items.map((it) => (
        <TocRow key={it.id + ":" + it.depth} item={it} active={active === it.id} onJump={jump} />
      ))}
    </ol>
  );

  return (
    <>
      {/* Mobile: disclosure above the note */}
      <div className="lg:hidden mb-3 print:hidden">
        <button
          type="button"
          onClick={() => setOpenMobile((v) => !v)}
          aria-expanded={openMobile}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-border/60 bg-card text-xs font-semibold"
        >
          <span className="flex items-center gap-1.5">
            <List className="size-3.5" /> Contents <span className="text-muted-foreground font-normal">· {items.length}</span>
          </span>
          <ChevronDown className={`size-3.5 transition-transform motion-reduce:transition-none ${openMobile ? "rotate-180" : ""}`} />
        </button>
        {openMobile && (
          <nav
            aria-label="Table of contents"
            className="mt-2 max-h-[50vh] overflow-y-auto rounded-xl border border-border/60 bg-card p-2 text-sm"
          >
            {list}
          </nav>
        )}
      </div>

      {/* Desktop: sticky right rail */}
      <aside
        aria-label="Table of contents"
        className="hidden lg:block fixed right-6 xl:right-10 top-28 z-10 w-56 max-h-[calc(100dvh-9rem)] overflow-y-auto pr-1 print:hidden"
      >
        <div className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1.5">
          <List className="size-3" /> On this page
        </div>
        {list}
      </aside>
    </>
  );
}

export const NotebookToc = memo(NotebookTocImpl);

const TocRow = memo(function TocRow({ item, active, onJump }: { item: TocItem; active: boolean; onJump: (id: string) => void }) {
  const indent = ["pl-0", "pl-0", "pl-3", "pl-6", "pl-9"][item.depth] ?? "pl-0";
  return (
    <li>
      <button
        type="button"
        onClick={() => onJump(item.id)}
        className={`w-full text-left ${indent} py-1 text-[12px] leading-snug rounded-md transition-colors motion-reduce:transition-none ${
          active
            ? "text-brand font-semibold"
            : "text-muted-foreground hover:text-foreground"
        }`}
      >
        <span className={`${active ? "border-l-2 border-brand pl-2 -ml-2" : ""}`}>{item.text}</span>
      </button>
    </li>
  );
});
