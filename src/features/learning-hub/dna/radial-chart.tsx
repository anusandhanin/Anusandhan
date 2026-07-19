import { useEffect, useState } from "react";

/**
 * Animated radial ring. Deterministic, no external chart lib.
 * `value` 0-100.
 */
export function RadialRing({
  value,
  label,
  hint,
  tone = "text-primary",
  size = 128,
}: {
  value: number;
  label: string;
  hint?: string;
  tone?: string;
  size?: number;
}) {
  const [animated, setAnimated] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setAnimated(value));
    return () => cancelAnimationFrame(id);
  }, [value]);

  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (animated / 100) * c;

  return (
    <div className="flex flex-col items-center text-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            className="text-muted"
            stroke="currentColor"
            strokeWidth={stroke}
            opacity={0.25}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            className={tone}
            stroke="currentColor"
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            style={{ transition: "stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1)" }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="text-2xl font-semibold tabular-nums">{Math.round(animated)}%</div>
          {hint && <div className="text-[10px] text-muted-foreground mt-0.5">{hint}</div>}
        </div>
      </div>
      <div className="mt-2 text-sm font-medium">{label}</div>
    </div>
  );
}

/**
 * Concentric ring chart for a mix of categories, animated in.
 * Larger visual for the DNA hero.
 */
export function RadialMix({
  mix,
  size = 220,
}: {
  mix: Array<{ label: string; value: number; tone: string }>;
  size?: number;
}) {
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    const id = requestAnimationFrame(() => setProgress(1));
    return () => cancelAnimationFrame(id);
  }, []);
  const stroke = 12;
  const gap = 4;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        {mix.map((m, i) => {
          const r = (size - stroke) / 2 - i * (stroke + gap);
          if (r < stroke) return null;
          const c = 2 * Math.PI * r;
          const offset = c - (Math.min(100, m.value) / 100) * c * progress;
          return (
            <g key={m.label}>
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                className="text-muted"
                stroke="currentColor"
                strokeWidth={stroke}
                opacity={0.15}
              />
              <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="currentColor"
                className={toTextTone(m.tone)}
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={offset}
                style={{ transition: `stroke-dashoffset 900ms cubic-bezier(0.22, 1, 0.36, 1) ${i * 80}ms` }}
              />
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function toTextTone(bg: string): string {
  // Map bg-* to text-* so `currentColor` works on the stroke.
  return bg.replace(/^bg-/, "text-");
}
