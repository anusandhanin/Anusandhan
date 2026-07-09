import type { BenchmarkPrompt, Judge, JudgeScore, ProviderResponse } from "./types";

// Deterministic heuristic judge. Real deployments should combine this with an
// AI-as-Judge model call via the provider layer. This module intentionally
// has no external dependencies so it is safe to run in tests.

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));

function tokenSet(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean),
  );
}

export function semanticOverlap(a: string, b: string): number {
  if (!a || !b) return 0;
  const A = tokenSet(a);
  const B = tokenSet(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / Math.max(A.size, B.size);
}

export function rubricScore(output: string, rubric?: string[]): number {
  if (!rubric?.length) return 1;
  const lower = output.toLowerCase();
  const hits = rubric.filter((r) => lower.includes(r.toLowerCase())).length;
  return hits / rubric.length;
}

export function jsonValidity(output: string): { valid: boolean; malformed: boolean } {
  const trimmed = output.trim();
  if (!(trimmed.startsWith("{") || trimmed.startsWith("["))) {
    return { valid: false, malformed: false };
  }
  try {
    JSON.parse(trimmed);
    return { valid: true, malformed: false };
  } catch {
    return { valid: false, malformed: true };
  }
}

export function formattingScore(output: string): number {
  const hasHeadings = /(^|\n)#+\s/.test(output);
  const hasBullets = /(^|\n)[-*]\s/.test(output);
  const hasCode = /```/.test(output);
  const signals = [hasHeadings, hasBullets, hasCode].filter(Boolean).length;
  return clamp(0.4 + signals * 0.2);
}

export function hallucinationHeuristic(output: string, prompt: BenchmarkPrompt): number {
  // Very rough: if expected exists, missing tokens raise hallucination signal.
  if (!prompt.expected) return 0.1;
  const overlap = semanticOverlap(output, prompt.expected);
  return clamp(1 - overlap);
}

export const heuristicJudge: Judge = (
  prompt: BenchmarkPrompt,
  response: ProviderResponse,
): JudgeScore => {
  const output = response.output ?? "";
  const overlap = prompt.expected ? semanticOverlap(output, prompt.expected) : 0.7;
  const rubric = rubricScore(output, prompt.rubric);
  const fmt = formattingScore(output);
  const hallucination = hallucinationHeuristic(output, prompt);
  const completeness = clamp(Math.min(1, output.length / 400));

  const accuracy = clamp(0.5 * overlap + 0.5 * rubric);
  return {
    accuracy,
    reasoning: clamp(overlap * 0.6 + rubric * 0.4),
    formatting: fmt,
    completeness,
    creativity: clamp(0.4 + fmt * 0.3),
    determinism: response.error ? 0 : 1,
    hallucination,
    rubricScore: rubric,
  };
};
