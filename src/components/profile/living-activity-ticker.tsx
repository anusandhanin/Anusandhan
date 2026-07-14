import { useEffect, useMemo, useState } from "react";
import { Activity, Sparkles, TrendingUp, Flame, Brain, Target } from "lucide-react";

type Item = { icon: React.ComponentType<{ className?: string }>; text: string; tone: string };

export function LivingActivityTicker(props: {
  xpToday: number;
  conceptsToday: number;
  streak: number;
  accuracyDelta: number; // e.g. +3 (%)
  momentum: "rising" | "steady" | "recovering";
}) {
  const items = useMemo<Item[]>(() => {
    const arr: Item[] = [];
    if (props.xpToday > 0) arr.push({ icon: Sparkles, text: `+${props.xpToday} XP earned today`, tone: "text-amber-500" });
    if (props.conceptsToday > 0) arr.push({ icon: Brain, text: `${props.conceptsToday} concept${props.conceptsToday === 1 ? "" : "s"} mastered this session`, tone: "text-violet-500" });
    if (props.streak > 0) arr.push({ icon: Flame, text: `Revision streak extended · ${props.streak} day${props.streak === 1 ? "" : "s"}`, tone: "text-orange-500" });
    if (props.accuracyDelta !== 0) arr.push({ icon: Target, text: `Accuracy ${props.accuracyDelta > 0 ? "improved" : "shifted"} by ${Math.abs(props.accuracyDelta)}%`, tone: props.accuracyDelta > 0 ? "text-emerald-500" : "text-rose-500" });
    arr.push({ icon: TrendingUp, text: `Weekly momentum ${props.momentum}`, tone: "text-sky-500" });
    if (arr.length === 0) arr.push({ icon: Activity, text: "Your identity updates as you study", tone: "text-muted-foreground" });
    return arr;
  }, [props.xpToday, props.conceptsToday, props.streak, props.accuracyDelta, props.momentum]);

  const [i, setI] = useState(0);
  useEffect(() => {
    if (items.length <= 1) return;
    const t = setInterval(() => setI((n) => (n + 1) % items.length), 4200);
    return () => clearInterval(t);
  }, [items.length]);

  const current = items[i];
  const Icon = current.icon;

  return (
    <div className="rounded-2xl border border-border/60 bg-card/70 backdrop-blur px-4 py-3 flex items-center gap-3 overflow-hidden">
      <div className="size-8 rounded-full grid place-items-center bg-muted/60 shrink-0">
        <Icon className={`size-4 ${current.tone}`} />
      </div>
      <div className="relative flex-1 min-w-0 h-5">
        <div key={i} className="absolute inset-0 flex items-center animate-[ticker-in_500ms_ease-out] text-sm text-foreground/90 truncate">
          {current.text}
        </div>
      </div>
      <div className="hidden sm:flex items-center gap-1">
        {items.map((_, k) => (
          <span key={k} className={`h-1 rounded-full transition-all ${k === i ? "w-4 bg-foreground/70" : "w-1 bg-foreground/20"}`} />
        ))}
      </div>
      <style>{`@keyframes ticker-in {
        0% { opacity: 0; transform: translateY(6px); }
        100% { opacity: 1; transform: translateY(0); }
      }`}</style>
    </div>
  );
}
