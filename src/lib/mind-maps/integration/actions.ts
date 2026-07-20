/**
 * Mind Maps — canonical navigation actions.
 *
 * Every surface in the app that wants to open or generate a mind map goes
 * through these functions. Centralising the target route means renames and
 * search-param tweaks are one-touch.
 */
import type { NavigateFn } from "@tanstack/react-router";
import type { MindMapContext } from "./context";
import { contextToSearch } from "./context";

const MIND_MAPS_ROUTE = "/mind-maps" as const;

interface Nav {
  /** TanStack `useNavigate` result. Kept as `any` here so this module
   *  stays framework-lite and importable from tests. */
  navigate: NavigateFn;
}

function go(nav: Nav, ctx: MindMapContext, extra: Record<string, string> = {}) {
  const search = { ...contextToSearch(ctx), ...extra };
  // TanStack `to` is string-typed here; runtime route is stable.
  return nav.navigate({ to: MIND_MAPS_ROUTE, search } as never);
}

/** Open (or open + focus) an existing map. */
export function openMindMap(nav: Nav, ctx: MindMapContext) {
  return go(nav, ctx, { action: "open" });
}

/** Ask the studio to generate a new map from the given context. */
export function generateMindMap(nav: Nav, ctx: MindMapContext) {
  return go(nav, ctx, { action: "generate" });
}

/** Resume the last active session for this context, if any. */
export function continueMap(nav: Nav, ctx: MindMapContext) {
  return go(nav, ctx, { action: "continue" });
}

/** Open a map and center on a specific node. */
export function openAtNode(nav: Nav, ctx: MindMapContext) {
  if (!ctx.nodeId) return openMindMap(nav, ctx);
  return go(nav, ctx, { action: "focus" });
}

export const MIND_MAPS_TARGET = MIND_MAPS_ROUTE;
