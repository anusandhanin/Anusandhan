import { motion, useReducedMotion } from "framer-motion";
import { Pulse, Floating } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function MockTestBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const bubbles = Array.from({ length: 24 });
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* OMR sheet */}
      <div
        style={{
          position: "absolute",
          top: "10%",
          left: "8%",
          width: "50%",
          bottom: "10%",
          background: "#fff",
          borderRadius: 18,
          border: `1px solid ${theme.border}`,
          boxShadow: "0 20px 40px -20px rgba(15,23,42,0.15)",
          padding: 14,
          display: "grid",
          gridTemplateColumns: "auto 1fr 1fr 1fr 1fr",
          rowGap: 8,
          columnGap: 8,
          alignContent: "start",
        }}
      >
        {bubbles.map((_, i) => {
          const row = Math.floor(i / 4);
          const col = i % 4;
          const filled = (row + col) % 5 === 0;
          return (
            <div key={i} style={{ display: "contents" }}>
              {col === 0 && (
                <div style={{ fontSize: 9, color: "#94a3b8", fontWeight: 700, alignSelf: "center" }}>
                  {String(row + 1).padStart(2, "0")}
                </div>
              )}
              <motion.div
                initial={reduce ? { scale: 1, opacity: 1 } : { scale: 0.4, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ delay: 0.2 + i * 0.03, duration: 0.4 }}
                style={{
                  width: 14,
                  height: 14,
                  borderRadius: 999,
                  border: `1.5px solid ${filled ? theme.accent : "rgba(15,23,42,0.15)"}`,
                  background: filled ? theme.accent : "transparent",
                }}
              />
            </div>
          );
        })}
      </div>

      {/* Right column: timer + percentile */}
      <div style={{ position: "absolute", top: "10%", right: "6%", width: "34%", display: "flex", flexDirection: "column", gap: 12 }}>
        <Pulse duration={2.6}>
          <div
            style={{
              padding: "12px 14px",
              background: "#fff",
              borderRadius: 14,
              border: `1px solid ${theme.border}`,
              boxShadow: "0 8px 20px -14px rgba(15,23,42,0.15)",
            }}
          >
            <div style={{ fontSize: 9, color: theme.ink, fontWeight: 700, letterSpacing: 0.6 }}>TIMER</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: theme.accent, marginTop: 4 }}>01:24:07</div>
          </div>
        </Pulse>

        {/* Progress ring */}
        <div style={{ display: "grid", placeItems: "center", padding: "8px 0" }}>
          <svg width="100" height="100" viewBox="0 0 100 100">
            <circle cx="50" cy="50" r="42" stroke="rgba(15,23,42,0.06)" strokeWidth="8" fill="none" />
            <motion.circle
              cx="50"
              cy="50"
              r="42"
              stroke={theme.accent}
              strokeWidth="8"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 42}
              initial={{ strokeDashoffset: 2 * Math.PI * 42 }}
              animate={reduce ? { strokeDashoffset: 2 * Math.PI * 42 * 0.4 } : { strokeDashoffset: [2 * Math.PI * 42, 2 * Math.PI * 42 * 0.25, 2 * Math.PI * 42 * 0.25, 2 * Math.PI * 42] }}
              transition={{ duration: 7, repeat: Infinity, ease: [0.4, 0, 0.2, 1], times: [0, 0.4, 0.8, 1] }}
              transform="rotate(-90 50 50)"
            />
            <text x="50" y="55" textAnchor="middle" fontSize="16" fontWeight="800" fill={theme.ink}>
              87%
            </text>
          </svg>
        </div>

        <Floating amplitude={4} duration={6}>
          <div
            style={{
              padding: "10px 14px",
              background: theme.tint,
              borderRadius: 12,
              color: theme.ink,
              fontWeight: 700,
              fontSize: 11,
            }}
          >
            Percentile · <span style={{ fontSize: 15 }}>96.4</span>
          </div>
        </Floating>
      </div>
    </div>
  );
}
