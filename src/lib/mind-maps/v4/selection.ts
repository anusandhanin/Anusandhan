/**
 * Mind Maps V4 — Multi-select state manager.
 *
 * Pure state helpers so the reducer/hook is fully testable without React.
 * The route hook wraps this with `useReducer` and dispatches events from
 * click, drag-lasso, or keyboard interactions.
 */

export interface SelectionState {
  ids: Set<string>;
  anchor: string | null;
}

export const emptySelection = (): SelectionState => ({
  ids: new Set(),
  anchor: null,
});

export type SelectionEvent =
  | { type: "click"; id: string; additive: boolean; range: boolean; orderedIds?: string[] }
  | { type: "set"; ids: string[] }
  | { type: "add"; ids: string[] }
  | { type: "remove"; ids: string[] }
  | { type: "toggle"; id: string }
  | { type: "clear" }
  | { type: "invert"; universe: string[] };

export function reduceSelection(
  state: SelectionState,
  event: SelectionEvent,
): SelectionState {
  switch (event.type) {
    case "click": {
      if (event.range && state.anchor && event.orderedIds) {
        const a = event.orderedIds.indexOf(state.anchor);
        const b = event.orderedIds.indexOf(event.id);
        if (a >= 0 && b >= 0) {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          const next = new Set(event.additive ? state.ids : []);
          for (let i = lo; i <= hi; i++) next.add(event.orderedIds[i]);
          return { ids: next, anchor: state.anchor };
        }
      }
      if (event.additive) {
        const next = new Set(state.ids);
        if (next.has(event.id)) next.delete(event.id);
        else next.add(event.id);
        return { ids: next, anchor: event.id };
      }
      return { ids: new Set([event.id]), anchor: event.id };
    }
    case "set":
      return { ids: new Set(event.ids), anchor: event.ids[0] ?? null };
    case "add": {
      const next = new Set(state.ids);
      event.ids.forEach((id) => next.add(id));
      return { ids: next, anchor: state.anchor ?? event.ids[0] ?? null };
    }
    case "remove": {
      const next = new Set(state.ids);
      event.ids.forEach((id) => next.delete(id));
      return { ids: next, anchor: state.anchor };
    }
    case "toggle": {
      const next = new Set(state.ids);
      if (next.has(event.id)) next.delete(event.id);
      else next.add(event.id);
      return { ids: next, anchor: event.id };
    }
    case "clear":
      return emptySelection();
    case "invert": {
      const next = new Set<string>();
      event.universe.forEach((id) => {
        if (!state.ids.has(id)) next.add(id);
      });
      return { ids: next, anchor: null };
    }
  }
}

export const selectedArray = (s: SelectionState): string[] => Array.from(s.ids);
export const selectionSize = (s: SelectionState): number => s.ids.size;
