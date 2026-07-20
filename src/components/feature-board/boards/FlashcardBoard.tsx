import { motion, useReducedMotion } from "framer-motion";
import { Flip, ProgressFill, Floating, Rotating } from "../animations/primitives";
import type { FeatureTheme } from "../tokens";

export function FlashcardBoard({ theme }: { theme: FeatureTheme }) {
  const reduce = useReducedMotion();
  const faceStyle = (bg: string, color: string) => ({
    width: "100%",
    height: "100%",
    borderRadius: 20,
    background: bg,
    color,
    display: "grid",
    placeItems: "center",
    fontWeight: 700,
    fontSize: 22,
    padding: 20,
    textAlign: "center" as const,
    boxShadow: `0 20px 40px -18px ${theme.glow}`,
    border: `1px solid ${theme.border}`,
  });

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      {/* stacked cards behind */}
      <div style={{ position: "absolute", top: "22%", left: "26%", right: "26%", bottom: "36%" }}>
        <div style={{ position: "absolute", inset: 0, transform: "translate(10px,10px) rotate(4deg)", ...faceStyle(theme.tint, theme.ink) }} />
        <div style={{ position: "absolute", inset: 0, transform: "translate(-8px,6px) rotate(-3deg)", ...faceStyle("#fff", theme.ink) }} />
        <Flip
          duration={7}
          front={<div style={faceStyle("#fff", theme.ink)}>Q. Article 21?</div>}
          back={<div style={faceStyle(theme.accent, "#fff")}>A. Right to Life</div>}
          style={{ position: "absolute", inset: 0 }}
        />
      </div>

      {/* Confidence bar */}
      <div style={{ position: "absolute", left: "16%", right: "16%", bottom: "20%" }}>
        <div style={{ fontSize: 10, color: theme.ink, marginBottom: 6, fontWeight: 600, letterSpacing: 0.4 }}>
          MEMORY STRENGTH
        </div>
        <ProgressFill color={theme.accent} height={8} duration={7} />
      </div>

      {/* difficulty badges */}
      <div style={{ position: "absolute", bottom: "8%", left: 0, right: 0, display: "flex", justifyContent: "center", gap: 10 }}>
        {["Easy", "Good", "Hard"].map((b, i) => (
          <Floating key={b} amplitude={3} duration={5 + i} delay={i * 0.4}>
            <div
              style={{
                fontSize: 10,
                fontWeight: 700,
                padding: "5px 12px",
                borderRadius: 999,
                background: i === 1 ? theme.accent : theme.tint,
                color: i === 1 ? "#fff" : theme.ink,
                boxShadow: `0 6px 14px -8px ${theme.glow}`,
              }}
            >
              {b}
            </div>
          </Floating>
        ))}
      </div>

      {/* spaced repetition rotating ring */}
      <Rotating duration={30} style={{ position: "absolute", top: "6%", right: "6%" }}>
        <div
          style={{
            width: 54,
            height: 54,
            borderRadius: 999,
            border: `2px dashed ${theme.accent}`,
            opacity: 0.55,
          }}
        />
      </Rotating>

      {/* sparkles */}
      {!reduce &&
        [0, 1, 2].map((i) => (
          <motion.div
            key={i}
            style={{
              position: "absolute",
              top: `${20 + i * 20}%`,
              left: `${10 + i * 6}%`,
              width: 6,
              height: 6,
              borderRadius: 999,
              background: theme.accent,
            }}
            animate={{ opacity: [0, 1, 0], scale: [0.6, 1.2, 0.6] }}
            transition={{ duration: 3 + i, repeat: Infinity, delay: i * 0.6, ease: [0.4, 0, 0.2, 1] }}
          />
        ))}
    </div>
  );
}
