// Glass board shell — every feature board uses this container.

import { motion, useReducedMotion } from "framer-motion";
import type { PropsWithChildren } from "react";
import type { FeatureTheme } from "./tokens";
import { Floating, Rotating } from "./animations/primitives";

interface BoardShellProps {
  theme: FeatureTheme;
  size: number;
}

export function BoardShell({
  theme,
  size,
  children,
}: PropsWithChildren<BoardShellProps>) {
  const reduce = useReducedMotion();
  return (
    <div
      style={{
        position: "relative",
        width: size,
        maxWidth: "100%",
        aspectRatio: "1 / 1",
      }}
      aria-hidden="true"
    >
      {/* Ambient halo */}
      <motion.div
        style={{
          position: "absolute",
          inset: -40,
          borderRadius: 999,
          background: `radial-gradient(60% 60% at 50% 50%, ${theme.glow}, transparent 70%)`,
          filter: "blur(30px)",
          pointerEvents: "none",
        }}
        animate={reduce ? {} : { opacity: [0.55, 0.9, 0.55] }}
        transition={{ duration: 7, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
      />

      {/* Rotating faint ring */}
      <Rotating
        style={{
          position: "absolute",
          inset: -10,
          borderRadius: 32,
          pointerEvents: "none",
        }}
        duration={60}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: 32,
            border: `1px dashed ${theme.border}`,
            opacity: 0.6,
          }}
        />
      </Rotating>

      {/* Floating decorative pastel shapes */}
      <Floating amplitude={8} duration={7} style={{ position: "absolute", top: -12, left: -18 }}>
        <div
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            background: theme.tint,
            boxShadow: `0 12px 32px -12px ${theme.glow}`,
          }}
        />
      </Floating>
      <Floating amplitude={10} duration={9} delay={1.2} style={{ position: "absolute", bottom: -10, right: -14 }}>
        <div
          style={{
            width: 28,
            height: 28,
            borderRadius: 999,
            background: theme.tint,
            boxShadow: `0 8px 24px -10px ${theme.glow}`,
          }}
        />
      </Floating>

      {/* Main glass card */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 32,
          background:
            "linear-gradient(180deg, rgba(255,255,255,0.92), rgba(255,255,255,0.78))",
          backdropFilter: "blur(18px)",
          border: `1px solid ${theme.border}`,
          boxShadow: `0 30px 80px -30px ${theme.glow}, 0 8px 24px -12px rgba(15,23,42,0.10)`,
          overflow: "hidden",
        }}
      >
        {/* subtle color wash */}
        <div
          style={{
            position: "absolute",
            inset: 0,
            background: `radial-gradient(120% 80% at 100% 0%, ${theme.wash}, transparent 60%)`,
            pointerEvents: "none",
          }}
        />
        <div style={{ position: "absolute", inset: 0, padding: 28 }}>{children}</div>
      </div>
    </div>
  );
}
