import { motion, useReducedMotion } from "framer-motion";
import { Stagger, fadeUpItem, Pulse, ProgressFill } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function PlannerBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const days = Array.from({ length: 21 });
  const tasks = [
    { title: "Polity — Fundamental Rights", done: true },
    { title: "Mock Test · CSAT", done: true },
    { title: "Revision — Modern History", done: false, current: true },
    { title: "Flashcards · Environment", done: false },
  ];
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <div
        style={{
          position: "absolute",
          top: "8%",
          left: "8%",
          right: "8%",
          height: "44%",
          background: "#fff",
          borderRadius: 16,
          border: `1px solid ${theme.border}`,
          padding: 14,
          boxShadow: `0 16px 36px -20px ${theme.glow}`,
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 11, fontWeight: 800, color: theme.ink }}>JUL 2026</div>
          <Pulse duration={3}>
            <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 10, fontWeight: 700, color: theme.accent }}>
              <span style={{ width: 8, height: 8, background: theme.accent, borderRadius: 999 }} /> 12 day streak
            </div>
          </Pulse>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 6 }}>
          {days.map((_, i) => {
            const filled = [0, 1, 2, 3, 5, 7, 8, 10, 11, 13, 14].includes(i);
            const today = i === 14;
            return (
              <motion.div
                key={i}
                initial={reduce ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2 + i * 0.03, duration: 0.4 }}
                style={{
                  aspectRatio: "1/1",
                  borderRadius: 6,
                  background: today ? theme.accent : filled ? theme.tint : "rgba(15,23,42,0.05)",
                  border: today ? `2px solid ${theme.accent}` : "none",
                }}
              />
            );
          })}
        </div>
      </div>

      <Stagger
        staggerChildren={0.2}
        delayChildren={0.4}
        style={{ position: "absolute", bottom: "8%", left: "8%", right: "8%" }}
      >
        {tasks.map((t, i) => (
          <motion.div
            key={t.title}
            variants={fadeUpItem}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "8px 12px",
              marginBottom: 6,
              background: "#fff",
              borderRadius: 10,
              border: `1px solid ${t.current ? theme.accent : theme.border}`,
              boxShadow: t.current ? `0 0 0 3px ${theme.glow}` : "none",
            }}
          >
            <div
              style={{
                width: 16,
                height: 16,
                borderRadius: 5,
                background: t.done ? theme.accent : "transparent",
                border: `1.5px solid ${theme.accent}`,
                color: "#fff",
                fontSize: 10,
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
              }}
            >
              {t.done ? "✓" : ""}
            </div>
            <div style={{ fontSize: 11, fontWeight: 600, color: t.done ? "#94a3b8" : "#0f172a", textDecoration: t.done ? "line-through" : "none" }}>
              {t.title}
            </div>
            {t.current && (
              <div style={{ marginLeft: "auto", width: 60 }}>
                <ProgressFill color={theme.accent} height={4} duration={6} delay={0.5 + i * 0.2} />
              </div>
            )}
          </motion.div>
        ))}
      </Stagger>
    </div>
  );
}
