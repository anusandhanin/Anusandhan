import { motion, useReducedMotion } from "framer-motion";
import { DrawPath, Stagger, fadeUpItem, Pulse } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function AnalyticsBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const bars = [40, 65, 50, 78, 62, 88, 72];
  const R = 32;
  const C = 2 * Math.PI * R;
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
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 8 }}>
          <div style={{ fontSize: 10, fontWeight: 800, color: theme.ink, letterSpacing: 0.6 }}>ACCURACY TREND</div>
          <Pulse duration={3}>
            <div style={{ fontSize: 10, fontWeight: 800, color: theme.accent }}>↗ +8.2%</div>
          </Pulse>
        </div>
        <svg viewBox="0 0 300 120" style={{ width: "100%", height: "78%" }}>
          <DrawPath d="M10 90 L 60 70 L 110 78 L 160 50 L 210 55 L 260 25 L 290 30" stroke={theme.accent} strokeWidth={2.5} duration={7} />
          <motion.circle
            cx="290" cy="30" r="4" fill={theme.accent}
            initial={reduce ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: [0, 1, 1, 0] }}
            transition={{ duration: 7, repeat: Infinity, times: [0, 0.4, 0.85, 1] }}
          />
        </svg>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: "22%",
          left: "8%",
          width: "48%",
          height: "26%",
          background: "#fff",
          borderRadius: 14,
          border: `1px solid ${theme.border}`,
          padding: 12,
          display: "flex",
          alignItems: "flex-end",
          gap: 6,
        }}
      >
        {bars.map((h, i) => (
          <motion.div
            key={i}
            initial={reduce ? { height: `${h}%` } : { height: "0%" }}
            animate={{ height: [`0%`, `${h}%`, `${h}%`, `0%`] }}
            transition={{ duration: 7, repeat: Infinity, delay: i * 0.1, ease: [0.4, 0, 0.2, 1], times: [0, 0.4, 0.85, 1] }}
            style={{ flex: 1, background: i === 5 ? theme.accent : theme.tint, borderRadius: 4 }}
          />
        ))}
      </div>

      <div style={{ position: "absolute", bottom: "22%", right: "8%", width: "36%", height: "26%", background: "#fff", borderRadius: 14, border: `1px solid ${theme.border}`, display: "grid", placeItems: "center" }}>
        <svg width="80" height="80" viewBox="0 0 80 80">
          <circle cx="40" cy="40" r={R} stroke="rgba(15,23,42,0.06)" strokeWidth="7" fill="none" />
          <motion.circle
            cx="40" cy="40" r={R} stroke={theme.accent} strokeWidth="7" fill="none" strokeLinecap="round"
            strokeDasharray={C}
            initial={{ strokeDashoffset: C }}
            animate={reduce ? { strokeDashoffset: C * 0.3 } : { strokeDashoffset: [C, C * 0.25, C * 0.25, C] }}
            transition={{ duration: 7, repeat: Infinity, ease: [0.4, 0, 0.2, 1], times: [0, 0.4, 0.85, 1] }}
            transform="rotate(-90 40 40)"
          />
          <text x="40" y="45" textAnchor="middle" fontSize="14" fontWeight="800" fill={theme.ink}>75%</text>
        </svg>
      </div>

      <Stagger staggerChildren={0.15} delayChildren={0.3} style={{ position: "absolute", bottom: "6%", left: "8%", right: "8%", display: "flex", gap: 6 }}>
        {["Polity", "History", "Env", "Eco"].map((s) => (
          <motion.div key={s} variants={fadeUpItem} style={{ flex: 1, padding: "6px 8px", background: theme.tint, borderRadius: 8, fontSize: 10, fontWeight: 700, color: theme.ink, textAlign: "center" }}>{s}</motion.div>
        ))}
      </Stagger>
    </div>
  );
}
