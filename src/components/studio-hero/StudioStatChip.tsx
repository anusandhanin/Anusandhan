/**
 * Small animated stat pill for the studio hero. Count-up on mount, then
 * settles. Uses the shared feature-board motion vocabulary.
 */
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

interface StudioStatChipProps {
  icon?: LucideIcon;
  label: string;
  /** Value: number counts up, string renders as-is. */
  value?: number | string;
  /** Suffix shown after the value (e.g. "%"). */
  suffix?: string;
  /** Tonal accent, defaults to primary. */
  tone?: "primary" | "success" | "warning" | "warm" | "muted" | "default";
  className?: string;
}

const TONE: Record<NonNullable<StudioStatChipProps["tone"]>, string> = {
  primary: "text-primary",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
  warm: "text-orange-600 dark:text-orange-400",
  muted: "text-muted-foreground",
  default: "text-foreground",
};

export function StudioStatChip({
  icon: Icon,
  label,
  value,
  suffix,
  tone = "primary",
  className,
}: StudioStatChipProps) {
  const reduce = useReducedMotion();
  const isNumeric = typeof value === "number";
  const [display, setDisplay] = useState<number>(reduce || !isNumeric ? (isNumeric ? (value as number) : 0) : 0);

  useEffect(() => {
    if (!isNumeric || reduce) {
      setDisplay(isNumeric ? (value as number) : 0);
      return;
    }
    const target = value as number;
    const start = performance.now();
    const duration = 900;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round(target * eased));
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, reduce, isNumeric]);

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
      className={cn(
        "inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1.5 text-xs font-medium shadow-sm backdrop-blur",
        className,
      )}
    >
      {Icon ? <Icon className={cn("h-3.5 w-3.5", TONE[tone])} /> : null}
      {value != null ? (
        <span className="tabular-nums text-foreground">
          {isNumeric ? display.toLocaleString() : String(value)}
          {suffix ?? ""}
        </span>
      ) : null}
      <span className="text-muted-foreground">{label}</span>
    </motion.div>
  );
}
