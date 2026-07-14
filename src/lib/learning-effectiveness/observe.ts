/**
 * Observation ingestion — the single entry point every capability /
 * engine calls to submit an evidence event. Thin wrapper around the
 * store so the write side keeps a stable API.
 */

import { recordObservation } from "./store";
import type { OutcomeObservation } from "./types";

function newId(): string {
  return `obs_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface ObserveInput extends Omit<OutcomeObservation, "id" | "observedAt"> {
  id?: string;
  observedAt?: string;
}

export function observe(input: ObserveInput): OutcomeObservation {
  const o: OutcomeObservation = {
    id: input.id ?? newId(),
    observedAt: input.observedAt ?? new Date().toISOString(),
    ...input,
  };
  recordObservation(o);
  return o;
}
