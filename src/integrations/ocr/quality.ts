/**
 * OCR quality heuristics (Prompt 21.4).
 *
 * Pure functions. Decide whether native PDF text is usable or whether the
 * document needs a vision-based OCR fallback.
 */

const LETTER_MIN = 100;
const CHAR_MIN = 500;
const WHITESPACE_RATIO_MAX = 0.7;

export interface QualityScore {
  ok: boolean;
  charCount: number;
  letterCount: number;
  whitespaceRatio: number;
  reason?: string;
}

export function scoreExtractedText(text: string): QualityScore {
  const charCount = text.length;
  const letters = text.match(/[\p{L}]/gu);
  const letterCount = letters ? letters.length : 0;
  const whitespace = text.match(/\s/g);
  const whitespaceRatio = charCount === 0 ? 1 : (whitespace ? whitespace.length : 0) / charCount;

  if (charCount < CHAR_MIN)
    return { ok: false, charCount, letterCount, whitespaceRatio, reason: "too-short" };
  if (letterCount < LETTER_MIN)
    return { ok: false, charCount, letterCount, whitespaceRatio, reason: "too-few-letters" };
  if (whitespaceRatio > WHITESPACE_RATIO_MAX)
    return { ok: false, charCount, letterCount, whitespaceRatio, reason: "mostly-whitespace" };

  return { ok: true, charCount, letterCount, whitespaceRatio };
}

/** Cheap normalization applied after every extraction. */
export function normalizeOcrText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
