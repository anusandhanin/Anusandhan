/**
 * Mind Maps V4 — Mini analytics bar.
 *
 * Compact strip that sits above the canvas. All metrics animate on
 * change using framer's number spring; nothing is fetched here — the
 * route memoises a snapshot from `computeAnalytics`.
 */

import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  Clock,
  Layers,
  Link2,
  Radar,
  Sparkles,
  Timer,
} from "lucide-react";
import type { AnalyticsSnapshot } from "@/lib/mind-maps/v4/analytics";
import { prefersReducedMotion } from "@/lib/mind-maps/v4/a11y";

interface AnalyticsBarProps {
  snapshot: AnalyticsSnapshot;
  compact?: boolean;
}

export function AnalyticsBar({ snapshot, compact }: AnalyticsBarProps) {
  const reduce = prefersReducedMotion();
  const items: Array<{ label: string; value: string; icon: React.ReactNode; tone?: "warn" }> = [
    { label: "Nodes", value: fmt(snapshot.nodes), icon: <Layers className="size-3.5" /> },
    { label: "Connections", value: fmt(snapshot.connections), icon: <Link2 className="size-3.5" /> },
    { label: "Mastery", value: `${snapshot.masteryPct}%`, icon: <Sparkles className="size-3.5" /> },
    { label: "Coverage", value: `${snapshot.coveragePct}%`, icon: <Radar className="size-3.5" /> },
    {
      label: "Weak areas",
      value: fmt(snapshot.weakAreas),
      icon: <AlertTriangle className="size-3.5" />,
      tone: snapshot.weakAreas > 0 ? "warn" : undefined,
    },
    {
      label: "Revision due",
      value: fmt(snapshot.revisionDue),
      icon: <Clock className="size-3.5" />,
      tone: snapshot.revisionDue > 0 ? "warn" : undefined,
    },
    {
      label: "Est. study",
      value: `${snapshot.estimatedStudyMinutes}m`,
      icon: <Timer className="size-3.5" />,
    },
  ];

  return (
    <div
      role="region"
      aria-label="Mind map analytics"
      className={`flex ${
        compact ? "flex-wrap gap-1" : "gap-1.5"
      } rounded-full border border-border/60 bg-card/90 px-2 py-1 shadow-sm backdrop-blur`}
    >
      <div className="hidden items-center gap-1.5 pl-1 pr-2 text-xs font-medium text-muted-foreground sm:flex">
        <Activity className="size-3.5" /> Live
      </div>
      {items.map((item) => (
        <motion.div
          key={item.label}
          layout={!reduce}
          className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${
            item.tone === "warn"
              ? "bg-amber-50 text-amber-800"
              : "bg-muted/60 text-foreground/85"
          }`}
        >
          <span className="opacity-70">{item.icon}</span>
          <span className="font-medium">{item.value}</span>
          <span className="text-muted-foreground">{item.label}</span>
        </motion.div>
      ))}
    </div>
  );
}

function fmt(n: number): string {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(2)}k`;
  return String(n);
}
