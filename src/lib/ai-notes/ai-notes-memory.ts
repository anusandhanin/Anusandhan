/**
 * AI Notes — per-user writing memory.
 *
 * Remembers preferred style / structure / language / depth in localStorage
 * so every AI note request adapts to the student without re-asking. Kept
 * separate from Reader memory so notes preferences can diverge.
 */

export type AINoteStyle = "academic" | "conversational" | "bullet" | "exam-prep";
export type AINoteStructure = "outline" | "prose" | "cards" | "table";
export type AINoteDepth = "brief" | "standard" | "detailed" | "deep";
export type AINoteLanguage = "en" | "hi" | "mixed";

export type AINoteMemory = {
  style: AINoteStyle;
  structure: AINoteStructure;
  depth: AINoteDepth;
  language: AINoteLanguage;
  accepted_count: number;
  edited_count: number;
  regenerated_count: number;
  last_action?: string;
  last_updated: string;
};

const KEY = (u: string) => `anusandhan.ai-notes.memory.${u}`;

const DEFAULTS: AINoteMemory = {
  style: "academic",
  structure: "outline",
  depth: "standard",
  language: "en",
  accepted_count: 0,
  edited_count: 0,
  regenerated_count: 0,
  last_updated: new Date().toISOString(),
};

export function readAINoteMemory(userId: string): AINoteMemory {
  if (typeof window === "undefined") return { ...DEFAULTS };
  try {
    const raw = window.localStorage.getItem(KEY(userId));
    return raw ? { ...DEFAULTS, ...(JSON.parse(raw) as Partial<AINoteMemory>) } : { ...DEFAULTS };
  } catch { return { ...DEFAULTS }; }
}

export function writeAINoteMemory(userId: string, patch: Partial<AINoteMemory>): AINoteMemory {
  const next: AINoteMemory = { ...readAINoteMemory(userId), ...patch, last_updated: new Date().toISOString() };
  if (typeof window !== "undefined") {
    try { window.localStorage.setItem(KEY(userId), JSON.stringify(next)); } catch { /* ignore */ }
  }
  return next;
}

export function recordAcceptance(userId: string): void {
  const mem = readAINoteMemory(userId);
  writeAINoteMemory(userId, { accepted_count: mem.accepted_count + 1 });
}
export function recordEdit(userId: string): void {
  const mem = readAINoteMemory(userId);
  writeAINoteMemory(userId, { edited_count: mem.edited_count + 1 });
}
export function recordRegeneration(userId: string): void {
  const mem = readAINoteMemory(userId);
  writeAINoteMemory(userId, { regenerated_count: mem.regenerated_count + 1 });
}
