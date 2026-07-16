/**
 * RC5 — Recommendation feedback loop + preference learning.
 *
 * Records per-recommendation feedback in localStorage and derives
 * adjustments (boost/suppress by kind or dedupeKey) that the engine
 * can apply on subsequent runs. Deterministic and inspectable.
 */

import { useSyncExternalStore } from "react";
import type { Recommendation, RecommendationKind } from "./types";

export type FeedbackVerdict = "helpful" | "not-relevant" | "already-done" | "show-less";

export type FeedbackRecord = {
  id: string;
  ts: string;
  recommendationId: string;
  dedupeKey?: string;
  kind: RecommendationKind;
  verdict: FeedbackVerdict;
};

const KEY = "raman.rc5.feedback.v1";
const MAX = 500;

function read(): FeedbackRecord[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(window.localStorage.getItem(KEY) ?? "[]") as FeedbackRecord[]; } catch { return []; }
}

let cache = read();
const listeners = new Set<() => void>();
function emit() { try { window.localStorage.setItem(KEY, JSON.stringify(cache.slice(-MAX))); } catch { /* ignore */ } listeners.forEach((l) => l()); }

export function recordFeedback(rec: Recommendation, verdict: FeedbackVerdict): FeedbackRecord {
  const entry: FeedbackRecord = {
    id: `f_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    ts: new Date().toISOString(),
    recommendationId: rec.id,
    dedupeKey: rec.dedupeKey,
    kind: rec.kind,
    verdict,
  };
  cache = [...cache, entry].slice(-MAX);
  emit();
  return entry;
}

export function getFeedback(): FeedbackRecord[] { return cache; }
export function clearFeedback() { cache = []; emit(); }
export function subscribeFeedback(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function useFeedback(): FeedbackRecord[] {
  return useSyncExternalStore(subscribeFeedback, getFeedback, getFeedback);
}

/**
 * Applies feedback to a fresh recommendation list. Pure, so the same
 * inputs always produce the same output.
 */
export function applyFeedback(recs: Recommendation[], feedback: FeedbackRecord[] = cache): Recommendation[] {
  const suppressKeys = new Set<string>();
  const kindPenalty = new Map<RecommendationKind, number>();

  for (const f of feedback) {
    if (f.verdict === "already-done" && f.dedupeKey) suppressKeys.add(f.dedupeKey);
    if (f.verdict === "show-less") kindPenalty.set(f.kind, (kindPenalty.get(f.kind) ?? 0) + 0.1);
    if (f.verdict === "not-relevant" && f.dedupeKey) suppressKeys.add(f.dedupeKey);
  }

  return recs
    .filter((r) => !(r.dedupeKey && suppressKeys.has(r.dedupeKey)))
    .map((r) => ({ ...r, priority: Math.max(0, r.priority - (kindPenalty.get(r.kind) ?? 0)) }))
    .sort((a, b) => b.priority - a.priority);
}
