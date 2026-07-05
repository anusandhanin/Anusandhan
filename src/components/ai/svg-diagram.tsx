// Phase 27 — Interactive SVG Learning Studio.
// Front-end only enhancement layered on the existing sanitized SVG renderer.
// No backend, prompt, persona, or lesson-engine changes. Every action reuses
// the existing `raman:action` CustomEvent pipeline consumed by
// InteractiveMessage / chat surfaces.
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ZoomIn, ZoomOut, Maximize2, Minimize2, Download, ImageDown, Copy, Check,
  Brain, BookOpen, HelpCircle, FileText, Target, Wand2, Globe, Puzzle,
  RefreshCw, Palette, Eye, EyeOff, Tag, PenLine, Lightbulb, Save,
  History, X, Sparkles, GraduationCap, Layers, Baby, Printer, ScanSearch,
  Trophy, ListChecks, MapIcon, StickyNote,
} from "lucide-react";
import { dispatchRamanAction, useRamanBus } from "@/lib/raman-bus";

type Props = {
  svg: string;
  onAction?: (prompt: string) => void;
  title?: string;
};

// ————————————————————————————————————————————————
// Action dispatch (reuses existing raman:action pipeline)
// ————————————————————————————————————————————————
function dispatchAction(prompt: string, onAction?: (p: string) => void, label?: string) {
  if (onAction) return onAction(prompt);
  dispatchRamanAction(prompt, { label, source: "svg-diagram" });
}


// ————————————————————————————————————————————————
// Local diagram history (Study Hub → Diagrams)
// ————————————————————————————————————————————————
const HISTORY_KEY = "raman:diagram-history:v1";
type HistoryEntry = { id: string; title: string; svg: string; date: number };

function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch { return []; }
}
function saveHistory(entry: HistoryEntry) {
  try {
    const list = [entry, ...loadHistory().filter((e) => e.id !== entry.id)].slice(0, 40);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
  } catch { /* ignore */ }
}
function hashSvg(svg: string): string {
  let h = 0;
  for (let i = 0; i < svg.length; i++) h = (h * 31 + svg.charCodeAt(i)) | 0;
  return `d${h.toString(36)}`;
}

// ————————————————————————————————————————————————
// Download helpers
// ————————————————————————————————————————————————
function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

// ————————————————————————————————————————————————
// Element metadata extraction for the info card + highlighting
// ————————————————————————————————————————————————
function elementLabel(el: Element): string {
  const attrs = ["aria-label", "data-label", "data-name", "title"];
  for (const a of attrs) {
    const v = el.getAttribute(a);
    if (v && v.trim()) return v.trim();
  }
  const t = el.querySelector("title");
  if (t?.textContent?.trim()) return t.textContent.trim();
  if (el.tagName.toLowerCase() === "text") return (el.textContent || "").trim();
  const id = el.getAttribute("id");
  if (id) return id.replace(/[-_]/g, " ");
  return "";
}

function findMatchingElements(root: Element, query: string): Element[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  const out: Element[] = [];
  root.querySelectorAll("*").forEach((el) => {
    const label = elementLabel(el).toLowerCase();
    if (label && (label.includes(q) || q.includes(label))) out.push(el);
  });
  return out;
}

// ————————————————————————————————————————————————
// Toolbar actions
// ————————————————————————————————————————————————
const STUDY_CHIPS: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; prompt: string }> = [
  { icon: Brain, label: "Explain this diagram", prompt: "Explain this diagram in detail." },
  { icon: BookOpen, label: "Label every part", prompt: "Label every part of this diagram." },
  { icon: HelpCircle, label: "Quiz me", prompt: "Quiz me on this diagram." },
  { icon: FileText, label: "Notes", prompt: "Generate concise notes based on this diagram." },
  { icon: Target, label: "Practice", prompt: "Give me practice questions based on this diagram." },
  { icon: Wand2, label: "Simplify", prompt: "Simplify this diagram for a beginner." },
  { icon: Globe, label: "Real-world example", prompt: "Share a real-world example that uses this diagram." },
  { icon: Puzzle, label: "Memory trick", prompt: "Give me a memory trick to remember this diagram." },
];

