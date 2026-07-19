/**
 * Shared TypeScript contracts for the Infographics Studio.
 * The route file re-defines matching runtime types today; consolidate here
 * as the studio is broken into modules.
 */

export type VisualType =
  | "flowchart" | "timeline" | "mindmap" | "process" | "hierarchy"
  | "comparison-table" | "comparison-cards" | "tree" | "cause-effect"
  | "cycle" | "pyramid" | "funnel" | "concept-network" | "matrix"
  | "flash-summary" | "revision-sheet" | "formula-sheet" | "cheatsheet"
  | "anatomy" | "engineering-process" | "algorithm-flow" | "decision-tree"
  | "study-poster" | "exam-card" | "infographic-notes";

export type PaperSize = "A4" | "A3" | "letter" | "poster" | "instagram" | "presentation" | "mobile" | "flashcard";
export type Orientation = "portrait" | "landscape";

export type DesignTheme =
  | "minimal" | "modern" | "notebook" | "academic" | "apple" | "brilliant"
  | "dark" | "pastel" | "colorful" | "corporate" | "poster" | "magazine"
  | "glass" | "monochrome" | "exam-sheet";

export type PaletteId =
  | "ocean" | "forest" | "sunset" | "royal-blue" | "emerald" | "lavender"
  | "minimal-black" | "warm-beige" | "medical-green" | "engineering-blue"
  | "upsc-classic" | "pastel";

export interface GenerationRequest {
  topic: string;
  exam?: string;
  audience?: "beginner" | "intermediate" | "advanced";
  difficulty?: "easy" | "medium" | "hard";
  language?: string;
  theme?: DesignTheme;
  palette?: PaletteId;
  paper?: PaperSize;
  orientation?: Orientation;
  /** When omitted, the AI chooses the best visualization for the topic. */
  visualType?: VisualType;
}
