// Phase 24 — Visual Learning Cards
// Rich UI for content patterns Raman commonly produces: formulas, definitions,
// timelines, step procedures, memory tricks, image placeholders, mermaid diagrams.
// All cards are presentation-only. Zero prompt / backend changes.
import { useEffect, useId, useRef, useState } from "react";
import {
  Copy, Check, Sigma, Sparkles, BookOpen, Brain, ImageIcon, Wand2,
  ChevronDown, ListOrdered, Calendar, GitBranch,
} from "lucide-react";
import { MarkdownView } from "./markdown-view";

/* ---------- Mermaid ---------- */

let mermaidPromise: Promise<typeof import("mermaid").default> | null = null;
function loadMermaid() {
  if (!mermaidPromise) {
    mermaidPromise = import("mermaid").then((m) => {
      const inst = m.default;
      const dark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
      inst.initialize({
        startOnLoad: false,
        securityLevel: "strict",
        theme: dark ? "dark" : "default",
        fontFamily: "inherit",
      });
      return inst;
    });
  }
  return mermaidPromise;
}

/**
 * Sanitize AI-produced Mermaid: strip fences, invisible/smart chars, HTML
 * entities in labels, trailing semicolons, and blank leading lines. This is
 * the #1 reason "Syntax error in text" leaks to users.
 */
function sanitizeMermaid(raw: string): string {
  let s = String(raw ?? "");
  // Remove code fences if the AI wrapped them
  s = s.replace(/^\s*```(?:mermaid)?\s*/i, "").replace(/```\s*$/i, "");
  // Normalize smart quotes / dashes that break the parser
  s = s.replace(/[\u2018\u2019\u201A\u201B]/g, "'")
       .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
       .replace(/[\u2013\u2014]/g, "-");
  // Strip zero-width & BOM
  s = s.replace(/[\u200B-\u200D\uFEFF]/g, "");
  // Collapse leading blank lines
  s = s.replace(/^\s*\n+/, "");
  return s.trim();
}

/** Turn a mermaid graph into a plain outline as a graceful text fallback. */
function mermaidToOutline(code: string): string[] {
  const lines = code.split("\n").map((l) => l.trim()).filter(Boolean);
  const nodes: string[] = [];
  const re = /\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\}|"([^"]+)"/g;
  for (const line of lines) {
    if (/^(graph|flowchart|sequenceDiagram|mindmap|classDiagram|stateDiagram)/i.test(line)) continue;
    let m: RegExpExecArray | null;
    while ((m = re.exec(line)) !== null) {
      const label = (m[1] || m[2] || m[3] || m[4] || "").trim();
      if (label && !nodes.includes(label)) nodes.push(label);
    }
    if (!re.lastIndex) {
      const bare = line.replace(/[-=]+>?/g, " ").replace(/[;|]/g, " ").trim();
      if (bare && !nodes.includes(bare)) nodes.push(bare);
    }
    re.lastIndex = 0;
  }
  return nodes.slice(0, 24);
}

