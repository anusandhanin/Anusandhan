/**
 * Shared types and constants for the Infographic Generation Wizard.
 *
 * Keeping choice catalogs here so every step renders from a single source
 * of truth — swap a label once, it updates everywhere.
 */
import type { VisualType } from "../types";

export type Subject =
  | "Physics" | "Chemistry" | "Biology" | "Mathematics" | "History"
  | "Economics" | "Political Science" | "Computer Science" | "Engineering"
  | "Medical" | "UPSC" | "RPSC" | "SSC" | "NEET" | "JEE" | "Unknown";

export type Audience =
  | "Beginner" | "Intermediate" | "Advanced"
  | "Exam Revision" | "Quick Revision" | "Teacher Presentation";

export type LearningGoal =
  | "Understand" | "Memorize" | "Revise" | "Compare"
  | "Explain" | "Teach Someone" | "Exam Cheat Sheet";

export type ThemeId =
  | "minimal" | "apple" | "academic" | "notebook" | "modern"
  | "pastel" | "dark" | "poster" | "magazine" | "exam-sheet" | "brilliant";

export type PaletteId =
  | "ocean" | "forest" | "sunset" | "emerald" | "royal" | "medical"
  | "engineering" | "pastel" | "minimal" | "monochrome" | "warm-paper";

export type OutputSize =
  | "A4" | "A3" | "Poster" | "Instagram" | "Presentation" | "Flashcard" | "One-Page-Notes";
export type Orientation = "portrait" | "landscape";

export interface WizardState {
  topic: string;
  subject: Subject | null;
  audience: Audience | null;
  goal: LearningGoal | null;
  visual: VisualType | null;
  visualAuto: boolean;      // true = accept the recommendation
  theme: ThemeId;
  palette: PaletteId;
  paper: OutputSize;
  orientation: Orientation;
  step: number;             // 1..8
}

export const INITIAL_STATE: WizardState = {
  topic: "",
  subject: null,
  audience: null,
  goal: null,
  visual: null,
  visualAuto: true,
  theme: "apple",
  palette: "ocean",
  paper: "A4",
  orientation: "portrait",
  step: 1,
};

export const TOPIC_EXAMPLES = [
  "Photosynthesis",
  "Indian Constitution",
  "Pointers",
  "Binary Trees",
  "Organic Reactions",
  "Operating Systems",
  "Sorting Algorithms",
  "Mughal Empire",
  "Cell Division",
];

export const SUBJECTS: { id: Subject; emoji: string }[] = [
  { id: "Physics", emoji: "⚛️" }, { id: "Chemistry", emoji: "🧪" },
  { id: "Biology", emoji: "🧬" }, { id: "Mathematics", emoji: "📐" },
  { id: "History", emoji: "🏛️" }, { id: "Economics", emoji: "📈" },
  { id: "Political Science", emoji: "⚖️" }, { id: "Computer Science", emoji: "💻" },
  { id: "Engineering", emoji: "⚙️" }, { id: "Medical", emoji: "🩺" },
  { id: "UPSC", emoji: "🎯" }, { id: "RPSC", emoji: "📜" },
  { id: "SSC", emoji: "🗂️" }, { id: "NEET", emoji: "🧬" },
  { id: "JEE", emoji: "🧮" }, { id: "Unknown", emoji: "❓" },
];

export const AUDIENCES: { id: Audience; hint: string }[] = [
  { id: "Beginner", hint: "Simple language, more visuals" },
  { id: "Intermediate", hint: "Balanced depth" },
  { id: "Advanced", hint: "Dense, exam-grade" },
  { id: "Exam Revision", hint: "Last-30-day recall" },
  { id: "Quick Revision", hint: "10-minute scan" },
  { id: "Teacher Presentation", hint: "Talking points" },
];

export const GOALS: { id: LearningGoal; hint: string }[] = [
  { id: "Understand", hint: "Build the mental model" },
  { id: "Memorize", hint: "Optimize for recall" },
  { id: "Revise", hint: "Refresh what you know" },
  { id: "Compare", hint: "Side-by-side thinking" },
  { id: "Explain", hint: "For someone else" },
  { id: "Teach Someone", hint: "Presentation-ready" },
  { id: "Exam Cheat Sheet", hint: "Dense one-page reference" },
];

export const VISUAL_TYPES: { id: VisualType; label: string; icon: string }[] = [
  { id: "flowchart", label: "Flowchart", icon: "🔀" },
  { id: "timeline", label: "Timeline", icon: "📅" },
  { id: "hierarchy", label: "Hierarchy", icon: "🧬" },
  { id: "tree", label: "Tree", icon: "🌳" },
  { id: "comparison-cards", label: "Comparison", icon: "⚖️" },
  { id: "cycle", label: "Cycle", icon: "🔁" },
  { id: "concept-network", label: "Concept Map", icon: "🕸️" },
  { id: "mindmap", label: "Mind Map", icon: "🗺️" },
  { id: "matrix", label: "Matrix", icon: "🧮" },
  { id: "pyramid", label: "Pyramid", icon: "🔺" },
  { id: "process", label: "Process", icon: "⚙️" },
  { id: "decision-tree", label: "Decision Tree", icon: "🌿" },
  { id: "algorithm-flow", label: "Algorithm", icon: "🧠" },
  { id: "revision-sheet", label: "Revision Sheet", icon: "📚" },
  { id: "formula-sheet", label: "Formula Sheet", icon: "🧾" },
  { id: "study-poster", label: "Poster", icon: "🖼️" },
  { id: "cheatsheet", label: "Cheat Sheet", icon: "📄" },
  { id: "infographic-notes", label: "Study Notes", icon: "📝" },
  { id: "comparison-table", label: "Comparison Table", icon: "📊" },
  { id: "anatomy", label: "Annotated Diagram", icon: "🫀" },
];

