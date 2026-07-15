/**
 * Raman Quest — Quest Map.
 *
 * Vertical trail of nodes: completed (✓), current (pulsing), locked
 * (fogged). Replaces the linear timeline in the player rail. Purely
 * visual — the player still drives progress. Themed per subject.
 */
import { Check, Lock, Sparkles, Trophy } from "lucide-react";
import type { QuestRoom } from "@/lib/quest/types";
import type { QuestTheme } from "@/lib/quest/themes";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  rooms: QuestRoom[];
  currentIndex: number;
  theme: QuestTheme;
};

export function QuestMap({ rooms, currentIndex, theme }: Props) {
  const Icon = theme.icon;
  return (
    <div
      className={cn(
        "relative rounded-3xl border border-border bg-card p-5 overflow-hidden",
        theme.backdropClass,
      )}
      aria-label="Quest map"
    >
      <div className="flex items-center gap-2 mb-4">
        <Icon className={cn("size-4", theme.accentClass)} aria-hidden />
        <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
          {theme.world}
        </p>
      </div>
      <ol className="relative space-y-3">
        {rooms.map((room, i) => {
          const status: "done" | "current" | "locked" =
            i < currentIndex ? "done" : i === currentIndex ? "current" : "locked";
          const isBoss = room.role === "boss" || i === rooms.length - 1;
          return (
            <li key={room.id} className="flex items-start gap-3">
              <span
                aria-hidden
                className={cn(
                  "mt-0.5 grid place-items-center rounded-full border shrink-0 transition-colors",
                  MOTION.base,
                  "size-8",
                  status === "done" && "border-emerald-500/40 bg-emerald-500/10 text-emerald-600",
                  status === "current" && cn("border-primary/50 bg-primary/10 text-primary motion-safe:animate-pulse"),
                  status === "locked" && "border-border bg-muted/30 text-muted-foreground/60",
                )}
              >
                {status === "done" ? <Check className="size-4" />
                  : status === "locked" ? <Lock className="size-3.5" />
                  : isBoss ? <Trophy className="size-4" />
                  : <Sparkles className="size-3.5" />}
              </span>
              <div className={cn("flex-1 min-w-0", status === "locked" && "opacity-60")}>
                <p className={cn(
                  "text-sm font-semibold leading-tight",
                  status === "current" ? "text-foreground" : "text-foreground/90",
                )}>
                  {isBoss ? "🏆 " : ""}{room.title}
                </p>
                <p className="text-[11px] uppercase tracking-wide text-muted-foreground">
                  {room.role}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