export function MermaidView({ code, onRegenerate }: { code: string; onRegenerate?: () => void }) {
  const uid = useId().replace(/[:]/g, "");
  const [svg, setSvg] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const cleaned = sanitizeMermaid(code);

  useEffect(() => {
    let alive = true;
    setSvg(null); setFailed(false);

    // Purge any orphan error nodes mermaid may have appended to <body>
    // on a previous failed render. Mermaid v10/11 injects `<div id="d{id}">`
    // containing the red "Syntax error in text" bomb icon and does NOT
    // remove it on failure, so it persists across SPA route changes.
    const purge = () => {
      if (typeof document === "undefined") return;
      document.querySelectorAll(
        `#dm-${uid}, #m-${uid}, [id^="dmermaid-"], [id^="mermaid-"]`
      ).forEach((el) => {
        // Only purge nodes attached directly to body (mermaid's scratch pad),
        // never our own rendered svg inside the component tree.
        if (el.parentElement === document.body) el.remove();
      });
    };

    loadMermaid()
      .then(async (mermaid) => {
        try {
          // suppressErrors → returns false instead of throwing, so no
          // uncaught rejection ever surfaces to the UI.
          const ok = await mermaid.parse(cleaned, { suppressErrors: true });
          if (ok === false) throw new Error("invalid mermaid");
          const { svg } = await mermaid.render(`m-${uid}`, cleaned);
          if (alive) setSvg(svg);
        } catch (e) {
          if (typeof console !== "undefined") console.debug("[mermaid] parse/render failed", e);
          if (alive) setFailed(true);
        } finally {
          purge();
        }
      })
      .catch((e) => {
        if (typeof console !== "undefined") console.debug("[mermaid] load failed", e);
        if (alive) setFailed(true);
        purge();
      });
    return () => {
      alive = false;
      purge();
    };
  }, [cleaned, uid]);

  if (failed) {
    const outline = mermaidToOutline(cleaned);
    return (
      <div className="rounded-2xl border border-border bg-muted/30 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
            <GitBranch className="size-3.5" /> Concept map
          </div>
          {onRegenerate && (
            <button
              onClick={onRegenerate}
              className="text-[11px] font-semibold text-brand hover:underline"
            >
              Regenerate diagram
            </button>
          )}
        </div>
        {outline.length > 0 ? (
          <ul className="space-y-1 text-sm text-foreground/90">
            {outline.map((n, i) => (
              <li key={i} className="flex gap-2">
                <span className="text-muted-foreground">•</span>
                <span>{n}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-muted-foreground">Diagram unavailable.</p>
        )}
      </div>
    );
  }
  return (
    <div className="rounded-2xl border border-border bg-background/60 p-3 overflow-x-auto">
      <div className="mb-2 flex items-center gap-2 text-xs font-semibold text-muted-foreground">
        <GitBranch className="size-3.5" /> Diagram
      </div>
      {svg ? (
        <div className="[&_svg]:mx-auto [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      ) : (
        <div className="animate-pulse text-xs text-muted-foreground">Rendering diagram…</div>
      )}
    </div>
  );
}

/* ---------- Formula spotlight ---------- */

export function FormulaCard({
  latex, label, onAction,
}: { latex: string; label?: string; onAction: (p: string) => void }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(latex);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch { /* noop */ }
  };
  return (
    <div className="rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/5 to-transparent p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">
          <Sigma className="size-3.5" /> {label || "Formula"}
        </div>
        <button
          type="button"
          onClick={copy}
          aria-label="Copy LaTeX"
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-muted-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <div className="[&_.katex-display]:my-1 [&_.katex-display]:overflow-x-auto">
        <MarkdownView text={`$$\n${latex}\n$$`} />
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        <ChipSm onClick={() => onAction(`Explain each variable in this formula: ${latex}`)}>Variables</ChipSm>
        <ChipSm onClick={() => onAction(`Show the SI units for each quantity in: ${latex}`)}>Units</ChipSm>
        <ChipSm onClick={() => onAction(`Derive this formula step-by-step: ${latex}`)}>Derivation</ChipSm>
        <ChipSm onClick={() => onAction(`Give one worked example using: ${latex}`)}>Example</ChipSm>
        <ChipSm onClick={() => onAction(`List common mistakes students make with: ${latex}`)}>Common mistakes</ChipSm>
        <ChipSm onClick={() => onAction(`Give me a practice question that uses: ${latex}`)}>Practice</ChipSm>
      </div>
    </div>
  );
}

/* ---------- Definition card ---------- */

export function DefinitionCard({ term, body }: { term: string; body: string }) {
  return (
    <div className="rounded-2xl border border-violet-500/30 bg-violet-500/5 p-4">
      <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-violet-600 dark:text-violet-300">
        <BookOpen className="size-3.5" /> Definition
      </div>
      <div className="text-[15px] font-semibold">{term}</div>
      <div className="mt-1 text-sm text-foreground/85 leading-relaxed">
        <MarkdownView text={body} />
      </div>
    </div>
  );
}

/* ---------- Timeline ---------- */

export function TimelineCard({ items, title }: { items: { when: string; text: string }[]; title?: string }) {
  return (
    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
        <Calendar className="size-3.5" /> {title || "Timeline"}
      </div>
      <ol className="relative ml-2 border-l-2 border-amber-500/40">
        {items.map((it, i) => (
          <li key={i} className="pl-4 pb-3 last:pb-0 relative">
            <span className="absolute -left-[7px] top-1 size-3 rounded-full bg-amber-500 ring-4 ring-amber-500/20" />
            <div className="text-xs font-bold tabular-nums text-amber-700 dark:text-amber-300">{it.when}</div>
            <div className="text-sm text-foreground/85">{it.text}</div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Steps / Procedure ---------- */

export function StepsCard({ items, title }: { items: string[]; title?: string }) {
  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4">
      <div className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
        <ListOrdered className="size-3.5" /> {title || "Step-by-step"}
      </div>
      <ol className="space-y-2">
        {items.map((it, i) => (
          <li key={i} className="flex gap-3">
            <span className="mt-0.5 size-6 shrink-0 grid place-items-center rounded-lg bg-emerald-500 text-white text-xs font-bold tabular-nums">{i + 1}</span>
            <div className="text-sm text-foreground/90 leading-relaxed"><MarkdownView text={it} /></div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ---------- Memory trick ---------- */

export function MemoryCard({ text }: { text: string }) {
  return (
    <div className="rounded-2xl border border-pink-500/30 bg-pink-500/5 p-4">
      <div className="mb-1 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-pink-600 dark:text-pink-300">
        <Brain className="size-3.5" /> Memory trick
      </div>
      <div className="text-sm text-foreground/90"><MarkdownView text={text} /></div>
    </div>
  );
}

/* ---------- Image placeholder ---------- */

export function ImagePlaceholderCard({ subject, onAction }: { subject: string; onAction: (p: string) => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-border bg-muted/20 p-4">
      <div className="flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
          <ImageIcon className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold">Visual: {subject}</div>
          <div className="text-xs text-muted-foreground">Diagram helps understanding here.</div>
        </div>
        <button
          type="button"
          onClick={() => onAction(`Describe a labeled diagram of ${subject} step-by-step so I can visualize it.`)}
          className="inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Wand2 className="size-3.5" /> Describe
        </button>
      </div>
    </div>
  );
}

/* ---------- Progressive disclosure ---------- */

const DISCLOSURE_ICONS: Record<string, React.ReactNode> = {
  example: <Sparkles className="size-3.5" />,
  "common mistake": <Sparkles className="size-3.5" />,
  mistake: <Sparkles className="size-3.5" />,
  "deeper": <Sparkles className="size-3.5" />,
  "deep dive": <Sparkles className="size-3.5" />,
  practice: <Sparkles className="size-3.5" />,
  visual: <Sparkles className="size-3.5" />,
  note: <Sparkles className="size-3.5" />,
};

export function DisclosureCard({
  label, body, defaultOpen = false,
}: { label: string; body: string; defaultOpen?: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const contentRef = useRef<HTMLDivElement>(null);
  const key = label.toLowerCase();
  const icon = DISCLOSURE_ICONS[key] || <Sparkles className="size-3.5" />;
  return (
    <div className="rounded-2xl border border-border bg-background/60 overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm font-semibold hover:bg-muted/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <span className="text-sky-500">{icon}</span>
        <span className="flex-1 capitalize">{label}</span>
        <ChevronDown className={`size-4 text-muted-foreground transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div ref={contentRef} className="px-4 pb-4 pt-1 text-sm text-foreground/90 animate-in fade-in duration-150 motion-reduce:animate-none">
          <MarkdownView text={body} />
        </div>
      )}
    </div>
  );
}

/* ---------- shared chip ---------- */

function ChipSm({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1 rounded-full border border-border bg-background/70 px-2.5 py-1 text-[11px] font-semibold text-foreground/80 hover:bg-background focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {children}
    </button>
  );
}
