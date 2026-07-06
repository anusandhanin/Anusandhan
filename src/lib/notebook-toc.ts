// Notebook Table of Contents helpers.
// - `slugify` produces stable, ASCII-friendly ids for heading anchors.
// - `extractToc` scans raw markdown for h1/h2/h3/h4 (ignoring fenced code)
//   and returns a flat list the sidebar can render.

export type TocItem = {
  id: string;
  text: string;
  depth: 1 | 2 | 3 | 4;
};

export function slugify(input: string): string {
  return (input || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 80) || "section";
}

/** Recursively read plain text out of a React children tree. */
export function nodeText(node: unknown): string {
  if (node == null || typeof node === "boolean") return "";
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(nodeText).join("");
  if (typeof node === "object" && node && "props" in (node as any)) {
    return nodeText((node as any).props?.children);
  }
  return "";
}

export function extractToc(markdown: string): TocItem[] {
  const src = markdown ?? "";
  const items: TocItem[] = [];
  const seen = new Map<string, number>();
  let inFence = false;
  const lines = src.split("\n");
  for (const raw of lines) {
    if (/^\s*```/.test(raw)) { inFence = !inFence; continue; }
    if (inFence) continue;
    const m = raw.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (!m) continue;
    const depth = m[1].length as 1 | 2 | 3 | 4;
    // Strip inline markdown (bold/italic/code/links) for a clean label.
    const text = m[2]
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/\*([^*]+)\*/g, "$1")
      .replace(/_([^_]+)_/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
      .trim();
    if (!text) continue;
    let id = slugify(text);
    const n = seen.get(id) ?? 0;
    seen.set(id, n + 1);
    if (n > 0) id = `${id}-${n}`;
    items.push({ id, text, depth });
  }
  return items;
}
