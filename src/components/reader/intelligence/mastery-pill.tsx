import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { readReaderMemory } from "@/lib/reader-ai/reader-memory";

type Props = { userId: string; containerId: string; refreshKey?: unknown };

/**
 * Phase D — Subtle mastery pills next to each h2/h3, powered by the existing
 * reader memory. Rendered via portal so the underlying MarkdownView never
 * re-renders and Phase A/B scroll perf is preserved.
 */
export function MasteryPills({ userId, containerId, refreshKey }: Props) {
  const [entries, setEntries] = useState<Array<{ el: HTMLElement; label: string; level: string }>>([]);

  useEffect(() => {
    if (!userId) return;
    const root = document.getElementById(containerId);
    if (!root) return;
    const mem = readReaderMemory(userId);
    const conceptByKey = mem.concepts;
    const hs = Array.from(root.querySelectorAll<HTMLElement>("h2, h3"));
    const next: typeof entries = [];
    for (const el of hs) {
      const text = el.textContent?.trim() || "";
      if (!text) continue;
      const hit = conceptByKey[text.toLowerCase()];
      if (!hit) continue;
      next.push({ el, label: text, level: hit.struggled ? "weak" : hit.revised ? "review" : hit.mastery });
    }
    setEntries(next);
  }, [userId, containerId, refreshKey]);

  return (
    <>
      {entries.map((e, i) => (
        <PillPortal key={`${e.label}-${i}`} host={e.el} level={e.level} />
      ))}
    </>
  );
}

function PillPortal({ host, level }: { host: HTMLElement; level: string }) {
  const tone =
    level === "mastered" ? "text-emerald-600 border-emerald-500/40 bg-emerald-500/10"
    : level === "weak"    ? "text-amber-600 border-amber-500/40 bg-amber-500/10"
    : level === "review"  ? "text-violet-600 border-violet-500/40 bg-violet-500/10"
    : "text-muted-foreground border-border bg-muted";
  return createPortal(
    <span
      contentEditable={false}
      className={`inline-flex items-center align-middle ml-2 text-[10px] font-medium px-1.5 py-0.5 rounded-full border ${tone}`}
      title={`Learning memory: ${level}`}
    >
      {level}
    </span>,
    host,
  );
}
