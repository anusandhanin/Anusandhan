/**
 * Wizard state hook — reducer + autosave + smart defaults.
 *
 * We keep the state in one place so every step is a pure UI component:
 * read from `state`, call `update()`, never own local business logic.
 */
import { useCallback, useEffect, useMemo, useReducer } from "react";
import type { VisualType } from "../types";
import { recommendVisual, smartDefaultsForTopic } from "../ai/visual-intelligence";
import { INITIAL_STATE, type WizardState, type PaletteId, type OutputSize } from "./types";

const LS_KEY = "anusandhan.infographics.wizard.v1";

type Action =
  | { type: "patch"; patch: Partial<WizardState> }
  | { type: "reset" }
  | { type: "load"; state: WizardState };

function reducer(s: WizardState, a: Action): WizardState {
  if (a.type === "reset") return { ...INITIAL_STATE };
  if (a.type === "load") return a.state;
  return { ...s, ...a.patch };
}

function load(): WizardState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as WizardState;
    return { ...INITIAL_STATE, ...s };
  } catch { return null; }
}

export function useWizardState() {
  const [state, dispatch] = useReducer(reducer, INITIAL_STATE);

  // Hydrate saved draft after mount (SSR-safe).
  useEffect(() => {
    const saved = load();
    if (saved && saved.topic) dispatch({ type: "load", state: saved });
  }, []);

  // Autosave every change.
  useEffect(() => {
    if (typeof window === "undefined") return;
    try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch { /* no-op */ }
  }, [state]);

  const update = useCallback((patch: Partial<WizardState>) => {
    dispatch({ type: "patch", patch });
  }, []);

  const reset = useCallback(() => {
    dispatch({ type: "reset" });
    if (typeof window !== "undefined") localStorage.removeItem(LS_KEY);
  }, []);

  const next = useCallback(() => update({ step: Math.min(8, state.step + 1) }), [state.step, update]);
  const back = useCallback(() => update({ step: Math.max(1, state.step - 1) }), [state.step, update]);

  const recommendation = useMemo(
    () => recommendVisual(state.topic, state.subject ?? undefined),
    [state.topic, state.subject],
  );

  const resolvedVisual: VisualType = state.visualAuto
    ? recommendation.visual
    : (state.visual ?? recommendation.visual);

  const applySmartDefaults = useCallback(() => {
    const d = smartDefaultsForTopic(state.topic, state.subject ?? undefined);
    update({
      palette: (d.palette as PaletteId | undefined) ?? state.palette,
      orientation: d.orientation ?? state.orientation,
      paper: (d.paper as OutputSize | undefined) ?? state.paper,
    });
  }, [state.topic, state.subject, state.palette, state.orientation, state.paper, update]);

  return { state, update, reset, next, back, recommendation, resolvedVisual, applySmartDefaults };
}
