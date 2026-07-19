/**
 * Theme + palette engines and auto-layout presets. Every operation is a
 * pure function `Block[] → Block[]` so history/undo stays trivial.
 */
import type { Block, BlockRole, PaletteDef, ThemeDef } from "./shared";
import { GRID_COLS, PALETTES, THEMES } from "./shared";

function inferRole(kind: Block["kind"]): BlockRole {
  if (kind === "heading") return "primary";
  if (kind === "subheading" || kind === "stat" || kind === "badge") return "accent";
  if (kind === "callout" || kind === "tip" || kind === "warning" || kind === "step") return "secondary";
  return "neutral";
}

/** Apply a theme's primary/accent/bg across all blocks by inferred role. */
export function applyTheme(blocks: Block[], themeId: string): Block[] {
  const theme = THEMES.find((t) => t.id === themeId) ?? THEMES[0];
  return blocks.map((b) => {
    const role = b.role ?? inferRole(b.kind);
    const color =
      role === "primary" ? theme.primary
      : role === "accent" ? theme.accent
      : role === "secondary" ? theme.primary
      : theme.primary;
    return { ...b, color, bg: theme.bg };
  });
}

/** Apply a semantic palette across all blocks. */
export function applyPalette(blocks: Block[], paletteId: string): Block[] {
  const p: PaletteDef = PALETTES.find((x) => x.id === paletteId) ?? PALETTES[0];
  return blocks.map((b) => {
    const role = b.role ?? inferRole(b.kind);
    const color =
      role === "primary" ? p.primary
      : role === "secondary" ? p.secondary
      : role === "accent" ? p.accent
      : p.neutral;
    return { ...b, color, bg: p.bg };
  });
}

export type LayoutPreset =
  | "reorganize" | "compact" | "balanced" | "poster"
  | "study-sheet" | "print" | "presentation";

/** Layout preset — rearranges block grid positions without touching content. */
export function applyLayout(blocks: Block[], preset: LayoutPreset): Block[] {
  const sorted = [...blocks].sort((a, b) => a.row - b.row || a.col - b.col);
  const defaultW = (kind: Block["kind"], preset: LayoutPreset): number => {
    if (kind === "heading" || kind === "subheading" || kind === "divider") return GRID_COLS;
    if (preset === "compact") return 4;
    if (preset === "poster" || preset === "presentation") return 6;
    if (preset === "study-sheet") return 6;
    if (preset === "balanced") return 6;
    return 6;
  };
  const defaultH = (kind: Block["kind"], preset: LayoutPreset): number => {
    if (kind === "heading") return 2;
    if (kind === "subheading" || kind === "divider" || kind === "badge") return 1;
    if (kind === "stat") return 3;
    if (preset === "compact") return 2;
    if (preset === "poster") return 4;
    return 3;
  };
  const next: Block[] = [];
  let row = 0;
  let col = 0;
  for (const b of sorted) {
    const w = Math.min(defaultW(b.kind, preset), GRID_COLS);
    const h = defaultH(b.kind, preset);
    if (col + w > GRID_COLS) { col = 0; row += 3; }
    next.push({ ...b, col, row, w, h });
    col += w;
    if (col >= GRID_COLS) { col = 0; row += h; }
  }
  return next;
}

/** Snap col/row/w/h to grid bounds. */
export function snapToGrid(b: Block): Block {
  const col = Math.max(0, Math.min(GRID_COLS - 1, Math.round(b.col)));
  const w = Math.max(1, Math.min(GRID_COLS - col, Math.round(b.w)));
  return { ...b, col, w, row: Math.max(0, Math.round(b.row)), h: Math.max(1, Math.round(b.h)) };
}
