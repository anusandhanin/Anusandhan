import type { ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { AnimatedFeatureBoard } from "./AnimatedFeatureBoard";
import { FEATURE_THEMES, type FeatureKey } from "./tokens";

const EASE = [0.4, 0, 0.2, 1] as const;

export interface FeatureHeroProps {
  feature: FeatureKey;
  eyebrow?: string;
  title: ReactNode;
  description: ReactNode;
  primaryCta?: ReactNode;
  secondaryCta?: ReactNode;
  className?: string;
}

/**
 * Universal hero: label + heading + description + CTAs on the left,
 * animated feature board on the right. Same proportions everywhere.
 */
export function FeatureHero({
  feature,
  eyebrow,
  title,
  description,
  primaryCta,
  secondaryCta,
  className,
}: FeatureHeroProps) {
  const theme = FEATURE_THEMES[feature];
  const reduce = useReducedMotion();
  const label = eyebrow ?? theme.label;

  return (
    <section
      className={className}
      style={{
        width: "100%",
        display: "grid",
        gap: 48,
        gridTemplateColumns: "minmax(0, 1fr)",
        alignItems: "center",
        padding: "clamp(32px, 6vw, 72px) clamp(20px, 5vw, 64px)",
      }}
    >
      <div
        style={{
          display: "grid",
          gap: 48,
          gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 1fr)",
          alignItems: "center",
        }}
        className="feature-hero-grid"
      >
        {/* LEFT — copy */}
        <motion.div
          initial={reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, ease: EASE }}
          style={{ display: "flex", flexDirection: "column", gap: 20 }}
        >
          <div
            style={{
              alignSelf: "flex-start",
              display: "inline-flex",
              alignItems: "center",
              gap: 8,
              padding: "6px 12px",
              borderRadius: 999,
              background: theme.tint,
              color: theme.ink,
              fontSize: 12,
              fontWeight: 700,
              letterSpacing: 0.4,
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                background: theme.accent,
              }}
            />
            {label}
          </div>

          <h1
            style={{
              fontSize: "clamp(2rem, 4.4vw, 3.4rem)",
              fontWeight: 700,
              lineHeight: 1.05,
              letterSpacing: "-0.02em",
              margin: 0,
              color: "#0f172a",
            }}
          >
            {title}
          </h1>

          <p
            style={{
              fontSize: "clamp(1rem, 1.4vw, 1.125rem)",
              lineHeight: 1.6,
              color: "#475569",
              margin: 0,
              maxWidth: 520,
            }}
          >
            {description}
          </p>

          {(primaryCta || secondaryCta) && (
            <div style={{ display: "flex", gap: 12, flexWrap: "wrap", marginTop: 8 }}>
              {primaryCta}
              {secondaryCta}
            </div>
          )}
        </motion.div>

        {/* RIGHT — board */}
        <motion.div
          initial={reduce ? { opacity: 1, y: 0 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
          style={{ display: "grid", placeItems: "center" }}
        >
          <AnimatedFeatureBoard feature={feature} />
        </motion.div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .feature-hero-grid {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 32px !important;
          }
        }
      `}</style>
    </section>
  );
}
