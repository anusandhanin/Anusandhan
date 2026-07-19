/**
 * Editor shared types + constants — single source of truth for the block
 * model, themes, and templates. The route file re-imports these so that
 * saved infographics stay compatible.
 */

export type TemplateKey =
  | "summary" | "concept" | "timeline" | "process" | "comparison"
  | "hierarchy" | "cycle" | "stats" | "revision" | "cheatsheet"
  | "onepage" | "memory" | "scientific" | "engineering" | "historical"
  | "commerce";

export type BlockKind =
  | "heading" | "subheading" | "text" | "bullet" | "callout" | "stat"
  | "formula" | "definition" | "example" | "tip" | "warning" | "step"
  | "badge" | "divider" | "icon" | "shape" | "chart" | "table" | "image";

export type BlockRole = "primary" | "secondary" | "accent" | "neutral";

export type Block = {
  id: string;
  kind: BlockKind;
  content: string;
  color: string;
  bg?: string;
  icon?: string;
  shape?: string;
  role?: BlockRole;
  locked?: boolean;
  hidden?: boolean;
  z?: number;
  col: number;
  row: number;
  w: number;
  h: number;
};

export type Version = {
  id: string;
  ts: number;
  label?: string;
  snapshot: Block[];
};

export type Infographic = {
  id: string;
  title: string;
  template: TemplateKey;
  theme: string;
  orientation: "portrait" | "landscape";
  blocks: Block[];
  folderId?: string | null;
  pinned?: boolean;
  favorite?: boolean;
  archived?: boolean;
  views: number;
  downloads: number;
  createdAt: number;
  updatedAt: number;
  versions?: Version[];
};

export type ThemeDef = {
  id: string;
  label: string;
  primary: string;
  bg: string;
  accent: string;
};

export const THEMES: ThemeDef[] = [
  { id: "ocean", label: "Ocean", primary: "#0ea5e9", bg: "#f0f9ff", accent: "#7c3aed" },
  { id: "sunset", label: "Sunset", primary: "#f97316", bg: "#fff7ed", accent: "#dc2626" },
  { id: "forest", label: "Forest", primary: "#10b981", bg: "#ecfdf5", accent: "#0891b2" },
  { id: "violet", label: "Violet", primary: "#8b5cf6", bg: "#f5f3ff", accent: "#ec4899" },
  { id: "mono", label: "Mono", primary: "#111827", bg: "#f9fafb", accent: "#6b7280" },
  { id: "academy", label: "Academy", primary: "#1d4ed8", bg: "#eff6ff", accent: "#f59e0b" },
  { id: "notebook", label: "Notebook", primary: "#7c2d12", bg: "#fefce8", accent: "#166534" },
  { id: "dark", label: "Dark", primary: "#a78bfa", bg: "#0f172a", accent: "#22d3ee" },
];

export type PaletteDef = {
  id: string;
  label: string;
  primary: string;
  secondary: string;
  accent: string;
  neutral: string;
  bg: string;
};

export const PALETTES: PaletteDef[] = [
  { id: "ocean", label: "Ocean", primary: "#0ea5e9", secondary: "#0369a1", accent: "#7c3aed", neutral: "#475569", bg: "#f0f9ff" },
  { id: "forest", label: "Forest", primary: "#10b981", secondary: "#047857", accent: "#0891b2", neutral: "#334155", bg: "#ecfdf5" },
  { id: "royal", label: "Royal", primary: "#1d4ed8", secondary: "#3730a3", accent: "#f59e0b", neutral: "#475569", bg: "#eff6ff" },
  { id: "pastel", label: "Pastel", primary: "#a78bfa", secondary: "#f9a8d4", accent: "#7dd3fc", neutral: "#64748b", bg: "#faf5ff" },
  { id: "engineering", label: "Engineering", primary: "#334155", secondary: "#0f172a", accent: "#f97316", neutral: "#64748b", bg: "#f8fafc" },
  { id: "medical", label: "Medical", primary: "#059669", secondary: "#065f46", accent: "#dc2626", neutral: "#475569", bg: "#f0fdf4" },
  { id: "dark", label: "Dark", primary: "#a78bfa", secondary: "#818cf8", accent: "#22d3ee", neutral: "#cbd5e1", bg: "#0f172a" },
  { id: "exam", label: "Exam", primary: "#1e40af", secondary: "#7c2d12", accent: "#b45309", neutral: "#334155", bg: "#fffbeb" },
  { id: "warm", label: "Warm Paper", primary: "#78350f", secondary: "#7c2d12", accent: "#b45309", neutral: "#57534e", bg: "#fef3c7" },
  { id: "minimal", label: "Minimal", primary: "#111827", secondary: "#374151", accent: "#6b7280", neutral: "#9ca3af", bg: "#ffffff" },
];

export const GRID_COLS = 12;

export const uid = () => Math.random().toString(36).slice(2, 10);
