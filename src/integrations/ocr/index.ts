/**
 * OCR integration (Prompt 21 · scaffold).
 *
 * Interface-first stub. No provider implementation yet — consumers may
 * import these types today; concrete adapters land in a later slice.
 */
export interface OCRProvider {
  id: string;
  extract(input: { url?: string; bytes?: ArrayBuffer; mimeType: string; language?: string }): Promise<{ text: string; blocks?: Array<{ text: string; bbox?: [number, number, number, number] }>; tables?: unknown[]; layout?: unknown }>;
}

export const ocrNotImplemented = () => {
  throw new Error("OCR integration not implemented yet");
};
