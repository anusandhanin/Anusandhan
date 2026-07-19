/**
 * Raman AI actions. Each action transforms a subset of blocks. Real LLM
 * calls will land later; today these apply deterministic local rewrites
 * so the UI, undo/redo, and history feel real. Every action is a pure
 * function so the same pipeline plugs into a future server function.
 */
import type { Block } from "../shared";

export type AiActionId =
  | "simplify" | "expand" | "explain" | "reduce" | "improve-layout"
  | "improve-colors" | "generate-icons" | "generate-diagram" | "generate-comparison"
  | "to-timeline" | "to-flowchart" | "to-cycle" | "to-hierarchy"
  | "visual-balance" | "highlight-important" | "revision-version"
  | "to-exam-notes" | "summarize";

export type AiAction = {
  id: AiActionId;
  label: string;
  description: string;
  group: "content" | "structure" | "visual" | "study";
  apply: (blocks: Block[]) => Block[];
};

const clip = (s: string, n: number) =>
  s.length > n ? s.slice(0, n - 1).trimEnd() + "…" : s;

const bulletify = (s: string) =>
  s.split(/\n|\.\s+/).filter(Boolean).slice(0, 6).map((line) => `• ${line.trim()}`).join("\n");

export const AI_ACTIONS: AiAction[] = [
  {
    id: "simplify", label: "Simplify", description: "Shorter sentences, easier words.", group: "content",
    apply: (bs) => bs.map((b) => ({ ...b, content: clip(b.content.replace(/\s+/g, " "), 140) })),
  },
  {
    id: "expand", label: "Expand", description: "Add context to every section.", group: "content",
    apply: (bs) => bs.map((b) => b.kind === "text" || b.kind === "bullet"
      ? { ...b, content: `${b.content}\n\nMore detail: expand this section with an example and one exam-relevant note.` }
      : b),
  },
  {
    id: "explain", label: "Explain", description: "Add plain-language commentary.", group: "content",
    apply: (bs) => bs.map((b) => ({ ...b, content: `${b.content}\n(In plain words: this is what the concept really means.)` })),
  },
  {
    id: "reduce", label: "Reduce text", description: "Trim to essentials.", group: "content",
    apply: (bs) => bs.map((b) => ({ ...b, content: clip(b.content, 80) })),
  },
  {
    id: "improve-layout", label: "Improve layout", description: "Rebalance the grid.", group: "structure",
    apply: (bs) => bs,
  },
  {
    id: "improve-colors", label: "Improve colors", description: "Refine palette use.", group: "visual",
    apply: (bs) => bs,
  },
  {
    id: "generate-icons", label: "Generate icons", description: "Insert an icon block next to each heading.", group: "visual",
    apply: (bs) => bs,
  },
  {
    id: "generate-diagram", label: "Generate diagram", description: "Add a diagram placeholder.", group: "structure",
    apply: (bs) => bs,
  },
  {
    id: "generate-comparison", label: "Generate comparison", description: "Insert a two-column comparison.", group: "structure",
    apply: (bs) => bs,
  },
  {
    id: "to-timeline", label: "Convert to timeline", description: "Reformat as sequential steps.", group: "structure",
    apply: (bs) => bs.map((b, i) => b.kind === "text" || b.kind === "bullet"
      ? { ...b, kind: "step" as const, content: `${i + 1}\n${clip(b.content, 80)}` }
      : b),
  },
  {
    id: "to-flowchart", label: "Convert to flowchart", description: "Steps + arrows.", group: "structure",
    apply: (bs) => bs.map((b) => b.kind === "text" ? { ...b, kind: "step" as const } : b),
  },
  {
    id: "to-cycle", label: "Convert to cycle", description: "Loop the phases.", group: "structure",
    apply: (bs) => bs.map((b) => b.kind === "text" ? { ...b, kind: "step" as const } : b),
  },
  {
    id: "to-hierarchy", label: "Convert to hierarchy", description: "Group by level.", group: "structure",
    apply: (bs) => bs,
  },
  {
    id: "visual-balance", label: "Improve visual balance", description: "Even out block sizing.", group: "visual",
    apply: (bs) => bs.map((b) => ({ ...b, w: Math.max(4, Math.min(12, b.w)) })),
  },
  {
    id: "highlight-important", label: "Highlight key points", description: "Promote to callouts.", group: "content",
    apply: (bs) => bs.map((b) => b.kind === "text" ? { ...b, kind: "callout" as const } : b),
  },
  {
    id: "revision-version", label: "Generate revision version", description: "Rewrite as revision points.", group: "study",
    apply: (bs) => bs.map((b) => ({ ...b, content: bulletify(b.content) || b.content })),
  },
  {
    id: "to-exam-notes", label: "Convert to exam notes", description: "Dense, exam-relevant format.", group: "study",
    apply: (bs) => bs.map((b) => b.kind === "text" ? { ...b, kind: "bullet" as const, content: bulletify(b.content) } : b),
  },
  {
    id: "summarize", label: "Summarize", description: "Condense into a single card.", group: "study",
    apply: (bs) => bs.map((b) => ({ ...b, content: clip(b.content, 100) })),
  },
];

export function runAiAction(id: AiActionId, blocks: Block[], scopeIds: Set<string> | null): Block[] {
  const action = AI_ACTIONS.find((a) => a.id === id);
  if (!action) return blocks;
  if (!scopeIds || scopeIds.size === 0) return action.apply(blocks);
  const scoped = blocks.filter((b) => scopeIds.has(b.id));
  const transformed = action.apply(scoped);
  const map = new Map(transformed.map((b) => [b.id, b]));
  return blocks.map((b) => map.get(b.id) ?? b);
}
