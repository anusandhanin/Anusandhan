import { motion, useReducedMotion } from "framer-motion";

/**
 * Animated ring that renders a value between 0–100. Purely presentational,
 * SVG-based, motion-safe. Used by note cards and revision cards.
 */
export function ProgressRing({
  value,
  size = 44,
  stroke = 4,
  track = "text-emerald-100",
  fill = "text-emerald-500",
  label,
}: {
  value: number;
  size?: number;
  stroke?: number;
  track?: string;
  fill?: string;
  label?: string;
}) {
  const reduce = useReducedMotion();
  const clamped = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2} cy={size / 2} r={r}
          strokeWidth={stroke} className={track} stroke="currentColor" fill="transparent"
        />
        <motion.circle
          cx={size / 2} cy={size / 2} r={r}
          strokeWidth={stroke} className={fill} stroke="currentColor" fill="transparent"
          strokeLinecap="round"
          strokeDasharray={c}
          initial={reduce ? { strokeDashoffset: offset } : { strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-[10px] font-semibold text-canvas-ink/70 tabular-nums">
        {label ?? `${Math.round(clamped)}%`}
      </div>
    </div>
  );
}
