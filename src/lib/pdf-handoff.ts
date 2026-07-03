// PDF → studio handoff. Phase 4.3 lets a student select any text in a PDF
// and jump straight into Notes / Flashcards / Quiz / Mind Map with that
// selection pre-loaded. The seed lives in localStorage so it survives the
// route change without leaking into URLs.

export type HandoffAction = "notes" | "flashcards" | "quiz" | "mindmap";

export type PdfHandoffSeed = {
  action: HandoffAction;
  selection: string;
  page: number;
  chapterTitle: string | null;
  docTitle: string;
  docPath: string;
  createdAt: number;
};

const KEY = "anusandhan.pdf_handoff.v1";
const TTL_MS = 5 * 60 * 1000;

export function writeSeed(seed: Omit<PdfHandoffSeed, "createdAt">) {
  if (typeof window === "undefined") return;
  const payload: PdfHandoffSeed = { ...seed, createdAt: Date.now() };
  try { localStorage.setItem(KEY, JSON.stringify(payload)); } catch { /* ignore */ }
}

export function consumeSeed(action: HandoffAction): PdfHandoffSeed | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PdfHandoffSeed;
    if (parsed.action !== action) return null;
    if (Date.now() - parsed.createdAt > TTL_MS) {
      localStorage.removeItem(KEY);
      return null;
    }
    localStorage.removeItem(KEY);
    return parsed;
  } catch {
    return null;
  }
}

// Concise topic string suitable for a text input.
export function seedTopic(seed: PdfHandoffSeed): string {
  const chapter = seed.chapterTitle ? `${seed.chapterTitle} — ` : "";
  const snippet = seed.selection.length > 90
    ? `${seed.selection.slice(0, 87).trim()}…`
    : seed.selection.trim();
  return `${chapter}${snippet}`;
}
