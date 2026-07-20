import { motion, useReducedMotion } from "framer-motion";
import { ProgressFill, Pulse, Stagger, fadeUpItem } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function QuizBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const options = ["Article 14", "Article 19", "Article 21", "Article 32"];
  const correct = 2;
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <motion.div
        initial={reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1] }}
        style={{
          position: "absolute",
          inset: "8% 8% 30% 8%",
          background: "#fff",
          borderRadius: 20,
          border: `1px solid ${theme.border}`,
          boxShadow: "0 20px 40px -20px rgba(15,23,42,0.15)",
          padding: 20,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 14 }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: theme.ink, letterSpacing: 0.6 }}>Q 07 / 20</div>
          <Pulse duration={2.5}>
            <div style={{ fontSize: 10, fontWeight: 700, color: theme.accent }}>00:24</div>
          </Pulse>
        </div>
        <div style={{ fontSize: 13, fontWeight: 600, color: "#0f172a", marginBottom: 14, lineHeight: 1.35 }}>
          Right to Life is protected under —
        </div>
        <Stagger staggerChildren={0.2} delayChildren={0.4}>
          {options.map((opt, i) => (
            <motion.div
              key={opt}
              variants={fadeUpItem}
              style={{
                fontSize: 11,
                fontWeight: 600,
                padding: "8px 12px",
                borderRadius: 10,
                marginBottom: 6,
                border: `1px solid ${i === correct ? theme.accent : "rgba(15,23,42,0.08)"}`,
                background: i === correct ? theme.tint : "#fff",
                color: i === correct ? theme.ink : "#334155",
                boxShadow: i === correct ? `0 0 0 3px ${theme.glow}` : "none",
              }}
            >
              {opt}
            </motion.div>
          ))}
        </Stagger>
      </motion.div>

      {/* Score progress */}
      <div style={{ position: "absolute", bottom: "12%", left: "8%", right: "8%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 10, marginBottom: 6, color: theme.ink, fontWeight: 700 }}>
          <span>SCORE</span>
          <span>7 / 20</span>
        </div>
        <ProgressFill color={theme.accent} height={7} duration={7} />
      </div>
    </div>
  );
}
