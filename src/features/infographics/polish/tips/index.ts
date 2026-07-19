/**
 * Smart tips — context-aware, self-dismissing after N sightings.
 * Rules score the current context and yield at most one active tip.
 */

export interface TipContext {
  activeVisualType?: string;
  selectedTopic?: string;
  editingBlockKind?: string;
  timeOnScreenSeconds?: number;
}

export interface Tip {
  id: string;
  message: string;
  dismissAfter: number; // sightings
}

interface TipRule {
  id: string;
  match: (ctx: TipContext) => boolean;
  tip: Omit<Tip, "id">;
}

const RULES: TipRule[] = [
  {
    id: "convert-to-timeline",
    match: (c) =>
      !!c.selectedTopic &&
      /event|history|century|18\d\d|19\d\d|war|dynasty/i.test(c.selectedTopic),
    tip: { message: "Try converting this into a Timeline.", dismissAfter: 2 },
  },
  {
    id: "comparison-hint",
    match: (c) =>
      !!c.selectedTopic && / vs | versus | compare /i.test(` ${c.selectedTopic} `),
    tip: { message: "This concept works well as a Comparison.", dismissAfter: 2 },
  },
  {
    id: "flowchart-hint",
    match: (c) =>
      !!c.selectedTopic && /process|cycle|steps?/i.test(c.selectedTopic),
    tip: { message: "Flowchart is a strong fit for processes.", dismissAfter: 2 },
  },
  {
    id: "beautify-nudge",
    match: (c) => (c.timeOnScreenSeconds ?? 0) > 45 && !!c.editingBlockKind,
    tip: { message: "Long session — try Beautify to tighten layout.", dismissAfter: 3 },
  },
];

const STORAGE_KEY = "infographics.tips.sightings.v1";

function readSightings(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeSightings(next: Record<string, number>): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export function nextTip(ctx: TipContext): Tip | null {
  const sightings = readSightings();
  for (const rule of RULES) {
    const seen = sightings[rule.id] ?? 0;
    if (seen >= rule.tip.dismissAfter) continue;
    if (rule.match(ctx)) {
      return { id: rule.id, message: rule.tip.message, dismissAfter: rule.tip.dismissAfter };
    }
  }
  return null;
}

export function markTipShown(id: string): void {
  const sightings = readSightings();
  sightings[id] = (sightings[id] ?? 0) + 1;
  writeSightings(sightings);
}
