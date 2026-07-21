// Ask Raman — Personal Progress Insights.

import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import type { Insight } from "@/lib/ask-raman/coach";

export function PersonalInsights({ items }: { items: Insight[] }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1" aria-label="Personal progress insights">
      {items.map((i, idx) => {
        const Icon = i.tone === "up" ? TrendingUp : i.tone === "warn" ? TrendingDown : Minus;
        const tone =
          i.tone === "up" ? "text-emerald-700" :
          i.tone === "warn" ? "text-amber-700" : "text-muted-foreground";
        return (
          <li key={idx} className="text-[12px] inline-flex items-center gap-1.5">
            <Icon className={`size-3.5 ${tone}`} /> <span>{i.title}</span>
          </li>
        );
      })}
    </ul>
  );
}
