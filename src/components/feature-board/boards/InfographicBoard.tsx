import { motion, useReducedMotion } from "framer-motion";
import { Floating, DrawPath, Stagger, fadeUpItem, Pulse } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function InfographicBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div
        style={{
          position: "absolute",
          inset: "10% 8%",
          background: "#fff",
          borderRadius: 20,
          border: `1px solid ${theme.border}`,
          padding: 18,
          boxShadow: `0 20px 40px -20px ${theme.glow}`,
          overflow: "hidden",
        }}
      >
        <div style={{ fontSize: 10, letterSpacing: 0.6, fontWeight: 800, color: theme.ink }}>ECONOMY · GDP</div>
        <div style={{ fontSize: 16, fontWeight: 800, color: "#0f172a", marginTop: 4, marginBottom: 12 }}>India's Growth Story</div>

        <Stagger staggerChildren={0.2} delayChildren={0.3} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {[
            { label: "GDP", value: "$4.1T", color: theme.accent },
            { label: "Growth", value: "7.2%", color: theme.ink },
            { label: "Services", value: "54%", color: theme.accent },
            { label: "Exports", value: "$775B", color: theme.ink },
          ].map((k) => (
            <motion.div
              key={k.label}
              variants={fadeUpItem}
              style={{
                padding: 10,
                background: theme.wash,
                borderRadius: 12,
                border: `1px solid ${theme.border}`,
              }}
            >
              <div style={{ fontSize: 9, color: theme.ink, fontWeight: 700, letterSpacing: 0.4 }}>{k.label.toUpperCase()}</div>
              <div style={{ fontSize: 18, fontWeight: 800, color: k.color, marginTop: 2 }}>{k.value}</div>
            </motion.div>
          ))}
        </Stagger>

        <svg viewBox="0 0 200 60" style={{ width: "100%", height: 50, marginTop: 12 }}>
          <DrawPath d="M0 45 L 30 40 L 60 35 L 90 28 L 120 22 L 160 12 L 200 8" stroke={theme.accent} strokeWidth={2} duration={7} />
        </svg>
      </div>

      <Floating amplitude={7} duration={6} style={{ position: "absolute", top: "6%", right: "6%" }}>
        <Pulse duration={4}>
          <div style={{ padding: "5px 10px", borderRadius: 999, background: theme.accent, color: "#fff", fontSize: 10, fontWeight: 800 }}>
            LIVE
          </div>
        </Pulse>
      </Floating>
      <Floating amplitude={6} duration={7} delay={1} style={{ position: "absolute", bottom: "4%", left: "6%" }}>
        <div
          style={{
            padding: "6px 10px",
            borderRadius: 999,
            background: "#fff",
            border: `1px solid ${theme.border}`,
            fontSize: 10,
            fontWeight: 700,
            color: theme.ink,
            boxShadow: `0 8px 18px -10px ${theme.glow}`,
          }}
        >
          Source · MoSPI
        </div>
      </Floating>

      {!reduce && (
        <div
          style={{
            position: "absolute",
            inset: 0,
            backgroundImage: `radial-gradient(${theme.border} 1px, transparent 1px)`,
            backgroundSize: "22px 22px",
            opacity: 0.35,
            pointerEvents: "none",
          }}
        />
      )}
    </div>
  );
}
