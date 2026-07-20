import { motion, useReducedMotion } from "framer-motion";
import { DrawPath, Stagger, fadeUpItem, ProgressFill } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function LearningBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const chapters = [
    { title: "Foundations", done: true },
    { title: "Core Concepts", done: true },
    { title: "Advanced Theory", done: false, current: true },
    { title: "Case Studies", done: false },
  ];
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* Roadmap path */}
      <svg viewBox="0 0 400 400" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <DrawPath
          d="M60 340 Q 140 260 200 240 T 340 80"
          stroke={theme.accent}
          strokeWidth={3}
          duration={7}
          dashed
        />
      </svg>

      <Stagger staggerChildren={0.25} delayChildren={0.3} style={{ position: "relative", height: "100%" }}>
        {chapters.map((c, i) => {
          const positions = [
            { left: "8%", bottom: "10%" },
            { left: "30%", bottom: "40%" },
            { left: "48%", top: "30%" },
            { right: "6%", top: "8%" },
          ][i];
          return (
            <motion.div
              key={c.title}
              variants={fadeUpItem}
              style={{
                position: "absolute",
                ...positions,
                width: 130,
                padding: 12,
                borderRadius: 14,
                background: c.current ? theme.tint : "#fff",
                border: `1px solid ${c.current ? theme.accent : theme.border}`,
                boxShadow: `0 12px 28px -16px ${theme.glow}`,
              }}
            >
              <div style={{ fontSize: 10, color: theme.ink, fontWeight: 700, letterSpacing: 0.5, marginBottom: 4 }}>
                CH {String(i + 1).padStart(2, "0")}
              </div>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#0f172a", marginBottom: 8 }}>{c.title}</div>
              <ProgressFill color={theme.accent} height={5} duration={7} delay={i * 0.4} />
              {c.done && (
                <div style={{ marginTop: 6, fontSize: 9, fontWeight: 700, color: theme.accent }}>✓ COMPLETE</div>
              )}
            </motion.div>
          );
        })}
      </Stagger>

      {/* orbiting bookmark */}
      {!reduce && (
        <motion.div
          style={{ position: "absolute", top: "50%", left: "50%", width: 16, height: 16, borderRadius: 4, background: theme.accent, marginLeft: -8, marginTop: -8 }}
          animate={{ x: [-60, 60, 60, -60], y: [-40, -20, 30, 10] }}
          transition={{ duration: 10, repeat: Infinity, ease: [0.4, 0, 0.2, 1] }}
        />
      )}
    </div>
  );
}
