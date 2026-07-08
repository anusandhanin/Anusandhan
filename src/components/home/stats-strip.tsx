import { useEffect, useRef, useState } from "react";

const STATS = [
  { value: 2_400_000, label: "Learning sessions", suffix: "+" },
  { value: 18_600_000, label: "Questions solved", suffix: "+" },
  { value: 320_000, label: "Notes created", suffix: "+" },
  { value: 940_000, label: "Study hours", suffix: "+" },
];

function useInViewCounter(target: number, durationMs = 1400) {
  const [value, setValue] = useState(0);
  const ref = useRef<HTMLDivElement | null>(null);
  const started = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting && !started.current) {
          started.current = true;
          const start = performance.now();
          const step = (now: number) => {
            const p = Math.min(1, (now - start) / durationMs);
            const eased = 1 - Math.pow(1 - p, 3);
            setValue(Math.round(target * eased));
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
        }
      });
    }, { threshold: 0.4 });
    io.observe(el);
    return () => io.disconnect();
  }, [target, durationMs]);
  return { ref, value };
}

function Stat({ target, label, suffix }: { target: number; label: string; suffix: string }) {
  const { ref, value } = useInViewCounter(target);
  const display = value >= 1_000_000 ? `${(value / 1_000_000).toFixed(1)}M` : value >= 1_000 ? `${(value / 1_000).toFixed(0)}K` : value.toString();
  return (
    <div ref={ref} className="text-center">
      <div className="font-heading text-4xl sm:text-5xl font-bold text-foreground tabular-nums">{display}<span className="text-[oklch(0.55_0.22_300)]">{suffix}</span></div>
      <div className="mt-2 text-sm text-muted-foreground">{label}</div>
    </div>
  );
}

export function StatsStrip() {
  return (
    <section className="max-w-7xl mx-auto px-6 lg:px-10 py-14">
      <div className="rounded-[2rem] bg-gradient-to-br from-white via-[oklch(0.98_0.01_235)] to-[oklch(0.97_0.03_300)] border border-border shadow-soft p-8 lg:p-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {STATS.map((s) => (
            <Stat key={s.label} target={s.value} label={s.label} suffix={s.suffix} />
          ))}
        </div>
      </div>
    </section>
  );
}
