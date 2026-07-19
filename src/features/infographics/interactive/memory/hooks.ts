/**
 * Memory Hooks — mnemonics, analogies, tricks. Deterministic seed;
 * the AI-backed transformer can register itself and take over.
 */

import type { InteractiveNode } from "../types";

export type HookKind = "mnemonic" | "analogy" | "trick" | "visual-cue" | "exam-tip";

export interface MemoryHook {
  nodeId: string;
  kind: HookKind;
  text: string;
  source?: "seed" | "ai";
}

export interface HookGenerator {
  generate(node: InteractiveNode, exam?: string): MemoryHook[];
}

const seedGenerator: HookGenerator = {
  generate(node) {
    if (!node.label) return [];
    const initials = node.label
      .split(/\s+/)
      .map((w) => w[0]?.toUpperCase())
      .filter(Boolean)
      .join("");
    if (initials.length < 2) return [];
    return [
      { nodeId: node.id, kind: "mnemonic", text: `Remember: ${initials}`, source: "seed" },
    ];
  },
};

let generator: HookGenerator = seedGenerator;
export function registerHookGenerator(g: HookGenerator): void { generator = g; }

export function hooksFor(node: InteractiveNode, exam?: string): MemoryHook[] {
  return generator.generate(node, exam);
}

export function hooksForAll(nodes: InteractiveNode[], exam?: string): MemoryHook[] {
  return nodes.flatMap((n) => hooksFor(n, exam));
}
