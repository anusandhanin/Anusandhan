// Motion primitives shared across every board.
// Slow, elegant, meaningful. Loop forever. No sudden jumps.

import { motion, useReducedMotion, type MotionProps } from "framer-motion";
import type { PropsWithChildren, CSSProperties, ReactNode } from "react";

const EASE = [0.4, 0, 0.2, 1] as const;

type FloatProps = PropsWithChildren<{
  amplitude?: number;
  duration?: number;
  delay?: number;
  style?: CSSProperties;
  className?: string;
}>;

/** Gentle vertical float — 5-6s loop */
export function Floating({
  children,
  amplitude = 6,
  duration = 6,
  delay = 0,
  style,
  className,
}: FloatProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      animate={
        reduce
          ? {}
          : { y: [0, -amplitude, 0, amplitude, 0] }
      }
      transition={{ duration, ease: EASE, repeat: Infinity, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Soft opacity/scale pulse — 4s loop */
export function Pulse({
  children,
  duration = 4,
  delay = 0,
  style,
  className,
  scale = 1.04,
}: FloatProps & { scale?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      animate={reduce ? {} : { scale: [1, scale, 1], opacity: [0.85, 1, 0.85] }}
      transition={{ duration, ease: EASE, repeat: Infinity, delay }}
    >
      {children}
    </motion.div>
  );
}

/** Slowly rotating glow — 20s loop */
export function Rotating({
  children,
  duration = 20,
  style,
  className,
}: FloatProps) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      className={className}
      style={style}
      animate={reduce ? {} : { rotate: [0, 360] }}
      transition={{ duration, ease: "linear", repeat: Infinity }}
    >
      {children}
    </motion.div>
  );
}

/** SVG path draw — 5s loop */
export function DrawPath({
  d,
  stroke,
  strokeWidth = 2,
  duration = 5,
  delay = 0,
  dashed = false,
}: {
  d: string;
  stroke: string;
  strokeWidth?: number;
  duration?: number;
  delay?: number;
  dashed?: boolean;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.path
      d={d}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      fill="none"
      strokeDasharray={dashed ? "4 6" : undefined}
      initial={reduce ? { pathLength: 1 } : { pathLength: 0, opacity: 0 }}
      animate={
        reduce
          ? { pathLength: 1, opacity: 1 }
          : { pathLength: [0, 1, 1, 0], opacity: [0, 1, 1, 0] }
      }
      transition={{
        duration,
        ease: EASE,
        repeat: Infinity,
        delay,
        times: [0, 0.4, 0.8, 1],
      }}
    />
  );
}

/** Progress fill bar — 6s loop */
export function ProgressFill({
  color,
  height = 6,
  duration = 6,
  delay = 0,
  radius = 999,
}: {
  color: string;
  height?: number;
  duration?: number;
  delay?: number;
  radius?: number;
}) {
  const reduce = useReducedMotion();
  return (
    <div
      style={{
        height,
        width: "100%",
        borderRadius: radius,
        background: "rgba(15, 23, 42, 0.06)",
        overflow: "hidden",
      }}
    >
      <motion.div
        style={{ height: "100%", background: color, borderRadius: radius }}
        initial={{ width: "0%" }}
        animate={reduce ? { width: "72%" } : { width: ["0%", "82%", "82%", "0%"] }}
        transition={{
          duration,
          ease: EASE,
          repeat: Infinity,
          delay,
          times: [0, 0.55, 0.85, 1],
        }}
      />
    </div>
  );
}

/** Fade & slide-in wrapper (loops with staggered children) */
export function Stagger({
  children,
  delayChildren = 0,
  staggerChildren = 0.15,
  className,
  style,
}: PropsWithChildren<{
  delayChildren?: number;
  staggerChildren?: number;
  className?: string;
  style?: CSSProperties;
}>) {
  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      animate="visible"
      variants={{
        hidden: {},
        visible: {
          transition: { delayChildren, staggerChildren },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export const fadeUpItem = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.6, ease: EASE } },
};

/** Card flip primitive (Y-axis) */
export function Flip({
  front,
  back,
  duration = 6,
  delay = 0,
  style,
}: {
  front: ReactNode;
  back: ReactNode;
  duration?: number;
  delay?: number;
  style?: CSSProperties;
}) {
  const reduce = useReducedMotion();
  const cardStyle: CSSProperties = {
    position: "absolute",
    inset: 0,
    backfaceVisibility: "hidden",
    WebkitBackfaceVisibility: "hidden",
    borderRadius: 16,
  };
  return (
    <div style={{ position: "relative", perspective: 1200, ...style }}>
      <motion.div
        style={{ position: "relative", width: "100%", height: "100%", transformStyle: "preserve-3d" }}
        animate={reduce ? {} : { rotateY: [0, 0, 180, 180, 360] }}
        transition={{ duration, ease: EASE, repeat: Infinity, delay, times: [0, 0.35, 0.5, 0.85, 1] }}
      >
        <div style={cardStyle}>{front}</div>
        <div style={{ ...cardStyle, transform: "rotateY(180deg)" }}>{back}</div>
      </motion.div>
    </div>
  );
}

/** Common motion props helper */
export function loopProps(reduce: boolean | null, config: MotionProps): MotionProps {
  if (reduce) return { initial: false };
  return config;
}

export { EASE };
