// Anusandhan PDF design system — shared tokens.
// Every exported PDF (notes, quizzes, flashcards, planners, mind-maps,
// mock-test reports, certificates, infographics, …) reads spacing, colors,
// and typography from this single source so exports feel like they come
// from the same publishing house.

export type RGB = [number, number, number];

export const PDF_BRAND = {
  name: "Anusandhan",
  tagline: "AI learning, beautifully documented.",
};

export const PDF_COLORS = {
  ink: [15, 23, 42] as RGB,          // slate-900
  body: [30, 41, 59] as RGB,         // slate-800
  muted: [100, 116, 139] as RGB,     // slate-500
  faint: [148, 163, 184] as RGB,     // slate-400
  hairline: [226, 232, 240] as RGB,  // slate-200
  surface: [248, 250, 252] as RGB,   // slate-50
  paper: [255, 255, 255] as RGB,
  brand: [37, 99, 235] as RGB,       // blue-600
  brandDeep: [30, 64, 175] as RGB,   // blue-800
  brandSoft: [239, 246, 255] as RGB, // blue-50
  accent: [124, 58, 237] as RGB,     // violet-600
  success: [22, 163, 74] as RGB,
  warning: [202, 138, 4] as RGB,
  danger: [220, 38, 38] as RGB,
} as const;

// A4 portrait defaults in mm. Landscape/letter templates override.
export const PDF_LAYOUT = {
  margin: 16,
  header: 14,
  footer: 12,
  gutter: 6,
  radius: 3,
} as const;

export const PDF_TYPE = {
  h1: 22,
  h2: 16,
  h3: 13,
  body: 10.5,
  small: 9,
  micro: 7.5,
  lead: 12,
  coverTitle: 34,
  coverSub: 14,
} as const;

export const PDF_LINE = {
  body: 1.45,
  heading: 1.2,
} as const;
