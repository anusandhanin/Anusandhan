/**
 * Native PDF text extraction (Prompt 21.4).
 *
 * Cloudflare Workers cannot run `pdf-parse` (Node-only, needs fs). We
 * therefore treat "native" extraction as an optional caller-supplied hook:
 * if the caller already has extracted text (e.g. from a browser-side
 * pdf.js worker), it is quality-checked here before deciding whether to
 * fall back to vision OCR.
 */
import type { OCRResult } from "../types";
import { normalizeOcrText, scoreExtractedText, type QualityScore } from "../quality";

export interface NativeCandidate {
  text: string;
  pages?: Array<{ index: number; text: string }>;
}

export interface NativeEvaluation {
  quality: QualityScore;
  result: OCRResult | null;
}

export function evaluateNativeText(candidate: NativeCandidate): NativeEvaluation {
  const normalized = normalizeOcrText(candidate.text);
  const quality = scoreExtractedText(normalized);
  if (!quality.ok) return { quality, result: null };

  const pages =
    candidate.pages?.map((p) => ({
      index: p.index,
      text: normalizeOcrText(p.text),
    })) ?? [{ index: 0, text: normalized }];

  return {
    quality,
    result: {
      text: normalized,
      pages,
      provider: "native",
      model: "pdf-text",
      strategy: "native",
      latencyMs: 0,
      charCount: normalized.length,
    },
  };
}
