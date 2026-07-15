/**
 * Raman Quest — Living World.
 *
 * Themed SVG scene whose state reflects mastery. Pure CSS; reduced-motion
 * safe (no animation without motion-safe). Slots above the Quest Map on
 * the player rail.
 */
import type { QuestTheme } from "@/lib/quest/themes";
import { cn } from "@/lib/utils";
import { MOTION } from "@/lib/motion-tokens";

type Props = {
  theme: QuestTheme;
  /** 0..1 — proportion of quest cleared. */
  progress: number;
};

export function LivingWorld({ theme, progress }: Props) {
  const clamped = Math.max(0, Math.min(1, progress));
  const bloom = 20 + clamped * 60;      // background opacity
  const activation = clamped >= 0.66;   // late-stage glow
  return (
    <div
      role="img"
      aria-label={`${theme.world} — ${Math.round(clamped * 100)}% restored`}
      className={cn(
        "relative h-24 rounded-3xl border border-border overflow-hidden",
        theme.backdropClass,
      )}
    >
      <div
        aria-hidden
        className={cn("absolute inset-0 transition-opacity", MOTION.slow)}
        style={{ opacity: bloom / 100 }}
      >
        <svg viewBox="0 0 400 96" className="w-full h-full" preserveAspectRatio="none">
          {/* Horizon */}
          <line x1="0" y1="72" x2="400" y2="72" stroke="currentColor" strokeOpacity="0.15" />
          {/* Landmarks — reveal as progress grows */}
          {[0.15, 0.35, 0.55, 0.75, 0.9].map((t, i) => {
            const visible = clamped >= t;
            const x = 40 + i * 72;
            return (
              <g key={i} className={cn("transition-opacity", MOTION.slow)} style={{ opacity: visible ? 1 : 0.15 }}>
                <circle cx={x} cy={64} r={6 + i} className={cn(theme.accentClass)} fill="currentColor" fillOpacity={visible ? 0.55 : 0.15} />
                {visible && activation && (
                  <circle cx={x} cy={64} r={12 + i} className={cn(theme.accentClass, "motion-safe:animate-pulse")} fill="currentColor" fillOpacity={0.12} />
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="relative flex h-full items-end justify-between p-3">
        <p className={cn("text-[10px] font-semibold uppercase tracking-widest", theme.accentClass)}>
          {theme.world}
        </p>
        <p className="text-[10px] text-muted-foreground tabular-nums">{Math.round(clamped * 100)}%</p>
      </div>
    </div>
  );
}
