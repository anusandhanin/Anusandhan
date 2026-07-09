export function slugify(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function stableId(...parts: (string | number | undefined)[]): string {
  const s = parts.filter((p) => p !== undefined).join("|");
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `kg_${(h >>> 0).toString(36)}`;
}

export function nowIso(): string {
  return new Date().toISOString();
}

export function approxTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}
