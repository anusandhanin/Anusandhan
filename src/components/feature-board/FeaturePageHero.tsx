/**
 * Universal Feature Page Hero — Phase 2 rollout wrapper.
 *
 * Composes:
 *   Backdrop (grid + blurred circles + particles + slow floating shapes)
 *   → Label → Heading → Description → CTAs → HeroStats → AnimatedFeatureBoard
 *
 * Everything is staggered 60–120ms, respects prefers-reduced-motion,
 * lazy-loads the animated board, and pauses off-screen animations.
 */

import { lazy, Suspense, type ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { FEATURE_THEMES, type FeatureKey } from "./tokens";
import { HeroBackdrop } from "./HeroBackdrop";
import { HeroStats, type HeroStat } from "./HeroStats";

const AnimatedFeatureBoard = lazy(() =>
  import("./AnimatedFeatureBoard").then((m) => ({ default: m.AnimatedFeatureBoard })),
);

const EASE = [0.4, 0, 0.2, 1] as const;

export interface FeaturePageHeroProps {
  feature: FeatureKey;
  eyebrow?: string;
  title: ReactNode;
  description: ReactNode;
  primaryCta?: ReactNode;
  secondaryCta?: ReactNode;
  tertiaryCta?: ReactNode;
  stats?: HeroStat[];
  className?: string;
}

export function FeaturePageHero({
  feature,
  eyebrow,
  title,
  description,
  primaryCta,
  secondaryCta,
  tertiaryCta,
  stats,
  className,
}: FeaturePageHeroProps) {
  const theme = FEATURE_THEMES[feature];
  const reduce = useReducedMotion();
  const label = eyebrow ?? theme.label;
  const delays = reduce ? [0, 0, 0, 0, 0, 0] : [0, 0.08, 0.16, 0.24, 0.32, 0.4];

  return (
    <section
      className={className}
      style={{ position: "relative", width: "100%", overflow: "hidden" }}
      aria-label={`${label} overview`}
    >
      <HeroBackdrop theme={theme} />

      <div
        style={{
          position: "relative",
          zIndex: 1,
          display: "grid",
          gridTemplateColumns: "minmax(0, 1.05fr) minmax(0, 1fr)",
          gap: "clamp(32px, 5vw, 56px)",
          alignItems: "center",
          padding: "clamp(28px, 5vw, 64px) clamp(20px, 4vw, 48px)",
        }}
        className="feature-page-hero-grid"
      >
        {/* LEFT — copy + stats */}
        <div style={{ display: "flex", flexDirection: "column", gap: 20, minWidth: 0 }}>
          <motion.div
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE, delay: delays[0] }}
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
              textTransform: "uppercase",
            }}
          >
            <span
              style={{
                width: 6,
                height: 6,
                borderRadius: 999,
                background: theme.accent,
              }}
              aria-hidden
            />
            {label}
          </motion.div>

          <motion.h1
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.65, ease: EASE, delay: delays[1] }}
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
          </motion.h1>

          <motion.p
            initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, ease: EASE, delay: delays[2] }}
            style={{
              fontSize: "clamp(1rem, 1.4vw, 1.125rem)",
              lineHeight: 1.6,
              color: "#475569",
              margin: 0,
              maxWidth: 540,
            }}
          >
            {description}
          </motion.p>

          {(primaryCta || secondaryCta || tertiaryCta) && (
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE, delay: delays[3] }}
              className="feature-page-hero-ctas"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: 12,
                marginTop: 4,
              }}
            >
              {primaryCta}
              {secondaryCta}
              {tertiaryCta && (
                <span style={{ fontSize: 13, color: "#64748b" }}>{tertiaryCta}</span>
              )}
            </motion.div>
          )}

          {stats && stats.length > 0 && (
            <motion.div
              initial={reduce ? { opacity: 1 } : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: EASE, delay: delays[4] }}
              style={{ marginTop: 8 }}
            >
              <HeroStats stats={stats} theme={theme} />
            </motion.div>
          )}
        </div>

        {/* RIGHT — animated board */}
        <motion.div
          initial={reduce ? { opacity: 1 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.75, ease: EASE, delay: delays[5] }}
          style={{ display: "grid", placeItems: "center", minWidth: 0 }}
          className="feature-page-hero-board"
        >
          <Suspense
            fallback={
              <div
                aria-hidden
                style={{
                  width: "min(100%, 520px)",
                  aspectRatio: "1 / 1",
                  borderRadius: 24,
                  background: theme.wash,
                  border: `1px solid ${theme.border}`,
                }}
              />
            }
          >
            <AnimatedFeatureBoard feature={feature} />
          </Suspense>
        </motion.div>
      </div>

      <style>{`
        @media (max-width: 900px) {
          .feature-page-hero-grid {
            grid-template-columns: minmax(0, 1fr) !important;
            gap: 28px !important;
            text-align: left;
          }
          .feature-page-hero-board {
            order: 2;
            transform: scale(0.92);
            transform-origin: center top;
          }
        }
        @media (max-width: 640px) {
          .feature-page-hero-ctas > button,
          .feature-page-hero-ctas > a {
            width: 100%;
          }
        }
      `}</style>
    </section>
  );
}
