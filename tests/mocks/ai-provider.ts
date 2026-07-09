import { deterministicUuid } from "../utils/deterministic";

export interface MockAIProvider {
  complete: (prompt: string) => Promise<{ text: string; id: string }>;
  embed: (input: string | string[]) => Promise<number[][]>;
  calls: Array<{ method: string; args: unknown[] }>;
}

export function createMockAIProvider(
  responses: Record<string, string> = {},
): MockAIProvider {
  const calls: MockAIProvider["calls"] = [];
  return {
    calls,
    complete: async (prompt) => {
      calls.push({ method: "complete", args: [prompt] });
      return {
        text: responses[prompt] ?? `mock:${prompt}`,
        id: deterministicUuid(`complete:${prompt}`),
      };
    },
    embed: async (input) => {
      const arr = Array.isArray(input) ? input : [input];
      calls.push({ method: "embed", args: [arr] });
      return arr.map((s) => Array.from({ length: 8 }, (_, i) => (s.length + i) / 100));
    },
  };
}
