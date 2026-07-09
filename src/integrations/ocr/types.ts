/**
 * OCR layer types (Prompt 21.4).
 *
 * Provider-agnostic. Consumers never import an adapter directly.
 */

export type OCRSourceKind = "image" | "pdf";

export interface OCRPage {
  index: number;
  text: string;
  confidence?: number;
}

export interface OCRResult {
  text: string;
  pages: OCRPage[];
  provider: string;
  model: string;
  language?: string;
  strategy: "native" | "vision" | "hybrid";
  latencyMs: number;
  charCount: number;
}

export interface OCRRequest {
  /** Raw file bytes. Prefer this on server. */
  bytes?: ArrayBuffer | Uint8Array;
  /** Publicly reachable URL (signed URLs OK). */
  url?: string;
  mimeType: string;
  filename?: string;
  language?: string;
  /** Override auto-detection. */
  forceStrategy?: "native" | "vision";
  /** Per-user identifier for rate limiting / telemetry. */
  userId?: string;
}

export interface OCRProviderAdapter {
  id: string;
  supports(mimeType: string): boolean;
  extract(req: OCRRequest): Promise<OCRResult>;
}
