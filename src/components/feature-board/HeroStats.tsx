/**
 * Hero statistics — 3 premium stat cards with count-up animation.
 *
 * Numeric values are parsed from `value` (e.g. "458", "91%", "1.2k") and
 * animated with framer-motion springs. Non-numeric values (e.g. "Today")
 * fade in without counting.
 */

import { useEffect, useState } from "react";
import { motion, useReducedMotion, animate } from "framer-motion";
import type { FeatureTheme } from "./tokens";

export interface HeroStat {
  label: string;
  /** Display value — supports "458", "91%", "1.2k", "12/25", or plain text like "Today". */
  value: string;
  /** Optional caption below the value ("+12 this week"). */
  caption?: string;
}

interface HeroStatsProps {
  stats: HeroStat[];
  theme: FeatureTheme;
}

export function HeroStats({ stats, theme }: HeroStatsProps) {
  return (
    <ul
      className="feature-hero-stats"
      style={{
        display: "grid",
        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
        gap: 12,
        margin: 0,
        padding: 0,
        listStyle: "none",
      }}
    >
      {stats.slice(0, 3).map((s) => (
        <StatCard key={s.label} stat={s} theme={theme} />
      ))}

      <style>{`
        @media (max-width: 640px) {
          .feature-hero-stats {
            grid-template-columns: none !important;
            grid-auto-flow: column !important;
            grid-auto-columns: 68% !important;
            overflow-x: auto;
            padding-bottom: 4px !important;
            scroll-snap-type: x mandatory;
            -webkit-overflow-scrolling: touch;
          }
          .feature-hero-stats > li {
            scroll-snap-align: start;
          }
        }
      `}</style>
    </ul>
  );
}

function StatCard({ stat, theme }: { stat: HeroStat; theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const parsed = parseNumeric(stat.value);
  const [display, setDisplay] = useState<string>(
    parsed && !reduce ? formatNumeric(0, parsed) : stat.value,
  );

  useEffect(() => {
    if (!parsed) {
      setDisplay(stat.value);
      return;
    }
    if (reduce) {
      setDisplay(stat.value);
      return;
    }
    const controls = animate(0, parsed.value, {
      duration: 1.1,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (v) => setDisplay(formatNumeric(v, parsed)),
    });
    return () => controls.stop();
  }, [stat.value, parsed, reduce]);

  return (
    <motion.li
      whileHover={reduce ? undefined : { y: -2 }}
      transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 4,
        padding: "14px 16px",
        borderRadius: 16,
        background: "rgba(255,255,255,0.72)",
        border: `1px solid ${theme.border}`,
        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04), 0 8px 20px -14px rgba(15, 23, 42, 0.08)",
        backdropFilter: "blur(6px)",
        minWidth: 0,
      }}
    >
      <span
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: 0.4,
          textTransform: "uppercase",
          color: "#64748b",
        }}
      >
        {stat.label}
      </span>
      <span
        style={{
          fontSize: "clamp(1.35rem, 2.4vw, 1.75rem)",
          fontWeight: 700,
          lineHeight: 1.1,
          color: theme.ink,
          fontVariantNumeric: "tabular-nums",
          overflow: "hidden",
          textOverflow: "ellipsis",
          whiteSpace: "nowrap",
        }}
      >
        {display}
      </span>
      {stat.caption && (
        <span style={{ fontSize: 12, color: "#94a3b8", lineHeight: 1.3 }}>
          {stat.caption}
        </span>
      )}
    </motion.li>
  );
}

interface Parsed {
  value: number;
  prefix: string;
  suffix: string;
  decimals: number;
  compact: boolean;
}

function parseNumeric(raw: string): Parsed | null {
  const trimmed = raw.trim();
  // Match optional prefix, number (with optional decimals or k/m suffix), optional suffix
  const m = trimmed.match(/^([^\d\-.]*)(-?\d+(?:\.\d+)?)([kKmM])?(.*)$/);
  if (!m) return null;
  const [, prefix, numStr, unit, suffix] = m;
  const base = parseFloat(numStr);
  if (Number.isNaN(base)) return null;
  const multiplier = unit?.toLowerCase() === "m" ? 1_000_000 : unit?.toLowerCase() === "k" ? 1_000 : 1;
  const decimals = numStr.includes(".") ? numStr.split(".")[1].length : 0;
  return {
    value: base * multiplier,
    prefix,
    suffix: (unit ?? "") + suffix,
    decimals,
    compact: Boolean(unit),
  };
}

function formatNumeric(current: number, parsed: Parsed): string {
  if (parsed.compact) {
    const div = parsed.suffix.toLowerCase().startsWith("m") ? 1_000_000 : 1_000;
    const shown = current / div;
    return `${parsed.prefix}${shown.toFixed(Math.max(parsed.decimals, 1))}${parsed.suffix}`;
  }
  if (parsed.decimals > 0) {
    return `${parsed.prefix}${current.toFixed(parsed.decimals)}${parsed.suffix}`;
  }
  return `${parsed.prefix}${Math.round(current).toLocaleString()}${parsed.suffix}`;
}
