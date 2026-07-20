import { motion, useReducedMotion } from "framer-motion";
import { DrawPath, Pulse, Floating } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function MindMapBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const nodes = [
    { x: 90, y: 80, label: "Rights" },
    { x: 310, y: 90, label: "Duties" },
    { x: 70, y: 310, label: "DPSP" },
    { x: 320, y: 310, label: "Amend." },
    { x: 200, y: 40, label: "History" },
    { x: 200, y: 360, label: "Cases" },
  ];
  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <svg viewBox="0 0 400 400" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        {nodes.map((n, i) => (
          <DrawPath
            key={i}
            d={`M200 200 Q ${(200 + n.x) / 2} ${(200 + n.y) / 2 - 20} ${n.x} ${n.y}`}
            stroke={theme.accent}
            strokeWidth={1.6}
            duration={6}
            delay={i * 0.25}
          />
        ))}
      </svg>

      {/* Central node */}
      <Pulse duration={5}>
        <div
          style={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 96,
            height: 96,
            borderRadius: 999,
            background: theme.accent,
            color: "#fff",
            display: "grid",
            placeItems: "center",
            fontWeight: 700,
            fontSize: 13,
            boxShadow: `0 20px 40px -14px ${theme.glow}`,
          }}
        >
          Constitution
        </div>
      </Pulse>

      {/* Leaf nodes */}
      {nodes.map((n, i) => (
        <Floating key={i} amplitude={4} duration={6 + (i % 3)} delay={i * 0.3}
          style={{
            position: "absolute",
            top: n.y - 18,
            left: n.x - 36,
          }}
        >
          <motion.div
            initial={reduce ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.6 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.6 + i * 0.15, duration: 0.6, ease: [0.4, 0, 0.2, 1] }}
            style={{
              width: 72,
              padding: "6px 10px",
              borderRadius: 12,
              background: "#fff",
              border: `1px solid ${theme.border}`,
              boxShadow: `0 8px 20px -10px ${theme.glow}`,
              fontSize: 11,
              fontWeight: 600,
              color: theme.ink,
              textAlign: "center",
            }}
          >
            {n.label}
          </motion.div>
        </Floating>
      ))}
    </div>
  );
}
