// Feature Board design tokens
// Each feature owns a single pastel color family. Never mix.

export type FeatureKey =
  | "notes"
  | "mindmaps"
  | "flashcards"
  | "quiz"
  | "mock"
  | "learning"
  | "planner"
  | "analytics"
  | "raman"
  | "infographics";

export interface FeatureTheme {
  key: FeatureKey;
  label: string;
  // Solid accent (buttons, dots)
  accent: string;
  // Soft tint (fills, halos)
  tint: string;
  // Deep ink (headings on white)
  ink: string;
  // Board background wash (very subtle)
  wash: string;
  // Border for glass card
  border: string;
  // Halo/glow color for shadow
  glow: string;
}

export const FEATURE_THEMES: Record<FeatureKey, FeatureTheme> = {
  notes: {
    key: "notes",
    label: "Notes",
    accent: "#84cc16", // lime-500
    tint: "#ecfccb",
    ink: "#3f6212",
    wash: "#f7fee7",
    border: "rgba(132, 204, 22, 0.16)",
    glow: "rgba(132, 204, 22, 0.22)",
  },
  mindmaps: {
    key: "mindmaps",
    label: "Mind Maps",
    accent: "#fb7185", // coral
    tint: "#ffe4e6",
    ink: "#9f1239",
    wash: "#fff1f2",
    border: "rgba(251, 113, 133, 0.18)",
    glow: "rgba(251, 113, 133, 0.22)",
  },
  flashcards: {
    key: "flashcards",
    label: "Flashcards",
    accent: "#a78bfa", // purple
    tint: "#ede9fe",
    ink: "#5b21b6",
    wash: "#f5f3ff",
    border: "rgba(167, 139, 250, 0.18)",
    glow: "rgba(167, 139, 250, 0.24)",
  },
  quiz: {
    key: "quiz",
    label: "Quiz",
    accent: "#fb923c", // orange
    tint: "#ffedd5",
    ink: "#9a3412",
    wash: "#fff7ed",
    border: "rgba(251, 146, 60, 0.18)",
    glow: "rgba(251, 146, 60, 0.22)",
  },
  mock: {
    key: "mock",
    label: "Mock Tests",
    accent: "#eab308", // yellow
    tint: "#fef9c3",
    ink: "#854d0e",
    wash: "#fefce8",
    border: "rgba(234, 179, 8, 0.20)",
    glow: "rgba(234, 179, 8, 0.24)",
  },
  learning: {
    key: "learning",
    label: "Learning Hub",
    accent: "#3b82f6", // blue
    tint: "#dbeafe",
    ink: "#1e40af",
    wash: "#eff6ff",
    border: "rgba(59, 130, 246, 0.18)",
    glow: "rgba(59, 130, 246, 0.22)",
  },
  planner: {
    key: "planner",
    label: "Planner",
    accent: "#14b8a6", // teal
    tint: "#ccfbf1",
    ink: "#115e59",
    wash: "#f0fdfa",
    border: "rgba(20, 184, 166, 0.18)",
    glow: "rgba(20, 184, 166, 0.22)",
  },
  analytics: {
    key: "analytics",
    label: "Analytics",
    accent: "#6366f1", // indigo
    tint: "#e0e7ff",
    ink: "#3730a3",
    wash: "#eef2ff",
    border: "rgba(99, 102, 241, 0.18)",
    glow: "rgba(99, 102, 241, 0.22)",
  },
  raman: {
    key: "raman",
    label: "Ask Raman",
    accent: "#38bdf8", // sky
    tint: "#e0f2fe",
    ink: "#075985",
    wash: "#f0f9ff",
    border: "rgba(56, 189, 248, 0.18)",
    glow: "rgba(56, 189, 248, 0.22)",
  },
  infographics: {
    key: "infographics",
    label: "Infographics",
    accent: "#06b6d4", // cyan
    tint: "#cffafe",
    ink: "#155e75",
    wash: "#ecfeff",
    border: "rgba(6, 182, 212, 0.18)",
    glow: "rgba(6, 182, 212, 0.22)",
  },
};

export const BOARD_SIZES = {
  desktop: 520,
  tablet: 420,
  mobile: 320,
};
