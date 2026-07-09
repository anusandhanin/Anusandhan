/**
 * OCR integration barrel (Prompt 21.4).
 *
 * Application code imports from `@/integrations/ocr` only. Adapters stay
 * behind the pipeline so provider swaps do not ripple through callers.
 */
export * from "./types";
export { extractText, ocrStats, __resetOcrStatsForTesting, type ExtractOptions } from "./pipeline";
export { scoreExtractedText, normalizeOcrText, type QualityScore } from "./quality";
export { evaluateNativeText, type NativeCandidate, type NativeEvaluation } from "./providers/native";

/** Legacy P21.1 scaffold export retained. */
export interface OCRProvider {
  id: string;
  extract(input: {
    url?: string;
    bytes?: ArrayBuffer;
    mimeType: string;
    language?: string;
  }): Promise<{
    text: string;
    blocks?: Array<{ text: string; bbox?: [number, number, number, number] }>;
    tables?: unknown[];
    layout?: unknown;
  }>;
}

export const ocrNotImplemented = () => {
  throw new Error("Use extractText from @/integrations/ocr");
};
