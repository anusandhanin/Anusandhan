/**
 * Mind Maps V4 — Tasteful micro-interactions.
 *
 * Reusable helpers: node hover lift wrapper, soft glow overlay,
 * completion celebration burst, and a tiny particle burst for
 * successful AI generations. All respect prefers-reduced-motion.
 */

import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";

/** Wrap a node card to add a subtle hover lift. */
export function HoverLift({ children, className }: { children: React.ReactNode; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      whileHover={reduce ? undefined : { y: -2, boxShadow: "0 10px 24px -12px rgba(15, 23, 42, 0.18)" }}
      whileTap={reduce ? undefined : { y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/** Soft radial glow around active/selected connections. */
export function ConnectionGlow({ active }: { active: boolean }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className="pointer-events-none absolute inset-0 rounded-full"
      style={{
        background:
          "radial-gradient(circle at center, rgba(251, 191, 36, 0.28) 0%, rgba(251, 191, 36, 0) 65%)",
      }}
      initial={{ opacity: 0 }}
      animate={{ opacity: active ? 1 : 0 }}
      transition={{ duration: reduce ? 0 : 0.35 }}
      aria-hidden
    />
  );
}

interface ParticleBurstProps {
  active: boolean;
  x?: number;
  y?: number;
  onComplete?: () => void;
  tone?: "gold" | "emerald" | "coral";
}

const TONE_COLORS: Record<NonNullable<ParticleBurstProps["tone"]>, string[]> = {
  gold: ["#f59e0b", "#fbbf24", "#fde68a"],
  emerald: ["#059669", "#34d399", "#a7f3d0"],
  coral: ["#f97316", "#fb923c", "#fed7aa"],
};

/** Tiny particle burst — used after successful AI generation. */
export function ParticleBurst({ active, x = 0, y = 0, tone = "gold", onComplete }: ParticleBurstProps) {
  const reduce = useReducedMotion();
  const [seed, setSeed] = useState(0);

  useEffect(() => {
    if (active) setSeed((s) => s + 1);
  }, [active]);

  if (!active || reduce) return null;

  const colors = TONE_COLORS[tone];
  const count = 12;
  const particles = Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2;
    const distance = 32 + Math.random() * 20;
    return {
      id: i,
      dx: Math.cos(angle) * distance,
      dy: Math.sin(angle) * distance,
      color: colors[i % colors.length],
      size: 4 + Math.random() * 4,
    };
  });

  return (
    <div
      key={seed}
      className="pointer-events-none absolute z-50"
      style={{ left: x, top: y }}
      aria-hidden
    >
      {particles.map((p) => (
        <motion.span
          key={p.id}
          initial={{ x: 0, y: 0, opacity: 1, scale: 0.5 }}
          animate={{ x: p.dx, y: p.dy, opacity: 0, scale: 1 }}
          transition={{ duration: 0.7, ease: "easeOut" }}
          onAnimationComplete={p.id === count - 1 ? onComplete : undefined}
          className="absolute block rounded-full"
          style={{ width: p.size, height: p.size, background: p.color }}
        />
      ))}
    </div>
  );
}

/** Branch completion celebration — a single sweeping ring. */
export function BranchCompleteBurst({ active, onComplete }: { active: boolean; onComplete?: () => void }) {
  const reduce = useReducedMotion();
  if (!active || reduce) return null;
  return (
    <motion.div
      initial={{ scale: 0.6, opacity: 0.6 }}
      animate={{ scale: 2.4, opacity: 0 }}
      transition={{ duration: 0.9, ease: "easeOut" }}
      onAnimationComplete={onComplete}
      className="pointer-events-none absolute inset-0 rounded-full border-2 border-emerald-400"
      aria-hidden
    />
  );
}
