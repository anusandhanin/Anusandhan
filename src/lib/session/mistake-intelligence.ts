/**
 * Mistake Intelligence — turns raw wrong answers into human clusters.
 * Pure — takes SessionAnswer[] or a projected mistake list and returns
 * narrative labels Raman can speak.
 */
import type { SessionAnswer } from "./types";

export interface MistakeCluster {
  conceptKey: string;
  count: number;
  narrative: string;
}

export function clusterMistakes(answers: SessionAnswer[]): MistakeCluster[] {
  const map = new Map<string, number>();
  for (const a of answers) {
    if (a.correct) continue;
    const key = a.conceptKey ?? "general";
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .filter(([, n]) => n >= 1)
    .sort((a, b) => b[1] - a[1])
    .map(([conceptKey, count]) => ({
      conceptKey,
      count,
      narrative: narrate(conceptKey, count),
    }));
}

function narrate(conceptKey: string, count: number): string {
  const nice = humanize(conceptKey);
  if (count >= 3) return `You've slipped on ${nice} ${count} times — let's fix the root.`;
  if (count === 2) return `${nice} tripped you up twice — one focused rep will help.`;
  return `Note this one on ${nice}.`;
}

function humanize(key: string): string {
  return key.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function weakestConcept(answers: SessionAnswer[]): string | null {
  const clusters = clusterMistakes(answers);
  return clusters[0]?.conceptKey ?? null;
}

export function strongestConcept(answers: SessionAnswer[]): string | null {
  const map = new Map<string, { correct: number; total: number }>();
  for (const a of answers) {
    const key = a.conceptKey ?? "general";
    const rec = map.get(key) ?? { correct: 0, total: 0 };
    rec.total++;
    if (a.correct) rec.correct++;
    map.set(key, rec);
  }
  let best: [string, number] | null = null;
  for (const [k, v] of map) {
    if (v.total < 2) continue;
    const acc = v.correct / v.total;
    if (!best || acc > best[1]) best = [k, acc];
  }
  return best?.[0] ?? null;
}

/**
 * Mistake Intelligence v2 — heuristic misconception labels.
 * Keeps clusterMistakes() intact; adds an annotated variant callers
 * can opt into without breaking anything.
 */
export interface LabeledCluster extends MistakeCluster {
  misconceptionLabel: string;
  actionLinks: { notes?: string; flashcards?: string; mindMap?: string; raman?: string; revision?: string };
}

const LABELS: Record<string, string> = {
  "unit-conversion": "Unit conversion",
  "balancing-equations": "Balancing equations",
  "probability": "Probability reasoning",
  "articles": "Confusing articles",
  "organic-mechanisms": "Organic mechanisms",
};

export function labelClusters(clusters: MistakeCluster[]): LabeledCluster[] {
  return clusters.map((c) => ({
    ...c,
    misconceptionLabel: LABELS[c.conceptKey] ?? guessLabel(c.conceptKey),
    actionLinks: {
      notes: `/notes?concept=${encodeURIComponent(c.conceptKey)}`,
      flashcards: `/flashcards?concept=${encodeURIComponent(c.conceptKey)}`,
      mindMap: `/knowledge-graph?focus=${encodeURIComponent(c.conceptKey)}`,
      raman: `/raman?topic=${encodeURIComponent(c.conceptKey)}`,
      revision: `/revision?concept=${encodeURIComponent(c.conceptKey)}`,
    },
  }));
}

function guessLabel(key: string): string {
  return key.replace(/[-_]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
