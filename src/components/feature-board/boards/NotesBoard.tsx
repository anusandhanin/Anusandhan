import { motion, useReducedMotion } from "framer-motion";
import { Floating, Stagger, fadeUpItem, DrawPath, Pulse } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function NotesBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const stickies: Array<{ pos: React.CSSProperties; tilt: number; w: number; delay: number }> = [
    { pos: { top: "8%", left: "6%" }, tilt: -4, w: 46, delay: 0 },
    { pos: { top: "14%", right: "8%" }, tilt: 3, w: 40, delay: 0.2 },
    { pos: { bottom: "12%", left: "10%" }, tilt: 2, w: 44, delay: 0.35 },
  ];
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* main note card */}
      <Floating amplitude={4} duration={6}>
        <div
          style={{
            position: "absolute",
            top: "18%",
            left: "18%",
            right: "18%",
            bottom: "18%",
            background: "#fff",
            borderRadius: 20,
            border: `1px solid ${theme.border}`,
            boxShadow: "0 20px 40px -20px rgba(15,23,42,0.15)",
            padding: 20,
          }}
        >
          <Stagger staggerChildren={0.25} delayChildren={0.2}>
            {[80, 68, 90, 55].map((w, i) => (
              <motion.div
                key={i}
                variants={fadeUpItem}
                style={{
                  height: 8,
                  width: `${w}%`,
                  borderRadius: 4,
                  background: i === 1 ? theme.tint : "rgba(15,23,42,0.08)",
                  marginBottom: 12,
                  position: "relative",
                }}
              >
                {i === 1 && (
                  <motion.div
                    initial={{ width: 0 }}
                    animate={reduce ? { width: "100%" } : { width: ["0%", "100%", "100%", "0%"] }}
                    transition={{ duration: 5, repeat: Infinity, ease: [0.4, 0, 0.2, 1], times: [0, 0.4, 0.8, 1] }}
                    style={{
                      position: "absolute",
                      bottom: -3,
                      left: 0,
                      height: 3,
                      background: theme.accent,
                      borderRadius: 2,
                    }}
                  />
                )}
              </motion.div>
            ))}
          </Stagger>
          {/* tags */}
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            {["Polity", "GS-II"].map((t, i) => (
              <Pulse key={t} delay={i * 0.6} duration={5}>
                <div
                  style={{
                    fontSize: 10,
                    padding: "4px 10px",
                    borderRadius: 999,
                    background: theme.tint,
                    color: theme.ink,
                    fontWeight: 600,
                  }}
                >
                  {t}
                </div>
              </Pulse>
            ))}
          </div>
        </div>
      </Floating>

      {/* Sticky notes floating around */}
      {stickies.map((s, i) => (
        <Floating key={i} amplitude={7} duration={6 + i} delay={s.delay} style={{ position: "absolute", ...s.pos }}>
          <div
            style={{
              width: s.w,
              height: s.w,
              background: theme.tint,
              borderRadius: 10,
              transform: `rotate(${s.tilt}deg)`,
              boxShadow: `0 10px 24px -10px ${theme.glow}`,
              padding: 6,
            }}
          >
            <div style={{ height: 4, width: "70%", background: theme.accent, borderRadius: 2, opacity: 0.5 }} />
            <div style={{ height: 3, width: "50%", background: theme.accent, borderRadius: 2, marginTop: 4, opacity: 0.35 }} />
          </div>
        </Floating>
      ))}

      {/* connector arrow */}
      <svg
        viewBox="0 0 400 400"
        style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
      >
        <DrawPath d="M70 120 Q 140 80 200 140" stroke={theme.accent} strokeWidth={2} duration={6} />
      </svg>
    </div>
  );
}
