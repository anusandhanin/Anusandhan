import { memo } from "react";
import type { LucideIcon } from "lucide-react";
import { Flame, Compass, Layers, Trophy } from "lucide-react";
import { cn } from "@/lib/utils";

const AchievementsPanel = memo(function AchievementsPanel({
  streak, chapters, topics,
}: { streak: number; chapters: number; topics: number }) {
  const items: Array<{ label: string; hit: boolean; icon: LucideIcon; tint: string }> = [
    { label: `${streak}-day streak`, hit: streak >= 3, icon: Flame, tint: "text-amber-500 bg-amber-500/10" },
    { label: `${chapters} chapters opened`, hit: chapters >= 1, icon: Compass, tint: "text-primary bg-primary/10" },
    { label: `${topics} topics tracked`, hit: topics >= 5, icon: Layers, tint: "text-violet-500 bg-violet-500/10" },
    { label: "First quiz completed", hit: false, icon: Trophy, tint: "text-emerald-500 bg-emerald-500/10" },
  ];
  return (
    <ul className="space-y-2">
      {items.map((it) => (
        <li key={it.label} className={cn("flex items-center gap-3 rounded-lg border border-border/60 p-2.5", !it.hit && "opacity-60")}>
          <div className={cn("grid size-9 shrink-0 place-items-center rounded-lg", it.tint)}>
            <it.icon className="size-4" aria-hidden />
          </div>
          <div className="text-[12px] font-semibold flex-1 truncate">{it.label}</div>
          {it.hit && <span className="text-[10px] font-bold text-emerald-600">EARNED</span>}
        </li>
      ))}
    </ul>
  );
});

export default AchievementsPanel;
