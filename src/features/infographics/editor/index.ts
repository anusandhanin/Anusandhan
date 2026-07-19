export { StudioEditor } from "./StudioEditor";
export type { Block, BlockKind, Infographic, TemplateKey, ThemeDef, Version } from "./shared";
export { THEMES, PALETTES, GRID_COLS } from "./shared";
export { applyTheme, applyPalette, applyLayout } from "./theme-engine";
export { AI_ACTIONS, runAiAction, type AiActionId } from "./ai/actions";
export * from "./extension-points";