const REDRAW_VARIANTS: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; prompt: string }> = [
  { icon: Palette, label: "Colored", prompt: "Redraw this diagram as a vibrant colored version." },
  { icon: GraduationCap, label: "Exam Style", prompt: "Redraw this diagram in a strict exam-answer style." },
  { icon: Baby, label: "Child Friendly", prompt: "Redraw this diagram in a child-friendly cartoon style." },
  { icon: Sparkles, label: "Advanced", prompt: "Redraw this diagram at an advanced, university level." },
  { icon: Printer, label: "Printable", prompt: "Redraw this diagram as a black-and-white printable worksheet." },
  { icon: Layers, label: "More Detailed", prompt: "Redraw this diagram with more detail and annotations." },
  { icon: RefreshCw, label: "Simpler", prompt: "Redraw this diagram in a much simpler form." },
];

const EXPORT_ACTIONS: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; prompt: string }> = [
  { icon: StickyNote, label: "Save to Notes", prompt: "Save this diagram and a short summary to my notes." },
  { icon: Target, label: "Add to Flashcards", prompt: "Create flashcards from this diagram." },
  { icon: ListChecks, label: "Add to Revision", prompt: "Add this diagram to my revision pack." },
  { icon: HelpCircle, label: "Practice Questions", prompt: "Generate practice questions from this diagram." },
  { icon: Trophy, label: "Generate Quiz", prompt: "Generate a quiz from this diagram." },
  { icon: MapIcon, label: "Mind Map", prompt: "Generate a mind map from this diagram." },
  { icon: FileText, label: "Summary", prompt: "Generate a summary from this diagram." },
];

const JOURNEY_STAGES: Array<{ label: string; prompt: string }> = [
  { label: "Observation", prompt: "Guide me through observing this diagram." },
  { label: "Understanding", prompt: "Help me understand this diagram step by step." },
  { label: "Practice", prompt: "Give me practice questions on this diagram." },
  { label: "Challenge", prompt: "Give me a challenging problem on this diagram." },
  { label: "Mastered", prompt: "Test if I have mastered this diagram." },
];

