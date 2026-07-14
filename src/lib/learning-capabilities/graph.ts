/**
 * Capability Graph — configurable relationships between capabilities.
 *
 * Feeds the recommendation engine when deciding "what should come
 * naturally after X?". Consumers should NEVER hardcode "Notes → Quiz";
 * they should ask `nextAfter("notes")`.
 */

import type { CapabilityId } from "./capability";

type Edge = { from: CapabilityId; to: CapabilityId; weight?: number };

const EDGES: Edge[] = [
  { from: "reader", to: "notes", weight: 0.9 },
  { from: "reader", to: "flashcards", weight: 0.7 },
  { from: "reader", to: "quiz", weight: 0.6 },
  { from: "notes", to: "mock-tests", weight: 0.7 },
  { from: "notes", to: "raman-tutor", weight: 0.6 },
  { from: "notes", to: "whiteboard", weight: 0.4 },
  { from: "quiz", to: "mistake-book", weight: 0.9 },
  { from: "quiz", to: "flashcards", weight: 0.7 },
  { from: "mock-tests", to: "mistake-book", weight: 0.95 },
  { from: "mock-tests", to: "revision", weight: 0.8 },
  { from: "mock-tests", to: "notes", weight: 0.5 },
  { from: "mock-tests", to: "raman-tutor", weight: 0.7 },
  { from: "flashcards", to: "mock-tests", weight: 0.5 },
  { from: "mistake-book", to: "quiz", weight: 0.6 },
  { from: "mistake-book", to: "flashcards", weight: 0.5 },
  { from: "revision", to: "mock-tests", weight: 0.7 },
];

export function nextAfter(cap: CapabilityId): Array<{ capability: CapabilityId; weight: number }> {
  return EDGES.filter((e) => e.from === cap)
    .map((e) => ({ capability: e.to, weight: e.weight ?? 0.5 }))
    .sort((a, b) => b.weight - a.weight);
}

export function previousBefore(cap: CapabilityId): Array<{ capability: CapabilityId; weight: number }> {
  return EDGES.filter((e) => e.to === cap)
    .map((e) => ({ capability: e.from, weight: e.weight ?? 0.5 }))
    .sort((a, b) => b.weight - a.weight);
}

export function registerCapabilityEdge(edge: Edge): void {
  EDGES.push(edge);
}
