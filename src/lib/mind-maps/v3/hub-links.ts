/**
 * Mind Maps V3 — universal Learning Hub integration.
 *
 * A single, safe URL builder for the ten study surfaces every node can
 * jump into. Kept in one place so a route rename never leaves a dead
 * link on a mind map.
 */

export type HubTarget =
  | "notes" | "flashcards" | "quiz" | "infographics" | "reader"
  | "memory" | "raman" | "planner" | "mistakes" | "revision-queue";

export interface HubContext {
  nodeId: string;
  nodeTitle: string;
  mapId: string;
  mapTitle: string;
  /** Full breadcrumb the target surface can display for orientation. */
  breadcrumb?: string[];
}

interface HubEntry { label: string; icon: string; path: (ctx: HubContext) => string; }

const q = (ctx: HubContext, extra: Record<string, string> = {}) => {
  const p = new URLSearchParams({
    seed: ctx.nodeTitle,
    from: "mind-map",
    mapId: ctx.mapId,
    nodeId: ctx.nodeId,
    ...extra,
  });
  return `?${p.toString()}`;
};

export const HUB_LINKS: Record<HubTarget, HubEntry> = {
  notes:            { label: "Open in Notes",        icon: "📝", path: (c) => `/classroom/notes${q(c)}` },
  flashcards:       { label: "Generate flashcards",  icon: "🗂",  path: (c) => `/classroom/flashcards${q(c, { generate: "1" })}` },
  quiz:             { label: "Quiz on this",         icon: "❓", path: (c) => `/ai/quiz${q(c, { auto: "1" })}` },
  infographics:     { label: "Turn into infographic",icon: "🖼", path: (c) => `/infographics${q(c, { auto: "1" })}` },
  reader:           { label: "Read the source",      icon: "📖", path: (c) => `/reader${q(c)}` },
  memory:           { label: "Add to memory",        icon: "🧠", path: (c) => `/learning${q(c, { anchor: "vault" })}` },
  raman:            { label: "Ask Raman",            icon: "💬", path: (c) => `/ask-raman${q(c)}` },
  planner:          { label: "Add to study plan",    icon: "🗓", path: (c) => `/study/planner${q(c, { add: "1" })}` },
  mistakes:         { label: "Log in Mistake Book",  icon: "📕", path: (c) => `/learning${q(c, { anchor: "mistakes" })}` },
  "revision-queue": { label: "Send to revision",     icon: "⏳", path: (c) => `/learning${q(c, { anchor: "revision" })}` },
};

export function hubLinksFor(ctx: HubContext) {
  return (Object.keys(HUB_LINKS) as HubTarget[]).map((k) => ({
    target: k, ...HUB_LINKS[k], href: HUB_LINKS[k].path(ctx),
  }));
}
