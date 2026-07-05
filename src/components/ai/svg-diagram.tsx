// Phase 26 — Premium SVG diagram card with interactive controls.
// Wraps a sanitized SVG string (already DOMPurify-cleaned by MarkdownView)
// in a rounded card with zoom, fullscreen, download, and copy actions plus
// AI study chips. Fully keyboard-accessible and reduced-motion friendly.
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ZoomIn, ZoomOut, Maximize2, Minimize2, Download, ImageDown, Copy, Check,
  Brain, BookOpen, HelpCircle, FileText, Target, Wand2, Globe, Puzzle,
  RefreshCw, Palette,
} from "lucide-react";

type Props = {
  svg: string;
  onAction?: (prompt: string) => void;
  title?: string;
};

const ACTION_CHIPS: Array<{ icon: React.ComponentType<{ className?: string }>; label: string; prompt: string }> = [
  { icon: Brain, label: "Explain this diagram", prompt: "Explain this diagram in detail." },
  { icon: BookOpen, label: "Label every part", prompt: "Label every part of this diagram." },
  { icon: HelpCircle, label: "Quiz me on this", prompt: "Quiz me on this diagram." },
  { icon: FileText, label: "Generate notes", prompt: "Generate concise notes based on this diagram." },
  { icon: Target, label: "Practice questions", prompt: "Give me practice questions based on this diagram." },
  { icon: Wand2, label: "Simplify diagram", prompt: "Simplify this diagram for a beginner." },
  { icon: Globe, label: "Real-world example", prompt: "Share a real-world example that uses this diagram." },
  { icon: Puzzle, label: "Memory trick", prompt: "Give me a memory trick to remember this diagram." },
  { icon: RefreshCw, label: "Redraw differently", prompt: "Redraw this diagram from a different angle." },
  { icon: Palette, label: "Colored version", prompt: "Redraw this diagram with a clearer color scheme." },
];

