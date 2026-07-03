// PDF chunking pipeline for Phase 4.4 semantic search.
//
// Runs entirely in the browser off the same pdfjs proxy that drives the
// reader. Produces section-aware ~800 char chunks (120 char overlap) tagged
// with page, chapter, heading, and a coarse `kind` (paragraph / formula /
// definition / example / diagram / table) so the search UI can filter and
// so citations survive back to the exact page.
//
// The extraction is provider-agnostic — we hand plain chunks to the server
// function which owns embeddings and storage. Swap embedding providers
// without touching this file.

import type { DocIndex, DocSection } from "@/lib/pdf-index";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PdfProxy = any;

export type PdfChunk = {
  chunk_index: number;
  page: number;
  page_end?: number;
  section_id?: string | null;
  chapter_title: string | null;
  heading: string | null;
  kind: ChunkKind;
  text: string;
};

export type ChunkKind =
  | "paragraph"
  | "formula"
  | "definition"
  | "example"
  | "diagram"
  | "table";

const TARGET_LEN = 800;
const OVERLAP = 120;
const HARD_MAX = 1400;

type PageText = { page: number; text: string };

/** Walk every page, join text items into readable paragraphs. */
async function readAllPages(pdf: PdfProxy): Promise<PageText[]> {
  const out: PageText[] = [];
  const total = pdf.numPages as number;
  for (let p = 1; p <= total; p++) {
    try {
      const page = await pdf.getPage(p);
      const content = await page.getTextContent();
      // Join with heuristics: newlines when a big y-jump happens between items.
      let last_y: number | null = null;
      const parts: string[] = [];
      for (const it of content.items as Array<{ str: string; transform?: number[] }>) {
        const s = it.str ?? "";
        const y = it.transform?.[5];
        if (last_y != null && typeof y === "number" && Math.abs(y - last_y) > 4) {
          parts.push("\n");
        }
        parts.push(s);
        if (typeof y === "number") last_y = y;
      }
      const raw = parts.join(" ").replace(/[ \t]+/g, " ").replace(/\s*\n\s*/g, "\n").trim();
      out.push({ page: p, text: raw });
    } catch (e) {
      console.warn("[pdf-chunker] failed page", p, e);
      out.push({ page: p, text: "" });
    }
  }
  return out;
}

/** Assign each page to its deepest containing section. */
function sectionForPage(sections: DocSection[], page: number, pageCount: number): DocSection | null {
  let best: DocSection | null = null;
  for (const s of sections) {
    if (s.page_start == null) continue;
    const end = s.page_end ?? pageCount;
    if (page >= s.page_start && page <= end) {
      if (!best || s.level > best.level) best = s;
    }
  }
  return best;
}

/** Coarse classifier — good enough to power the filter chips. */
export function classifyChunkKind(text: string): ChunkKind {
  const t = text.trim();
  const lower = t.toLowerCase();
  if (/\$\$|\\begin\{equation|\\frac|\\sum|\\int|=[\s\S]{0,80}(?:\+|\-|\/|\\)/.test(t)) return "formula";
  if (/^(definition|def\.)[:.\s]/i.test(t) || /\bis defined as\b|\bis called\b/i.test(lower)) return "definition";
  if (/^(example|ex\.|worked example|illustration)[:.\s]/i.test(t) || /\bfor example\b/.test(lower)) return "example";
  if (/^(fig(ure|\.))\s*\d/i.test(t) || /\bdiagram\b|\bschematic\b/i.test(lower)) return "diagram";
  if (/^(table)\s*\d/i.test(t) || /\|.+\|.+\|/.test(t)) return "table";
  return "paragraph";
}

/** Break a page's text into ~TARGET_LEN paragraph-aware chunks with overlap. */
function splitPage(text: string): string[] {
  if (!text) return [];
  const paragraphs = text.split(/\n{1,}/).map((p) => p.trim()).filter(Boolean);
  const chunks: string[] = [];
  let buf = "";
  const flush = () => {
    if (buf.trim().length >= 40) chunks.push(buf.trim());
    buf = "";
  };
  for (const p of paragraphs) {
    if (p.length > HARD_MAX) {
      // Hard-split monster paragraphs on sentence boundaries.
      flush();
      const sentences = p.split(/(?<=[.!?])\s+/);
      for (const s of sentences) {
        if ((buf + " " + s).length > TARGET_LEN) { flush(); }
        buf = buf ? `${buf} ${s}` : s;
      }
      flush();
      continue;
    }
    if ((buf + "\n" + p).length > TARGET_LEN) flush();
    buf = buf ? `${buf}\n${p}` : p;
  }
  flush();
  // Add overlap by prefixing each chunk with the tail of the previous one.
  if (chunks.length <= 1) return chunks;
  const overlapped: string[] = [chunks[0]];
  for (let i = 1; i < chunks.length; i++) {
    const prev = chunks[i - 1];
    const tail = prev.slice(Math.max(0, prev.length - OVERLAP));
    overlapped.push(`${tail} ${chunks[i]}`.trim());
  }
  return overlapped;
}

export type ChunkPipelineProgress = { total: number; done: number };

/**
 * Extract every chunk for a PDF. Cheap: pure browser work, no network.
 * The heavy step (embedding + storage) happens on the server.
 */
export async function extractPdfChunks(
  pdf: PdfProxy,
  index: DocIndex | null,
  onProgress?: (p: ChunkPipelineProgress) => void,
): Promise<PdfChunk[]> {
  const pages = await readAllPages(pdf);
  const pageCount = pdf.numPages as number;
  const chunks: PdfChunk[] = [];
  let n = 0;
  for (const { page, text } of pages) {
    const section = sectionForPage(index?.sections ?? [], page, pageCount);
    // Detect a heading line as the first short capitalized line on the page.
    const firstLine = text.split(/\n/, 1)[0]?.trim() ?? "";
    const heading = firstLine.length > 2 && firstLine.length < 120 && /^[A-Z0-9]/.test(firstLine) ? firstLine : null;
    const parts = splitPage(text);
    for (const body of parts) {
      chunks.push({
        chunk_index: n++,
        page,
        section_id: section?.id ?? null,
        chapter_title: section?.title ?? null,
        heading,
        kind: classifyChunkKind(body),
        text: body,
      });
    }
    onProgress?.({ total: pageCount, done: page });
  }
  return chunks;
}
