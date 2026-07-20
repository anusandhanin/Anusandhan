/**
 * Hero backdrop — subtle grid, blurred circles, tiny drifting particles.
 *
 * All motion is GPU-accelerated (transform/opacity only), pauses under
 * prefers-reduced-motion, and is decorative (aria-hidden).
 */

import { motion, useReducedMotion } from "framer-motion";
import type { FeatureTheme } from "./tokens";

export function HeroBackdrop({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();

  return (
    <div
      aria-hidden
      style={{
        position: "absolute",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        background: `linear-gradient(180deg, ${theme.wash} 0%, rgba(255,255,255,0) 70%)`,
      }}
    >
      {/* Subtle grid */}
      <svg
        width="100%"
        height="100%"
        style={{ position: "absolute", inset: 0, opacity: 0.35 }}
      >
        <defs>
          <pattern id={`grid-${theme.key}`} width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke={theme.border}
              strokeWidth="1"
            />
          </pattern>
          <linearGradient id={`fade-${theme.key}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="white" stopOpacity="0.9" />
            <stop offset="100%" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id={`mask-${theme.key}`}>
            <rect width="100%" height="100%" fill={`url(#fade-${theme.key})`} />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#grid-${theme.key})`}
          mask={`url(#mask-${theme.key})`}
        />
      </svg>

      {/* Blurred colour circles */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, ease: "easeOut" }}
        style={{
          position: "absolute",
          top: "-10%",
          right: "-6%",
          width: 360,
          height: 360,
          borderRadius: "50%",
          background: theme.accent,
          filter: "blur(80px)",
          opacity: 0.14,
        }}
      />
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.2, ease: "easeOut", delay: 0.2 }}
        style={{
          position: "absolute",
          bottom: "-12%",
          left: "-4%",
          width: 280,
          height: 280,
          borderRadius: "50%",
          background: theme.accent,
          filter: "blur(90px)",
          opacity: 0.1,
        }}
      />

      {/* Slow floating soft shapes */}
      {!reduce && (
        <>
          <FloatingShape delay={0} x="12%" y="24%" size={14} color={theme.accent} />
          <FloatingShape delay={1.6} x="82%" y="18%" size={10} color={theme.accent} />
          <FloatingShape delay={0.8} x="70%" y="72%" size={12} color={theme.accent} />
          <FloatingShape delay={2.4} x="24%" y="78%" size={8} color={theme.accent} />
        </>
      )}

      {/* Tiny particles */}
      {!reduce && (
        <>
          {Array.from({ length: 8 }).map((_, i) => (
            <Particle key={i} idx={i} color={theme.accent} />
          ))}
        </>
      )}
    </div>
  );
}

function FloatingShape({
  delay,
  x,
  y,
  size,
  color,
}: {
  delay: number;
  x: string;
  y: string;
  size: number;
  color: string;
}) {
  return (
    <motion.div
      animate={{ y: [0, -12, 0], x: [0, 6, 0] }}
      transition={{
        duration: 8,
        ease: "easeInOut",
        repeat: Infinity,
        delay,
      }}
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: size,
        height: size,
        borderRadius: 6,
        background: color,
        opacity: 0.18,
        willChange: "transform",
      }}
    />
  );
}

function Particle({ idx, color }: { idx: number; color: string }) {
  const positions = [
    { x: 18, y: 12 }, { x: 62, y: 8 }, { x: 88, y: 40 }, { x: 76, y: 82 },
    { x: 32, y: 88 }, { x: 8, y: 60 }, { x: 44, y: 30 }, { x: 92, y: 62 },
  ];
  const p = positions[idx % positions.length];
  return (
    <motion.span
      animate={{ opacity: [0.25, 0.55, 0.25], y: [0, -8, 0] }}
      transition={{
        duration: 4 + (idx % 3),
        repeat: Infinity,
        ease: "easeInOut",
        delay: idx * 0.35,
      }}
      style={{
        position: "absolute",
        left: `${p.x}%`,
        top: `${p.y}%`,
        width: 3,
        height: 3,
        borderRadius: "50%",
        background: color,
        boxShadow: `0 0 8px ${color}`,
        willChange: "transform, opacity",
      }}
    />
  );
}
