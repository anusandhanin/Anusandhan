// Ask Raman — Inline Artifact preview.
// Renders a compact expandable card for an artifact directly under the
// assistant answer that generated it. Lazy-mounts the full content when
// expanded, exposes Regenerate / Delete / Copy / Open-in-Studio when the
// target studio route exists.
import { memo, useState, lazy, Suspense } from "react";
import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, ChevronUp, RefreshCcw, Trash2, ExternalLink, Copy, Check, Loader2 } from "lucide-react";
import { type Artifact, KIND_META, deleteArtifact } from "@/lib/ask-raman/artifacts";

// Lazy-loaded markdown renderer keeps the initial chat bundle lean.
const Markdown = lazy(async () => {
  const mod = await import("@/components/ai/interactive-message");
  return { default: mod.InteractiveMessage };
});

export type InlineArtifactProps = {
  artifact: Artifact;
  streaming?: boolean;
  streamingText?: string;
  onRegenerate: () => void;
  onDeleted: (id: string) => void;
};

const STUDIO_ROUTE: Partial<Record<Artifact["kind"], string>> = {
  notes: "/notes",
  flashcards: "/ai/flashcards-studio",
  quiz: "/ai/quiz-studio",
  mindmap: "/ai/mind-maps",
  infographic: "/ai/infographics",
  plan: "/ai/study-planner",
};

function InlineArtifactImpl({ artifact, streaming, streamingText, onRegenerate, onDeleted }: InlineArtifactProps) {
  const navigate = useNavigate();
  const [open, setOpen] = useState(!!streaming);
  const [copied, setCopied] = useState(false);
  const meta = KIND_META[artifact.kind];
  const preview = (streaming ? (streamingText ?? "") : artifact.content).split("\n").slice(0, 3).join(" ").slice(0, 140);
  const studio = STUDIO_ROUTE[artifact.kind];

  const copyContent = async () => {
    try {
      await navigator.clipboard.writeText(artifact.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* ignore */ }
  };

  const openStudio = () => {
    if (!studio) return;
    try {
      window.localStorage.setItem("anusandhan.raman.pendingArtifact", JSON.stringify({
        id: artifact.id, kind: artifact.kind, content: artifact.content, title: artifact.title,
      }));
    } catch { /* quota */ }
    void navigate({ to: studio as any }).catch(() => undefined);
  };

  const remove = () => {
    deleteArtifact(artifact.id);
    onDeleted(artifact.id);
  };

  return (
    <div
      className={`mt-3 rounded-2xl border border-border/60 ${meta.tone} overflow-hidden motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-1`}
      aria-label={`${meta.label} preview`}
    >
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="w-full text-left px-3.5 py-2.5 flex items-center gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
      >
        <span className={`size-8 shrink-0 rounded-lg bg-white/70 dark:bg-white/5 grid place-items-center ${meta.ink} text-base`} aria-hidden>
          {meta.icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13px] font-semibold text-foreground truncate">{meta.label} · {artifact.title.replace(new RegExp(`^${meta.label} — `), "")}</span>
          <span className="block text-[11px] text-muted-foreground mt-0.5 truncate">
            {streaming ? "Generating…" : preview || "Tap to open"}
          </span>
        </span>
        {streaming ? (
          <Loader2 className="size-4 animate-spin text-muted-foreground" />
        ) : (
          open ? <ChevronUp className="size-4 text-muted-foreground" /> : <ChevronDown className="size-4 text-muted-foreground" />
        )}
      </button>

      {open && (
        <div className="border-t border-border/60 bg-card/70 dark:bg-white/[0.02]">
          <div className="px-4 py-3 max-h-80 overflow-y-auto text-[13.5px] leading-relaxed">
            <Suspense fallback={<SkeletonRows />}>
              <Markdown id={artifact.id} text={streaming ? (streamingText || "Working…") : artifact.content} onAction={() => undefined} />
            </Suspense>
          </div>
          <div className="border-t border-border/60 px-3 py-2 flex flex-wrap items-center gap-1.5 justify-end">
            {studio && (
              <button
                type="button"
                onClick={openStudio}
                className="inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded-full bg-brand text-brand-foreground font-semibold hover:brightness-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
                aria-label={`Open in ${meta.label} Studio`}
              >
                <ExternalLink className="size-3.5" /> Open in Studio
              </button>
            )}
            <button
              type="button"
              onClick={copyContent}
              aria-label="Copy content"
              className="inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded-full text-muted-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={onRegenerate}
              aria-label="Regenerate"
              className="inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded-full text-muted-foreground hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <RefreshCcw className="size-3.5" /> Regenerate
            </button>
            <button
              type="button"
              onClick={remove}
              aria-label="Delete artifact"
              className="inline-flex items-center gap-1.5 text-[11.5px] px-2.5 py-1 rounded-full text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function SkeletonRows() {
  return (
    <div className="space-y-2" aria-hidden>
      <div className="h-3 rounded bg-muted/70 animate-pulse w-11/12" />
      <div className="h-3 rounded bg-muted/70 animate-pulse w-10/12" />
      <div className="h-3 rounded bg-muted/70 animate-pulse w-8/12" />
    </div>
  );
}

export const InlineArtifact = memo(InlineArtifactImpl);
