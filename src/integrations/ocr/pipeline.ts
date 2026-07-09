/**
 * OCR orchestration pipeline (Prompt 21.4).
 *
 * Public surface: `extractText()`. Handles:
 *   - native text short-circuit (if caller supplies pre-extracted text)
 *   - vision-model fallback via the Lovable AI Gateway
 *   - normalization + metrics
 */
import type { NativeCandidate } from "./providers/native";
import { evaluateNativeText } from "./providers/native";
import { visionOcrProvider } from "./providers/vision-gateway.server";
import type { OCRRequest, OCRResult } from "./types";
import { startTrace } from "@/integrations/monitoring";

let attempts = 0;
let nativeHits = 0;
let visionHits = 0;
let failures = 0;
let totalLatencyMs = 0;

export interface ExtractOptions extends OCRRequest {
  /** Pre-extracted native text (e.g. from pdf.js on the client). */
  nativeCandidate?: NativeCandidate;
}

export async function extractText(opts: ExtractOptions): Promise<OCRResult> {
  const trace = startTrace("ocr.extract");
  const started = Date.now();
  attempts++;

  try {
    if (opts.forceStrategy !== "vision" && opts.nativeCandidate) {
      const { result } = evaluateNativeText(opts.nativeCandidate);
      if (result) {
        nativeHits++;
        totalLatencyMs += Date.now() - started;
        return result;
      }
    }

    if (!visionOcrProvider.supports(opts.mimeType)) {
      throw new Error(`ocr: unsupported mimeType ${opts.mimeType}`);
    }

    const res = await visionOcrProvider.extract(opts);
    visionHits++;
    totalLatencyMs += res.latencyMs;
    return res;
  } catch (err) {
    failures++;
    throw err;
  } finally {
    trace.end();
  }
}

export function ocrStats() {
  return {
    attempts,
    nativeHits,
    visionHits,
    failures,
    avgLatencyMs: attempts === 0 ? 0 : Math.round(totalLatencyMs / attempts),
    nativeHitRatio: attempts === 0 ? 0 : nativeHits / attempts,
  };
}

export function __resetOcrStatsForTesting() {
  attempts = nativeHits = visionHits = failures = totalLatencyMs = 0;
}