function dispatchAction(prompt: string, onAction?: (p: string) => void) {
  if (onAction) return onAction(prompt);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("raman:action", { detail: prompt }));
  }
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function SvgDiagram({ svg, onAction, title = "Raman diagram" }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [fullscreen]);

  const zoomIn = () => setScale((s) => Math.min(4, +(s + 0.25).toFixed(2)));
  const zoomOut = () => setScale((s) => Math.max(0.5, +(s - 0.25).toFixed(2)));

  const downloadSvg = () => {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    downloadBlob(blob, "raman-diagram.svg");
  };

  const downloadPng = async () => {
    try {
      const svgEl = containerRef.current?.querySelector("svg");
      if (!svgEl) return;
      const clone = svgEl.cloneNode(true) as SVGSVGElement;
      if (!clone.getAttribute("xmlns")) clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
      const rect = svgEl.getBoundingClientRect();
      const w = Math.max(1, Math.round(rect.width || svgEl.clientWidth || 800));
      const h = Math.max(1, Math.round(rect.height || svgEl.clientHeight || 600));
      const source = new XMLSerializer().serializeToString(clone);
      const url = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(source)))}`;
      const img = new Image();
      img.crossOrigin = "anonymous";
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error("png-render-failed"));
        img.src = url;
      });
      const scaleFactor = Math.min(3, window.devicePixelRatio || 2);
      const canvas = document.createElement("canvas");
      canvas.width = w * scaleFactor;
      canvas.height = h * scaleFactor;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => blob && downloadBlob(blob, "raman-diagram.png"), "image/png");
    } catch {
      // fallback to SVG download if rasterization fails
      downloadSvg();
    }
  };

  const copyDiagram = async () => {
    try {
      await navigator.clipboard.writeText(svg);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const stageClasses = useMemo(
    () =>
      "relative flex justify-center items-center bg-background overflow-auto " +
      "[&_svg]:h-auto [&_svg]:max-w-full [&_svg]:transition-transform [&_svg]:duration-150 motion-reduce:[&_svg]:transition-none",
    [],
  );

  const stageStyle = { ["--svg-scale" as string]: String(scale) } as React.CSSProperties;

  return (
    <>
      <figure
        className="not-prose my-4 rounded-2xl border border-border bg-card shadow-sm overflow-hidden animate-fade-in motion-reduce:animate-none"
        role="group"
        aria-label={title}
      >
        <div
          ref={containerRef}
          className={stageClasses + " min-h-[180px] max-h-[70vh] p-4"}
          style={stageStyle}
          tabIndex={0}
          aria-label={`${title} — use zoom controls below`}
        >
          <div
            style={{ transform: `scale(${scale})`, transformOrigin: "center center", touchAction: "pinch-zoom pan-x pan-y" }}
            className="inline-block"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1">
            <IconButton onClick={zoomOut} label="Zoom out"><ZoomOut className="size-4" /></IconButton>
            <span className="text-xs text-muted-foreground tabular-nums w-10 text-center" aria-live="polite">
              {Math.round(scale * 100)}%
            </span>
            <IconButton onClick={zoomIn} label="Zoom in"><ZoomIn className="size-4" /></IconButton>
            <IconButton onClick={() => setFullscreen(true)} label="Open full screen">
              <Maximize2 className="size-4" />
            </IconButton>
          </div>
          <div className="flex items-center gap-1">
            <IconButton onClick={downloadSvg} label="Download SVG"><Download className="size-4" /></IconButton>
            <IconButton onClick={downloadPng} label="Download PNG"><ImageDown className="size-4" /></IconButton>
            <IconButton onClick={copyDiagram} label={copied ? "Copied" : "Copy diagram"}>
              {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
            </IconButton>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 border-t border-border bg-background/60 px-3 py-2">
          {ACTION_CHIPS.map((c) => {
            const Icon = c.icon;
            return (
              <button
                key={c.label}
                type="button"
                onClick={() => dispatchAction(c.prompt, onAction)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-xs text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors motion-reduce:transition-none"
              >
                <Icon className="size-3.5 text-muted-foreground" />
                <span>{c.label}</span>
              </button>
            );
          })}
        </div>
      </figure>

      {fullscreen && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-background/95 backdrop-blur animate-fade-in motion-reduce:animate-none"
          role="dialog"
          aria-modal="true"
          aria-label={`${title} (full screen)`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-2">
            <span className="text-sm font-medium text-foreground">{title}</span>
            <div className="flex items-center gap-1">
              <IconButton onClick={zoomOut} label="Zoom out"><ZoomOut className="size-4" /></IconButton>
              <span className="text-xs text-muted-foreground tabular-nums w-10 text-center">
                {Math.round(scale * 100)}%
              </span>
              <IconButton onClick={zoomIn} label="Zoom in"><ZoomIn className="size-4" /></IconButton>
              <IconButton onClick={() => setFullscreen(false)} label="Exit full screen">
                <Minimize2 className="size-4" />
              </IconButton>
            </div>
          </div>
          <div className="flex-1 overflow-auto p-6 flex items-center justify-center">
            <div
              style={{ transform: `scale(${scale})`, transformOrigin: "center center", touchAction: "pinch-zoom pan-x pan-y" }}
              className="inline-block [&_svg]:max-w-none [&_svg]:h-auto"
              dangerouslySetInnerHTML={{ __html: svg }}
            />
          </div>
        </div>
      )}
    </>
  );
}

function IconButton({
  onClick, label, children,
}: { onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="inline-flex items-center justify-center rounded-md p-1.5 text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors motion-reduce:transition-none"
    >
      {children}
    </button>
  );
}

export function SvgDrawingSkeleton() {
  return (
    <figure
      className="not-prose my-4 rounded-2xl border border-border bg-card shadow-sm overflow-hidden animate-fade-in motion-reduce:animate-none"
      role="status"
      aria-live="polite"
      aria-label="Drawing diagram"
    >
      <div className="relative flex flex-col items-center justify-center gap-3 p-8 min-h-[220px] bg-gradient-to-br from-muted/40 to-background">
        <div className="relative h-24 w-full max-w-sm overflow-hidden rounded-xl bg-muted">
          <div className="absolute inset-0 animate-[shimmer_1.6s_linear_infinite] motion-reduce:animate-none bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.35),transparent)] bg-[length:200%_100%]" />
          <svg
            aria-hidden="true"
            className="absolute inset-0 h-full w-full text-muted-foreground/40"
            viewBox="0 0 200 80"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          >
            <path
              d="M10 60 Q 50 10, 100 40 T 190 30"
              className="[stroke-dasharray:220] [stroke-dashoffset:220] animate-[dash_2.2s_ease-in-out_infinite] motion-reduce:animate-none"
            />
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