// ————————————————————————————————————————————————
// Main component
// ————————————————————————————————————————————————
export function SvgDiagram({ svg, onAction, title = "Raman diagram" }: Props) {
  const stageRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [labelsHidden, setLabelsHidden] = useState(false);
  const [quizMode, setQuizMode] = useState<null | { correctLabels: string[]; picked?: string; ok?: boolean }>(null);
  const [info, setInfo] = useState<null | { name: string; x: number; y: number }>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>(() => (typeof window === "undefined" ? [] : loadHistory()));

  const svgId = useMemo(() => hashSvg(svg), [svg]);

  // — Auto-save diagram to local history on mount —
  useEffect(() => {
    if (typeof window === "undefined") return;
    const first = svg.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim();
    saveHistory({ id: svgId, title: first || "Raman diagram", svg, date: Date.now() });
  }, [svgId, svg]);

  // — Wire interactive element clicks + keyboard focus inside the SVG —
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const svgEl = stage.querySelector("svg");
    if (!svgEl) return;

    // Make labeled parts focusable and interactive
    const labeled: Element[] = [];
    svgEl.querySelectorAll("*").forEach((el) => {
      if (elementLabel(el)) {
        (el as SVGElement).setAttribute("tabindex", "0");
        (el as SVGElement).setAttribute("role", "button");
        (el as SVGElement).style.cursor = "pointer";
        (el as SVGElement).style.outline = "none";
        labeled.push(el);
      }
    });

    const onClick = (e: Event) => {
      const target = e.target as Element | null;
      if (!target) return;
      const named = target.closest("[aria-label],[data-label],[data-name],[title],text,g[id]");
      if (!named || !svgEl.contains(named)) return;
      const name = elementLabel(named);
      if (!name) return;
      const stageRect = stage.getBoundingClientRect();
      const rect = (named as SVGGraphicsElement).getBoundingClientRect();
      const x = rect.left - stageRect.left + rect.width / 2;
      const y = rect.top - stageRect.top + rect.height / 2;

      if (quizMode) {
        const ok = quizMode.correctLabels.some((c) => name.toLowerCase().includes(c.toLowerCase()));
        setQuizMode({ ...quizMode, picked: name, ok });
        return;
      }
      setInfo({ name, x, y });
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" || e.key === " ") {
        const el = document.activeElement;
        if (el && svgEl.contains(el)) { e.preventDefault(); (el as HTMLElement).click(); }
      }
    };

    svgEl.addEventListener("click", onClick);
    svgEl.addEventListener("keydown", onKey as EventListener);
    return () => {
      svgEl.removeEventListener("click", onClick);
      svgEl.removeEventListener("keydown", onKey as EventListener);
    };
  }, [svg, quizMode]);

  // — External highlight requests: window.dispatchEvent(new CustomEvent("raman:highlight-svg", { detail: "left ventricle" }))
  useEffect(() => {
    if (typeof window === "undefined") return;
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      const stage = stageRef.current?.querySelector("svg");
      if (!stage || !detail) return;
      const matches = findMatchingElements(stage, detail);
      matches.forEach((el) => {
        (el as SVGElement).classList.add("raman-highlight");
        setTimeout(() => (el as SVGElement).classList.remove("raman-highlight"), 2600);
      });
    };
    window.addEventListener("raman:highlight-svg", handler as EventListener);
    return () => window.removeEventListener("raman:highlight-svg", handler as EventListener);
  }, [svg]);

  // — Labels visibility toggle —
  useEffect(() => {
    const svgEl = stageRef.current?.querySelector("svg");
    if (!svgEl) return;
    svgEl.querySelectorAll("text, .label, [data-label]").forEach((el) => {
      (el as SVGElement).style.visibility = labelsHidden ? "hidden" : "";
    });
  }, [labelsHidden, svg]);

  // — Fullscreen esc + scroll lock —
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setFullscreen(false); };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = prev; };
  }, [fullscreen]);

  const zoomIn = useCallback(() => setScale((s) => Math.min(4, +(s + 0.25).toFixed(2))), []);
  const zoomOut = useCallback(() => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2))), []);

  const downloadSvg = () => {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, "raman-diagram.svg");
  };
  const downloadPng = async () => {
    try {
      const svgEl = stageRef.current?.querySelector("svg");
      if (!svgEl) return;
      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const rect = svgEl.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || 800));
      const h = Math.max(1, Math.round(rect.height || 600));
      const src = new XMLSerializer().serializeToString(clone);
      const url = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(src)))}`;
      const img = new Image(); img.crossOrigin = "anonymous";
      await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("x")); img.src = url; });
      const sf = Math.min(3, window.devicePixelRatio || 2);
      const canvas = document.createElement("canvas");
      canvas.width = w * sf; canvas.height = h * sf;
      const ctx = canvas.getContext("2d"); if (!ctx) return;
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((b) => b && downloadBlob(b, "raman-diagram.png"), "image/png");
    } catch { downloadSvg(); }
  };
  const copyDiagram = async () => {
    try { await navigator.clipboard.writeText(svg); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* */ }
  };

  const startQuizMode = () => {
    const prompt = window.prompt("What should the student tap? (e.g. 'evaporation')");
    if (!prompt) return;
    setQuizMode({ correctLabels: prompt.split(",").map((s) => s.trim()).filter(Boolean) });
    setInfo(null);
  };

  const openHistory = () => { setHistory(loadHistory()); setHistoryOpen(true); };

  const stageStyle = { touchAction: "pinch-zoom pan-x pan-y" } as React.CSSProperties;

  const stageInner = (fs: boolean) => (
    <div
      ref={fs ? undefined : stageRef}
      className={
        (fs ? "flex-1 " : "min-h-[180px] max-h-[70vh] ") +
        "relative flex justify-center items-center bg-background overflow-auto p-4 " +
        "[&_svg]:h-auto [&_svg]:max-w-full [&_svg]:transition-transform [&_svg]:duration-150 motion-reduce:[&_svg]:transition-none " +
        "[&_.raman-highlight]:!outline [&_.raman-highlight]:!outline-2 [&_.raman-highlight]:!outline-primary " +
        "[&_.raman-highlight]:animate-pulse motion-reduce:[&_.raman-highlight]:animate-none"
      }
      style={stageStyle}
      tabIndex={0}
      aria-label={`${title} — tap any labelled part to learn more`}
    >
      <div
        style={{ transform: `scale(${scale})`, transformOrigin: "center center" }}
        className="inline-block"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
      {info && !fs && (
        <InfoCard
          name={info.name}
          x={info.x}
          y={info.y}
          onClose={() => setInfo(null)}
          onAction={(p) => dispatchAction(p, onAction)}
        />
      )}
      {quizMode && (
        <div className="absolute top-2 left-2 right-2 rounded-lg border border-border bg-card/95 px-3 py-2 text-sm shadow-md flex items-center gap-2">
          <ScanSearch className="size-4 text-primary" />
          <span className="flex-1 text-foreground">
            {quizMode.picked
              ? quizMode.ok
                ? `✅ Correct — "${quizMode.picked}"`
                : `❌ Try again — "${quizMode.picked}" isn't quite right.`
              : `Tap: ${quizMode.correctLabels.join(", ")}`}
          </span>
          <button onClick={() => setQuizMode(null)} className="text-muted-foreground hover:text-foreground" aria-label="Exit quiz">
            <X className="size-4" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      <figure
        className="not-prose my-4 rounded-2xl border border-border bg-card shadow-sm overflow-hidden animate-fade-in motion-reduce:animate-none"
        role="group"
        aria-label={title}
      >
        {stageInner(false)}

        {/* Zoom / export bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1">
            <IconButton onClick={zoomOut} label="Zoom out"><ZoomOut className="size-4" /></IconButton>
            <span className="text-xs text-muted-foreground tabular-nums w-10 text-center" aria-live="polite">
              {Math.round(scale * 100)}%
            </span>
            <IconButton onClick={zoomIn} label="Zoom in"><ZoomIn className="size-4" /></IconButton>
            <IconButton onClick={() => setFullscreen(true)} label="Open full screen"><Maximize2 className="size-4" /></IconButton>
            <IconButton onClick={openHistory} label="Saved diagrams"><History className="size-4" /></IconButton>
          </div>
          <div className="flex items-center gap-1">
            <IconButton onClick={downloadSvg} label="Download SVG"><Download className="size-4" /></IconButton>
            <IconButton onClick={downloadPng} label="Download PNG"><ImageDown className="size-4" /></IconButton>
            <IconButton onClick={copyDiagram} label={copied ? "Copied" : "Copy diagram"}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </IconButton>
          </div>
        </div>

        {/* Learning toolbar */}
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-background/60 px-3 py-2">
          <ToolbarButton icon={Eye} label="Observe" prompt="Guide me through observing this diagram." onAction={onAction} />
          <ToolbarButton icon={Tag} label="Show Labels" onClick={() => setLabelsHidden(false)} />
          <ToolbarButton icon={EyeOff} label="Hide Labels" onClick={() => setLabelsHidden(true)} />
          <ToolbarButton icon={Puzzle} label="Identify Parts" prompt="Help me identify each part of this diagram." onAction={onAction} />
          <ToolbarButton icon={PenLine} label="Label Yourself" prompt="I'll try labelling the parts. Give me the list to match." onAction={onAction} onBefore={() => setLabelsHidden(true)} />
          <ToolbarButton icon={Target} label="Quiz Me" onClick={startQuizMode} />
          <ToolbarButton icon={Lightbulb} label="Explain Step-by-Step" prompt="Explain this diagram step by step." onAction={onAction} />
          <ToolbarButton icon={Save} label="Save to Notes" prompt="Save this diagram and a short summary to my notes." onAction={onAction} onBefore={() => saveHistory({ id: svgId, title, svg, date: Date.now() })} />
        </div>

        {/* Guided learning journey */}
        <div className="flex flex-wrap items-center gap-1 border-t border-border bg-muted/30 px-3 py-2">
          {JOURNEY_STAGES.map((s, i) => (
            <div key={s.label} className="flex items-center gap-1">
              <Chip label={s.label} prompt={s.prompt} onAction={onAction} pill />
              {i < JOURNEY_STAGES.length - 1 && <span aria-hidden className="text-muted-foreground">→</span>}
            </div>
          ))}
        </div>

        {/* Study chips */}
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-background/60 px-3 py-2">
          {STUDY_CHIPS.map((c) => <Chip key={c.label} icon={c.icon} label={c.label} prompt={c.prompt} onAction={onAction} />)}
        </div>

        {/* Redraw variants */}
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-muted/30 px-3 py-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide self-center mr-1">Redraw</span>
          {REDRAW_VARIANTS.map((c) => <Chip key={c.label} icon={c.icon} label={c.label} prompt={c.prompt} onAction={onAction} />)}
        </div>

        {/* Export actions */}
        <div className="flex flex-wrap gap-1.5 border-t border-border bg-background/60 px-3 py-2">
          <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide self-center mr-1">Create</span>
          {EXPORT_ACTIONS.map((c) => <Chip key={c.label} icon={c.icon} label={c.label} prompt={c.prompt} onAction={onAction} />)}
        </div>

      </figure>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur animate-fade-in motion-reduce:animate-none"
          role="dialog" aria-modal="true" aria-label={`${title} (full screen)`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <div className="flex items-center gap-1">
              <IconButton onClick={zoomOut} label="Zoom out"><ZoomOut className="size-4" /></IconButton>
              <span className="text-xs text-muted-foreground tabular-nums w-10 text-center">{Math.round(scale * 100)}%</span>
              <IconButton onClick={zoomIn} label="Zoom in"><ZoomIn className="size-4" /></IconButton>
              <IconButton onClick={() => setFullscreen(false)} label="Exit full screen"><Minimize2 className="size-4" /></IconButton>
            </div>
          </div>
          {stageInner(true)}
        </div>
      )}

      {historyOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur p-4 animate-fade-in motion-reduce:animate-none" role="dialog" aria-modal="true" aria-label="Saved diagrams">
          <div className="w-full max-w-3xl max-h-[80vh] overflow-hidden rounded-2xl border border-border bg-card shadow-lg flex flex-col">
            <div className="flex items-center justify-between border-b border-border px-4 py-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <History className="size-4" /> Study Hub · Diagrams
              </div>
              <IconButton onClick={() => setHistoryOpen(false)} label="Close"><X className="size-4" /></IconButton>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 p-4 overflow-auto">
              {history.length === 0 && (
                <div className="col-span-full text-center text-sm text-muted-foreground py-8">No saved diagrams yet.</div>
              )}
              {history.map((h) => (
                <button
                  key={h.id}
                  onClick={() => { dispatchAction(`Continue learning from this diagram: ${h.title}`, onAction); setHistoryOpen(false); }}
                  className="group text-left rounded-xl border border-border bg-background overflow-hidden hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-shadow motion-reduce:transition-none"
                >
                  <div className="aspect-video bg-muted p-2 flex items-center justify-center overflow-hidden [&_svg]:max-h-full [&_svg]:max-w-full" dangerouslySetInnerHTML={{ __html: h.svg }} />
                  <div className="px-2 py-1.5">
                    <div className="text-xs font-medium text-foreground truncate">{h.title}</div>
                    <div className="text-[10px] text-muted-foreground">{new Date(h.date).toLocaleDateString()}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <style>{`
        .raman-highlight { filter: drop-shadow(0 0 6px hsl(var(--primary) / 0.7)); }
      `}</style>
    </>
  );
}

// ————————————————————————————————————————————————
// Sub-components
// ————————————————————————————————————————————————
function InfoCard({ name, x, y, onClose, onAction }: { name: string; x: number; y: number; onClose: () => void; onAction: (p: string) => void }) {
  const style: React.CSSProperties = {
    left: Math.max(8, Math.min(x, 9999)),
    top: Math.max(8, y + 12),
    transform: "translate(-50%, 0)",
  };
  return (
    <div
      role="dialog" aria-label={`About ${name}`}
      className="absolute z-10 w-64 rounded-xl border border-border bg-card shadow-lg p-3 animate-scale-in motion-reduce:animate-none"
      style={style}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div className="text-sm font-semibold text-foreground truncate">{name}</div>
        <button onClick={onClose} aria-label="Close" className="text-muted-foreground hover:text-foreground"><X className="size-3.5" /></button>
      </div>
      <div className="flex flex-wrap gap-1">
        {[
          { label: "Simple", prompt: `Explain "${name}" in one simple sentence.` },
          { label: "Detailed", prompt: `Explain "${name}" in detail with context.` },
          { label: "Real world", prompt: `Give a real-world application of "${name}".` },
          { label: "Common mistake", prompt: `What is a common mistake students make about "${name}"?` },
          { label: "Memory trick", prompt: `Give me a memory trick for "${name}".` },
        ].map((c) => (
          <button
            key={c.label}
            onClick={() => { onAction(c.prompt); onClose(); }}
            className="rounded-full border border-border bg-background px-2 py-0.5 text-[11px] text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function IconButton({ onClick, label, children }: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button" onClick={onClick} aria-label={label} title={label}
      className="inline-flex items-center justify-center rounded-md p-1.5 min-h-9 min-w-9 text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

function ToolbarButton({ icon: Icon, label, onClick, prompt, onAction, onBefore }: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick?: () => void;
  prompt?: string;
  onAction?: (p: string) => void;
  onBefore?: () => void;
}) {
  const { busy, lastPrompt } = useRamanBus();
  const active = !!prompt && busy && lastPrompt === prompt;
  const disabled = !!prompt && busy && !active;
  const handle = () => {
    if (disabled) return;
    onBefore?.();
    if (prompt) dispatchAction(prompt, onAction, label);
    else onClick?.();
  };
  return (
    <button
      type="button" onClick={handle} disabled={disabled} aria-pressed={active} aria-label={label}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[.97] touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground hover:bg-muted"}`}
    >
      <Icon className={`size-3.5 ${active ? "text-primary animate-pulse" : "text-muted-foreground"}`} />
      <span>{label}</span>
    </button>
  );
}

function Chip({ icon: Icon, label, prompt, onAction, pill }: {
  icon?: React.ComponentType<{ className?: string }>;
  label: string;
  prompt: string;
  onAction?: (p: string) => void;
  pill?: boolean;
}) {
  const { busy, lastPrompt } = useRamanBus();
  const active = busy && lastPrompt === prompt;
  const disabled = busy && !active;
  return (
    <button
      type="button" onClick={() => { if (!disabled) dispatchAction(prompt, onAction, label); }} disabled={disabled} aria-pressed={active}
      className={`inline-flex items-center gap-1.5 rounded-full border ${pill ? "px-3" : "px-2.5"} py-1 text-xs transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring active:scale-[.97] touch-manipulation disabled:opacity-50 disabled:cursor-not-allowed ${active ? "border-primary bg-primary/10 text-primary" : "border-border bg-background text-foreground hover:bg-muted"}`}
    >
      {Icon && <Icon className={`size-3.5 ${active ? "text-primary animate-pulse" : "text-muted-foreground"}`} />}
      <span>{label}</span>
    </button>
  );
}


// ————————————————————————————————————————————————
// Drawing skeleton (unchanged)
// ————————————————————————————————————————————————
export function SvgDrawingSkeleton() {
  return (
    <figure
      className="not-prose my-4 rounded-2xl border border-border bg-card shadow-sm overflow-hidden animate-fade-in motion-reduce:animate-none"
      role="status" aria-live="polite" aria-label="Drawing diagram"
    >
      <div className="relative flex flex-col items-center justify-center gap-3 p-8 min-h-[220px] bg-gradient-to-br from-muted/40 to-background">
        <div className="relative h-24 w-full max-w-sm overflow-hidden rounded-xl bg-muted">
          <div className="absolute inset-0 animate-[shimmer_1.6s_linear_infinite] motion-reduce:animate-none bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.35),transparent)] bg-[length:200%_100%]" />
          <svg aria-hidden="true" className="absolute inset-0 h-full w-full text-muted-foreground/40" viewBox="0 0 200 80" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M10 60 Q 50 10, 100 40 T 190 30" className="[stroke-dasharray:220] [stroke-dashoffset:220] animate-[dash_2.2s_ease-in-out_infinite] motion-reduce:animate-none" />
          </svg>
        </div>
        <div className="text-center">
          <div className="text-sm font-medium text-foreground">Drawing diagram…</div>
          <div className="text-xs text-muted-foreground">Creating educational illustration</div>
        </div>
      </div>
      <style>{`
        @keyframes shimmer { 0% { background-position: -100% 0 } 100% { background-position: 200% 0 } }
        @keyframes dash { 0% { stroke-dashoffset: 220 } 60% { stroke-dashoffset: 0 } 100% { stroke-dashoffset: -220 } }
      `}</style>
    </figure>
  );
}
