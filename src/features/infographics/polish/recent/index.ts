/**
 * Recently-used memory — themes, palettes, visual types, templates,
 * subjects. Small MRU rings persisted to localStorage.
 */

export type RecentKind = "theme" | "palette" | "visual-type" | "template" | "subject";

interface Entry {
  value: string;
  at: number;
}

const MAX = 8;
const KEY = (kind: RecentKind) => `infographics.recent.${kind}.v1`;

function read(kind: RecentKind): Entry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY(kind));
    return raw ? (JSON.parse(raw) as Entry[]) : [];
  } catch {
    return [];
  }
}

function write(kind: RecentKind, entries: Entry[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY(kind), JSON.stringify(entries));
  } catch {
    /* ignore */
  }
}

export function trackUse(kind: RecentKind, value: string): void {
  const current = read(kind).filter((e) => e.value !== value);
  current.unshift({ value, at: Date.now() });
  write(kind, current.slice(0, MAX));
}

export function listRecent(kind: RecentKind, limit = MAX): string[] {
  return read(kind).slice(0, limit).map((e) => e.value);
}

export function clearRecent(kind: RecentKind): void {
  write(kind, []);
}
