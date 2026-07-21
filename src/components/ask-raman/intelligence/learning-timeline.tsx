import { memo } from "react";
import type { TimelineEvent, TimelineKind } from "@/lib/ask-raman/conversation-memory";

const ICONS: Record<TimelineKind, string> = {
  started: "🚀", notes: "📝", flashcards: "🃏", quiz: "❓", mindmap: "🗺️",
  infographic: "📊", plan: "📅", revision: "🔁", upload: "📎", concept: "🧠", summary: "✨",
};

export type LearningTimelineProps = {
  events: TimelineEvent[];
  className?: string;
};

function relative(at: number) {
  const s = Math.floor((Date.now() - at) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

function LearningTimelineImpl({ events, className }: LearningTimelineProps) {
  if (!events.length) return null;
  const sorted = [...events].sort((a, b) => b.at - a.at).slice(0, 12);
  return (
    <section className={`rounded-2xl border border-border/60 bg-card/60 p-3 ${className ?? ""}`} aria-label="Learning journey">
      <div className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground mb-2">Learning Journey</div>
      <ol className="relative pl-4 space-y-2 before:absolute before:left-1.5 before:top-1 before:bottom-1 before:w-px before:bg-border">
        {sorted.map((e) => (
          <li key={e.id} className="relative">
            <span className="absolute -left-3 top-0.5 grid place-items-center size-4 rounded-full bg-card border border-border text-[10px]" aria-hidden>{ICONS[e.kind]}</span>
            <div className="text-[12.5px] text-foreground/85 leading-tight">{e.label}</div>
            <div className="text-[10.5px] text-muted-foreground">{relative(e.at)}</div>
          </li>
        ))}
      </ol>
    </section>
  );
}
export const LearningTimeline = memo(LearningTimelineImpl);
