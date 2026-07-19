import { useEffect, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import type { LucideIcon } from "lucide-react";

export type SnapshotItem = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: string; // tailwind text color for icon
  hint?: string;
};

function AnimatedNumber({ value }: { value: number | string }) {
  const [display, setDisplay] = useState<number | string>(
    typeof value === "number" ? 0 : value,
  );
  useEffect(() => {
    if (typeof value !== "number") {
      setDisplay(value);
      return;
    }
    const start = performance.now();
    const from = 0;
    const to = value;
    const dur = 700;
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return <span>{typeof display === "number" ? display.toLocaleString() : display}</span>;
}

export function SnapshotGrid({ items }: { items: SnapshotItem[] }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
      {items.map((it) => (
        <Card
          key={it.label}
          className="border-border/60 bg-gradient-to-br from-card to-background/40 hover:shadow-md hover:-translate-y-0.5 transition-all duration-200"
        >
          <CardContent className="p-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <it.icon className={`h-3.5 w-3.5 ${it.tone ?? "text-primary"}`} />
              <span className="truncate">{it.label}</span>
            </div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">
              <AnimatedNumber value={it.value} />
            </div>
            {it.hint && (
              <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
                {it.hint}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
