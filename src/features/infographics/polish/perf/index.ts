/**
 * Performance budgets and lightweight timers. Consumers report timings
 * via `mark()` / `measure()`; violations are surfaced through the
 * observer callback so dev-only overlays can flag regressions.
 */

export const BUDGETS = {
  initialLoadMs: 2000,
  editorOpenMs: 300,
  canvasFrameMinFps: 60,
  themeSwitchMs: 150,
  autosaveMustBeBackground: true,
} as const;

export type BudgetKey = keyof typeof BUDGETS;

type Observer = (event: { key: string; durationMs: number; overBudget: boolean }) => void;

const observers = new Set<Observer>();
const marks = new Map<string, number>();

export function onBudgetEvent(cb: Observer): () => void {
  observers.add(cb);
  return () => observers.delete(cb);
}

function now(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}

export function mark(key: string): void {
  marks.set(key, now());
}

export function measure(key: string, budgetMs?: number): number {
  const start = marks.get(key);
  if (start === undefined) return 0;
  const durationMs = now() - start;
  marks.delete(key);
  const overBudget = typeof budgetMs === "number" ? durationMs > budgetMs : false;
  observers.forEach((cb) => cb({ key, durationMs, overBudget }));
  return durationMs;
}

/** Convenience wrapper that binds a budget key to `measure()`. */
export function measureAgainstBudget(key: string, budget: BudgetKey): number {
  const b = BUDGETS[budget];
  if (typeof b !== "number") return measure(key);
  return measure(key, b);
}
