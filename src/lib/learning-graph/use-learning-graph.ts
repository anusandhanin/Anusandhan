/**
 * React binding for the Learning Graph. Subscribes to graph updates and
 * re-renders with the latest concept-scoped projection.
 */
import { useEffect, useState, useMemo } from "react";
import {
  getSnapshot,
  subscribeGraph,
  recommend,
  relatedConcepts,
  type GraphSnapshot,
  type GraphRecommendation,
  type ConceptNode,
} from "./index";

export function useLearningGraph(): GraphSnapshot {
  const [snap, setSnap] = useState<GraphSnapshot>(() => getSnapshot());
  useEffect(() => subscribeGraph(setSnap), []);
  return snap;
}

export function useGraphRecommendations(limit = 3): GraphRecommendation[] {
  const snap = useLearningGraph();
  return useMemo(() => recommend(limit), [snap.updatedAt, limit]);
}

export function useRelatedConcepts(conceptId: string | undefined, limit = 5): ConceptNode[] {
  const snap = useLearningGraph();
  return useMemo(
    () => (conceptId ? relatedConcepts(conceptId, limit) : []),
    [snap.updatedAt, conceptId, limit],
  );
}
