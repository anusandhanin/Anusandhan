/**
 * V7 — Shared platform primitives.
 *
 * One barrel for the cohesion-pass building blocks so every workspace
 * imports the same implementation of empty states, loaders and the
 * universal context bar.
 */
export { ThemedEmptyState, type EmptyKind } from "./themed-empty-state";
export { ThemedLoader } from "./themed-loader";
export { UniversalContextBar, type UniversalContextBarProps } from "./universal-context-bar";