export const THEMES: { id: ThemeId; label: string; bg: string; ink: string; accent: string }[] = [
  { id: "minimal", label: "Minimal", bg: "#ffffff", ink: "#0f172a", accent: "#0ea5e9" },
  { id: "apple", label: "Apple", bg: "#f5f5f7", ink: "#1d1d1f", accent: "#0071e3" },
  { id: "academic", label: "Academic", bg: "#fbf9f2", ink: "#111827", accent: "#7c2d12" },
  { id: "notebook", label: "Notebook", bg: "#fffdf4", ink: "#1f2937", accent: "#2563eb" },
  { id: "modern", label: "Modern", bg: "#ffffff", ink: "#0b0b0b", accent: "#111827" },
  { id: "pastel", label: "Pastel", bg: "#fdf2f8", ink: "#374151", accent: "#ec4899" },
  { id: "dark", label: "Dark", bg: "#0b1220", ink: "#e5e7eb", accent: "#22d3ee" },
  { id: "poster", label: "Poster", bg: "#0f172a", ink: "#f8fafc", accent: "#f97316" },
  { id: "magazine", label: "Magazine", bg: "#fff", ink: "#111", accent: "#dc2626" },
  { id: "exam-sheet", label: "Exam Sheet", bg: "#fefce8", ink: "#111827", accent: "#b91c1c" },
  { id: "brilliant", label: "Brilliant", bg: "#0b1220", ink: "#f8fafc", accent: "#a78bfa" },
];

export const PALETTES: { id: PaletteId; label: string; colors: string[] }[] = [
  { id: "ocean", label: "Ocean", colors: ["#0369a1", "#0ea5e9", "#38bdf8", "#e0f2fe"] },
  { id: "forest", label: "Forest", colors: ["#064e3b", "#059669", "#34d399", "#d1fae5"] },
  { id: "sunset", label: "Sunset", colors: ["#9a3412", "#f97316", "#fb923c", "#ffedd5"] },
  { id: "emerald", label: "Emerald", colors: ["#065f46", "#10b981", "#6ee7b7", "#ecfdf5"] },
  { id: "royal", label: "Royal", colors: ["#1e3a8a", "#3b82f6", "#93c5fd", "#dbeafe"] },
  { id: "medical", label: "Medical", colors: ["#065f46", "#0d9488", "#5eead4", "#f0fdfa"] },
  { id: "engineering", label: "Engineering", colors: ["#1e293b", "#334155", "#94a3b8", "#e2e8f0"] },
  { id: "pastel", label: "Pastel", colors: ["#f9a8d4", "#a7f3d0", "#bfdbfe", "#fde68a"] },
  { id: "minimal", label: "Minimal", colors: ["#111827", "#374151", "#9ca3af", "#f3f4f6"] },
  { id: "monochrome", label: "Monochrome", colors: ["#000000", "#404040", "#a3a3a3", "#f5f5f5"] },
  { id: "warm-paper", label: "Warm Paper", colors: ["#78350f", "#b45309", "#fbbf24", "#fef3c7"] },
];

export const OUTPUTS: { id: OutputSize; label: string; sub: string }[] = [
  { id: "A4", label: "A4", sub: "Standard print" },
  { id: "A3", label: "A3", sub: "Poster print" },
  { id: "Poster", label: "Poster", sub: "Wall size" },
  { id: "Instagram", label: "Instagram", sub: "1080 × 1350" },
  { id: "Presentation", label: "Presentation", sub: "16 : 9 slide" },
  { id: "Flashcard", label: "Flashcard", sub: "Small card" },
  { id: "One-Page-Notes", label: "One-Page Notes", sub: "Dense recap" },
];

/** Map new visual types → existing route TemplateKey. */
export function visualToTemplate(v: VisualType): string {
  const m: Record<string, string> = {
    cycle: "cycle",
    timeline: "timeline",
    hierarchy: "hierarchy",
    tree: "hierarchy",
    "comparison-cards": "comparison",
    "comparison-table": "comparison",
    matrix: "comparison",
    pyramid: "hierarchy",
    process: "process",
    "algorithm-flow": "process",
    flowchart: "process",
    "decision-tree": "process",
    mindmap: "concept",
    "concept-network": "concept",
    "cause-effect": "concept",
    "formula-sheet": "memory",
    "revision-sheet": "revision",
    cheatsheet: "cheatsheet",
    "infographic-notes": "onepage",
    "study-poster": "onepage",
    anatomy: "scientific",
    "engineering-process": "engineering",
    "exam-card": "cheatsheet",
    "flash-summary": "memory",
    funnel: "hierarchy",
  };
  return m[v] ?? "summary";
}

/** Map new palette id → existing route theme id. */
export function paletteToRouteTheme(p: PaletteId): string {
  const m: Record<PaletteId, string> = {
    ocean: "ocean", forest: "forest", sunset: "sunset", emerald: "forest",
    royal: "academy", medical: "forest", engineering: "academy",
    pastel: "violet", minimal: "mono", monochrome: "mono", "warm-paper": "sunset",
  };
  return m[p];
}
