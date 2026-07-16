/**
 * SuggestedRevision — a single, contextual revision nudge. Never five.
 * Renders null when there's nothing worth suggesting.
 */
import { Link } from "@tanstack/react-router";
import { RefreshCw, ArrowRight } from "lucide-react";
import { useRamanContext } from "@/lib/raman-context";

function daysSince(iso?: string | null): number | null {
  if (!iso) return null;
  return Math.floor((Date.now() - +new Date(iso)) / 86400000);
}

export function SuggestedRevision() {
  const ctx = useRamanContext();
  const overdue = ctx.si?.revision?.overdue?.[0];
  const weak = ctx.si?.mastery?.weak?.[0];
  const item = overdue ?? weak;
  if (!item) return null;

  const days = daysSince(item.last_practiced_at);
  const reason = overdue && days
    ? `Because you haven't revised ${item.title} for ${days} days.`
    : `Your accuracy on ${item.title} could use a short pass.`;

  return (
    <Link
      to="/raman/tutor"
      className="group flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 shadow-sm hover:border-foreground/20 transition"
      aria-label={`Revise ${item.title}`}
    >
      <div className="size-10 rounded-xl bg-muted grid place-items-center shrink-0">
        <RefreshCw className="size-5 text-foreground" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          Suggested revision
        </div>
        <div className="mt-0.5 text-sm font-semibold truncate">Revise {item.title}</div>
        <div className="text-xs text-muted-foreground truncate">{reason}</div>
      </div>
      <ArrowRight className="size-4 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground" />
    </Link>
  );
}
