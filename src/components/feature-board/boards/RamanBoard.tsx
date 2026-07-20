import { motion, useReducedMotion } from "framer-motion";
import { Stagger, fadeUpItem, DrawPath, Pulse } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function RamanBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <motion.div
        initial={reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
        style={{
          position: "absolute",
          top: "10%",
          right: "8%",
          maxWidth: "60%",
          padding: "10px 14px",
          background: theme.accent,
          color: "#fff",
          borderRadius: 16,
          borderBottomRightRadius: 4,
          fontSize: 11,
          fontWeight: 600,
          boxShadow: `0 12px 28px -14px ${theme.glow}`,
        }}
      >
        Explain Article 21 in one line
      </motion.div>

      <div style={{ position: "absolute", top: "30%", left: "8%", display: "flex", gap: 4 }}>
        {[0, 1, 2].map((i) => (
          <motion.div
            key={i}
            style={{ width: 8, height: 8, borderRadius: 999, background: theme.tint, border: `1.5px solid ${theme.accent}` }}
            animate={reduce ? {} : { y: [0, -4, 0] }}
            transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.15, ease: [0.4, 0, 0.2, 1] }}
          />
        ))}
      </div>

      <motion.div
        initial={reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.2, duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        style={{
          position: "absolute",
          top: "40%",
          left: "8%",
          maxWidth: "70%",
          padding: "12px 14px",
          background: "#fff",
          borderRadius: 16,
          borderBottomLeftRadius: 4,
          fontSize: 11,
          fontWeight: 600,
          color: "#0f172a",
          border: `1px solid ${theme.border}`,
          boxShadow: `0 12px 28px -14px ${theme.glow}`,
        }}
      >
        Right to life & personal liberty — the beating heart of Part III.
      </motion.div>

      <svg viewBox="0 0 400 400" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}>
        <DrawPath d="M120 300 L 200 340 L 280 300" stroke={theme.accent} strokeWidth={1.6} duration={6} delay={1} />
        <DrawPath d="M200 340 L 200 380" stroke={theme.accent} strokeWidth={1.6} duration={6} delay={1.4} />
      </svg>

      <Stagger staggerChildren={0.3} delayChildren={1.6} style={{ position: "absolute", bottom: "6%", left: 0, right: 0, display: "flex", justifyContent: "space-around" }}>
        {["Maneka", "Puttaswamy", "K.S. India"].map((n) => (
          <motion.div
            key={n}
            variants={fadeUpItem}
            style={{
              padding: "6px 10px",
              background: theme.tint,
              color: theme.ink,
              borderRadius: 10,
              fontSize: 10,
              fontWeight: 700,
              boxShadow: `0 8px 18px -10px ${theme.glow}`,
            }}
          >
            {n}
          </motion.div>
        ))}
      </Stagger>

      <Pulse duration={3.5} style={{ position: "absolute", top: "6%", left: "6%" }}>
        <div style={{ width: 36, height: 36, borderRadius: 999, background: theme.accent, color: "#fff", display: "grid", placeItems: "center", fontWeight: 800, fontSize: 12 }}>R</div>
      </Pulse>
    </div>
  );
}
