// Ask Raman — Learning Memory: cross-thread saved concepts. Prevents
// duplicates via case-insensitive title match. Simple weak-concept flag.

const KEY = "anusandhan.raman.learning-memory.v1";

export type LearningMemoryEntry = {
  id: string;
  title: string;
  summary: string;
  subject?: string;
  chapter?: string;
  threadId?: string;
  messageId?: string;
  pinned?: boolean;
  weak?: boolean;
  strength: number; // 0..1
  createdAt: number;
  updatedAt: number;
};

function read(): LearningMemoryEntry[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(window.localStorage.getItem(KEY) || "[]") as LearningMemoryEntry[]; } catch { return []; }
}
function write(v: LearningMemoryEntry[]) {
  if (typeof window === "undefined") return;
  try { window.localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* ignore */ }
}

export function listMemory(): LearningMemoryEntry[] {
  return read().sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0) || b.updatedAt - a.updatedAt);
}

export function findByTitle(title: string, subject?: string): LearningMemoryEntry | null {
  const t = title.trim().toLowerCase();
  return read().find((e) => e.title.trim().toLowerCase() === t && (!subject || (e.subject ?? "").toLowerCase() === subject.toLowerCase())) ?? null;
}

export function saveMemory(entry: Omit<LearningMemoryEntry, "id" | "createdAt" | "updatedAt" | "strength"> & { strength?: number }): LearningMemoryEntry {
  const list = read();
  const existing = findByTitle(entry.title, entry.subject);
  const now = Date.now();
  if (existing) {
    const merged: LearningMemoryEntry = {
      ...existing,
      summary: entry.summary || existing.summary,
      subject: entry.subject ?? existing.subject,
      chapter: entry.chapter ?? existing.chapter,
      threadId: entry.threadId ?? existing.threadId,
      messageId: entry.messageId ?? existing.messageId,
      pinned: entry.pinned ?? existing.pinned,
      weak: entry.weak ?? existing.weak,
      strength: Math.min(1, (existing.strength || 0.5) + 0.1),
      updatedAt: now,
    };
    write(list.map((e) => e.id === existing.id ? merged : e));
    return merged;
  }
  const next: LearningMemoryEntry = {
    id: `mem-${now}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: now, updatedAt: now,
    strength: entry.strength ?? 0.5,
    ...entry,
  };
  write([next, ...list]);
  return next;
}

export function updateMemory(id: string, patch: Partial<LearningMemoryEntry>) {
  const list = read();
  const next = list.map((e) => e.id === id ? { ...e, ...patch, updatedAt: Date.now() } : e);
  write(next);
  return next.find((e) => e.id === id) ?? null;
}

export function deleteMemory(id: string) {
  write(read().filter((e) => e.id !== id));
}

export function isWeak(title: string, subject?: string): boolean {
  const m = findByTitle(title, subject);
  return !!m?.weak || (m ? m.strength < 0.35 : false);
}
