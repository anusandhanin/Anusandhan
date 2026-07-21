// Ask Raman — Smart Milestone celebration toast. Subtle, respects
// prefers-reduced-motion. Auto-dismisses.

import { useEffect } from "react";
import { Award, X } from "lucide-react";
import type { Milestone } from "@/lib/ask-raman/coach";

export function SmartMilestoneToast({ milestone, onClose }: { milestone: Milestone; onClose: () => void }) {
  useEffect(() => {
    const t = window.setTimeout(onClose, 6000);
    return () => window.clearTimeout(t);
  }, [onClose]);

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-6 right-6 z-40 max-w-xs rounded-2xl border border-border bg-card shadow-lg px-3.5 py-3 flex items-start gap-2.5 motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-2"
    >
      <span className="size-9 shrink-0 rounded-xl bg-brand-soft text-brand grid place-items-center">
        <Award className="size-4" />
      </span>
      <div className="min-w-0 flex-1">
        <div className="text-[10.5px] font-semibold uppercase tracking-widest text-muted-foreground">Milestone</div>
        <div className="text-[13px] font-semibold leading-tight">{milestone.title}</div>
        <div className="text-[11.5px] text-muted-foreground leading-snug">{milestone.detail}</div>
      </div>
      <button onClick={onClose} className="size-6 grid place-items-center rounded-full hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" aria-label="Dismiss">
        <X className="size-3.5" />
      </button>
    </div>
  );
}
