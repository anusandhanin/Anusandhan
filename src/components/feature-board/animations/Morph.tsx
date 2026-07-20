import { motion, useReducedMotion } from "framer-motion";
import type { CSSProperties } from "react";

/** Slowly morphs border-radius corners to feel alive. */
export function Morph({
  size = 80,
  color,
  duration = 8,
  style,
}: {
  size?: number;
  color: string;
  duration?: number;
  style?: CSSProperties;
}) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      style={{ width: size, height: size, background: color, ...style }}
      animate={
        reduce
          ? { borderRadius: "40%" }
          : {
              borderRadius: [
                "42% 58% 62% 38% / 45% 40% 60% 55%",
                "60% 40% 45% 55% / 55% 60% 40% 45%",
                "42% 58% 62% 38% / 45% 40% 60% 55%",
              ],
            }
      }
      transition={{ duration, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
    />
  );
}
