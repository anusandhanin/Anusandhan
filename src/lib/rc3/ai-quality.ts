/**
 * RC3 AI Quality — lightweight in-process telemetry for Raman /
 * assistant responses. Aggregations feed the production AI quality
 * dashboard; storage is deliberately in-memory + pluggable.
 */

import type { AIQualitySample, AIQualitySnapshot } from "./types";

const samples: AIQualitySample[] = [];
const MAX = 500;

export function recordAIQuality(sample: Omit<AIQualitySample, "id" | "createdAt"> & { id?: string; createdAt?: string }): AIQualitySample {
  const s: AIQualitySample = {
    id: sample.id ?? `q_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: sample.createdAt ?? new Date().toISOString(),
    ...sample,
  };
  samples.push(s);
  if (samples.length > MAX) samples.splice(0, samples.length - MAX);
  return s;
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const sorted = nums.slice().sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function aiQualitySnapshot(): AIQualitySnapshot {
  if (!samples.length) {
    return {
      samples: 0, medianLatencyMs: 0, groundingRate: 0,
      hedgeRate: 0, meanHallucinationScore: 0, formattingOkRate: 0,
    };
  }
  const total = samples.length;
  return {
    samples: total,
    medianLatencyMs: median(samples.map((s) => s.latencyMs)),
    groundingRate: samples.filter((s) => s.grounded).length / total,
    hedgeRate: samples.filter((s) => s.hedged).length / total,
    meanHallucinationScore:
      samples.reduce((a, s) => a + (s.hallucinationScore ?? 0), 0) / total,
    formattingOkRate: samples.filter((s) => s.formattingOk).length / total,
  };
}

export function _resetAIQualityForTests(): void {
  samples.splice(0, samples.length);
}
