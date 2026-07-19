/**
 * Design tokens the studio insists on. All values map to semantic
 * variables defined in src/styles.css — this module exposes typed
 * accessors so components never hardcode magic numbers.
 */

export const spacing = {
  xs: "0.25rem",
  sm: "0.5rem",
  md: "0.75rem",
  lg: "1rem",
  xl: "1.5rem",
  "2xl": "2rem",
  "3xl": "3rem",
} as const;

export const radius = {
  sm: "0.375rem",
  md: "0.625rem",
  lg: "1rem",
  xl: "1.5rem",
  full: "9999px",
} as const;

export const elevation = {
  0: "none",
  1: "var(--shadow-sm, 0 1px 2px rgb(0 0 0 / 0.06))",
  2: "var(--shadow, 0 4px 12px rgb(0 0 0 / 0.06))",
  3: "var(--shadow-lg, 0 12px 32px rgb(0 0 0 / 0.10))",
  4: "var(--shadow-xl, 0 24px 64px rgb(0 0 0 / 0.14))",
} as const;

export const durations = {
  instant: 0,
  fast: 120,
  base: 180,
  slow: 240,
} as const;

export const typography = {
  display: "clamp(2rem, 1.4rem + 2vw, 3rem)",
  h1: "clamp(1.5rem, 1.1rem + 1.2vw, 2rem)",
  h2: "1.25rem",
  body: "0.9375rem",
  caption: "0.8125rem",
  micro: "0.75rem",
} as const;

export const buttonHeights = {
  sm: "1.75rem",
  md: "2.25rem",
  lg: "2.75rem",
} as const;

export const iconSizes = { xs: 12, sm: 14, md: 16, lg: 20, xl: 24 } as const;
