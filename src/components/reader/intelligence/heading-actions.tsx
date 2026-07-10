import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useState } from "react";
import { ListChecks, BookOpen, Wand2, FileText, Sparkles } from "lucide-react";

type HeadingHit = { el: HTMLElement; text: string; rect: DOMRect };

type Props = {
  containerId: string;
  /** Fires when a heading quick-action is clicked. `text` is the heading body. */
  onAction: (
    action: "quiz" | "flashcards" | "mindmap" | "summary" | "explain",
    text: string,
  ) => void;
};

/**
 * Phase C — Inline quick-actions rendered next to every heading in the article.
 * Uses IntersectionObserver so only visible headings render buttons (perf).
 */
export function HeadingActions({ containerId, onAction }: Props) {
  const [visible, setVisible] = useState<HeadingHit[]>([]);

  useEffect(() => {
    const root = document.getElementById(containerId);
    if (!root) return;

    const hs = Array.from(root.querySelectorAll<HTMLElement>("h2, h3"));
    if (hs.length === 0) return;

    // Ensure headings are relative so we can pin actions inline.
    for (const el of hs) if (getComputedStyle(el).position === "static") el.style.position = "relative";

    const seen = new Set<HTMLElement>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) seen.add(e.target as HTMLElement);
        else seen.delete(e.target as HTMLElement);
      }
      const hits: HeadingHit[] = [];
      seen.forEach((el) => {
        hits.push({ el, text: el.textContent?.trim() ?? "", rect: el.getBoundingClientRect() });
      });
      setVisible(hits);
    }, { rootMargin: "-10% 0px -60% 0px", threshold: 0 });

    hs.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [containerId]);

  return (
    <>
      {visible.map((h) => (
        <HeadingPortal key={h.text + h.el.offsetTop} host={h.el} text={h.text} onAction={onAction} />
      ))}
    </>
  );
}

function HeadingPortal({
  host, text, onAction,
}: { host: HTMLElement; text: string; onAction: Props["onAction"] }) {
  return createPortal(
    <span
      className="reader-heading-actions opacity-0 group-hover:opacity-100 inline-flex items-center gap-0.5 ml-2 align-middle transition-opacity"
      contentEditable={false}
    >
      <MiniBtn label="Explain hard parts (R)"    icon={Sparkles}    onClick={() => onAction("explain", text)} />
      <MiniBtn label="Quiz me (Q)"               icon={ListChecks}  onClick={() => onAction("quiz", text)} />
      <MiniBtn label="Flashcards (F)"            icon={BookOpen}    onClick={() => onAction("flashcards", text)} />
      <MiniBtn label="Mind map (M)"              icon={Wand2}       onClick={() => onAction("mindmap", text)} />
      <MiniBtn label="Summary"                   icon={FileText}    onClick={() => onAction("summary", text)} />
    </span>,
    host,
  );
}

function MiniBtn({
  label, icon: Icon, onClick,
}: { label: string; icon: React.ComponentType<{ className?: string }>; onClick: () => void }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="inline-flex items-center justify-center size-6 rounded-md text-muted-foreground/70 hover:text-brand hover:bg-brand/10"
    >
      <Icon className="size-3.5" />
    </button>
  );
}
