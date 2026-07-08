// PDF document intelligence — Phase 4.2.
//
// Runs entirely in the browser (pdfjs uses DOMMatrix). Extracts the document's
// knowledge structure — metadata, native table of contents, or a heading
// heuristic fallback — and persists it to Postgres via the browser Supabase
// client so subsequent sessions skip the re-parse (the "hybrid" model).
//
// This file must not import react-pdf statically; it's called from a
// client-only path in the workspace route, and the pdf proxy is passed in.

import { supabase } from "@/integrations/supabase/client";

// pdfjs types come through react-pdf's onLoadSuccess. We only touch a small
// surface so we keep this typed loosely on purpose.
// Kept loose on purpose — the real pdfjs proxy has a much bigger surface and
// its .d.ts changes across versions. We only touch these methods.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type PdfProxy = any;

type PdfPageProxy = {
  getTextContent: () => Promise<{ items: Array<TextItem> }>;
};

type TextItem = {
  str: string;
  transform?: number[]; // [a,b,c,d,e,f] — d is font height
  height?: number;
  fontName?: string;
};

type OutlineNode = {
  title: string;
  dest?: unknown;
  items?: OutlineNode[];
};

export type DocSection = {
  id?: string;
  title: string;
  level: number;         // 1 = chapter, 2 = section, 3 = subsection
  page_start: number | null;
  page_end?: number | null;
  kind?: "heading" | "chapter" | "section" | "figure" | "table" | "formula";
  sort_order: number;
  parent_id?: string | null;
};

export type DocIndex = {
  documentId: string;
  title: string | null;
  subject: string | null;
  author: string | null;
  pageCount: number;
  sections: DocSection[];
  extractionSource: "client" | "server" | "hybrid";
  extractedAt: string;
};

// ---------- Public API -------------------------------------------------------

export async function loadDocIndex(
  userId: string,
  storagePath: string,
): Promise<DocIndex | null> {
  const { data: doc } = await supabase
    .from("pdf_documents")
    .select("id,title,subject,author,page_count,extraction_source,extracted_at")
    .eq("user_id", userId)
    .eq("storage_path", storagePath)
    .maybeSingle();
  if (!doc || !doc.extracted_at) return null;

  const { data: sections } = await supabase
    .from("pdf_sections")
    .select("id,title,level,page_start,page_end,kind,sort_order,parent_id")
    .eq("document_id", doc.id)
    .order("sort_order", { ascending: true });

  return {
    documentId: doc.id,
    title: doc.title,
    subject: doc.subject,
    author: doc.author,
    pageCount: doc.page_count ?? 0,
    extractionSource: (doc.extraction_source as DocIndex["extractionSource"]) ?? "client",
    extractedAt: doc.extracted_at,
    sections: (sections ?? []).map((s) => ({
      id: s.id,
      title: s.title,
      level: s.level ?? 1,
      page_start: s.page_start,
      page_end: s.page_end,
      kind: (s.kind ?? "heading") as DocSection["kind"],
      sort_order: s.sort_order ?? 0,
      parent_id: s.parent_id,
    })),
  };
}

/** Ensure a pdf_documents row exists and return its id + previously-saved index. */
export async function ensureDocRow(input: {
  userId: string;
  storagePath: string;
  fileName: string;
  fileSize: number;
}): Promise<{ documentId: string; existing: DocIndex | null }> {
  const existing = await loadDocIndex(input.userId, input.storagePath);
  if (existing) return { documentId: existing.documentId, existing };

  const { data, error } = await supabase
    .from("pdf_documents")
    .upsert(
      {
        user_id: input.userId,
        storage_path: input.storagePath,
        file_name: input.fileName,
        file_size: input.fileSize,
        extraction_status: "indexing",
      },
      { onConflict: "user_id,storage_path" },
    )
    .select("id")
    .single();
  if (error) throw error;

  // Fire-and-forget: hand the document to the Raman Document Reader agent.
  // Runs asynchronously on the server; failures surface via document_knowledge.status.
  void (async () => {
    try {
      const { processDocument } = await import("@/lib/raman-doc-agent.functions");
      await processDocument({ data: { documentId: data.id } });
    } catch (err) {
      console.warn("[raman-doc-agent] processDocument failed", err);
    }
  })();

  return { documentId: data.id, existing: null };
}

/**
 * Extract the document knowledge structure from an open pdfjs proxy.
 * Prefers the native outline; falls back to a font-size heading heuristic on
 * the first N pages so we still get a TOC for scanned or outline-less PDFs.
 */
export async function extractDocIndex(
  pdf: PdfProxy,
  opts?: { headingScanPages?: number },
): Promise<Omit<DocIndex, "documentId">> {
  const pageCount = pdf.numPages;
  const meta = await safe(() => pdf.getMetadata(), { info: {} });
  const info = (meta?.info ?? {}) as Record<string, unknown>;
  const title = firstString(info.Title, info.dc_title) ?? null;
  const subject = firstString(info.Subject, info.Keywords) ?? null;
  const author = firstString(info.Author, info.Creator) ?? null;

  // 1) Native outline
  const outline = (await safe<OutlineNode[] | null>(() => pdf.getOutline(), null)) ?? null;
  let sections: DocSection[] = [];
  if (outline && outline.length) {
    sections = await outlineToSections(pdf, outline);
  }

  // 2) Fallback: font-size heading heuristic across first N pages
  if (sections.length === 0) {
    const scan = Math.min(opts?.headingScanPages ?? 60, pageCount);
    sections = await headingHeuristic(pdf, scan);
  }

  // Fill page_end using next section's page_start
  for (let i = 0; i < sections.length; i++) {
    const next = sections[i + 1];
    if (sections[i].page_start != null) {
      sections[i].page_end = next?.page_start ? Math.max(sections[i].page_start!, next.page_start - 1) : pageCount;
    }
  }

  return {
    title,
    subject,
    author,
    pageCount,
    sections,
    extractionSource: "client",
    extractedAt: new Date().toISOString(),
  };
}

/** Persist the freshly-extracted index. Replaces any prior sections for this doc. */
export async function saveDocIndex(
  userId: string,
  documentId: string,
  index: Omit<DocIndex, "documentId">,
): Promise<void> {
  await supabase
    .from("pdf_documents")
    .update({
      title: index.title,
      subject: index.subject,
      author: index.author,
      page_count: index.pageCount,
      extraction_status: "ready",
      extraction_source: index.extractionSource,
      extracted_at: index.extractedAt,
    })
    .eq("id", documentId);

  // Replace sections wholesale — this table is essentially derived.
  await supabase.from("pdf_sections").delete().eq("document_id", documentId);
  if (index.sections.length) {
    const rows = index.sections.map((s, i) => ({
      document_id: documentId,
      user_id: userId,
      title: s.title,
      level: s.level,
      page_start: s.page_start,
      page_end: s.page_end ?? null,
      kind: s.kind ?? "heading",
      sort_order: s.sort_order ?? i,
    }));
    // Chunk to stay well under any request size limit.
    for (let i = 0; i < rows.length; i += 200) {
      await supabase.from("pdf_sections").insert(rows.slice(i, i + 200));
    }
  }
}

/** Find the section a page belongs to. */
export function currentSectionFor(index: DocIndex | null, page: number): DocSection | null {
  if (!index) return null;
  // Choose the deepest section whose page_start ≤ page ≤ page_end.
  let best: DocSection | null = null;
  for (const s of index.sections) {
    if (s.page_start == null) continue;
    const end = s.page_end ?? index.pageCount;
    if (page >= s.page_start && page <= end) {
      if (!best || s.level > best.level) best = s;
    }
  }
  return best;
}

/** Compact prompt-friendly rendering of the TOC + current-position context. */
export function docContextForPrompt(index: DocIndex | null, page: number): string {
  if (!index || index.sections.length === 0) return "";
  const cur = currentSectionFor(index, page);
  const lines: string[] = [];
  lines.push(`[Document intelligence]`);
  if (index.title) lines.push(`Title: ${index.title}`);
  if (index.subject) lines.push(`Subject: ${index.subject}`);
  lines.push(`Pages: ${index.pageCount}`);
  if (cur) lines.push(`Currently reading: "${cur.title}" (p.${cur.page_start}${cur.page_end ? `–${cur.page_end}` : ""})`);
  lines.push(`Table of contents:`);
  // Cap to keep the prompt lean on huge textbooks.
  const cap = 80;
  const toc = index.sections.slice(0, cap);
  for (const s of toc) {
    const indent = "  ".repeat(Math.max(0, s.level - 1));
    lines.push(`${indent}- ${s.title}${s.page_start ? `  (p.${s.page_start})` : ""}`);
  }
  if (index.sections.length > cap) lines.push(`  …and ${index.sections.length - cap} more entries`);
  return lines.join("\n");
}

// ---------- Reading progress -------------------------------------------------

export async function saveReadingProgress(input: {
  userId: string;
  documentId: string;
  currentPage: number;
  currentSectionId?: string | null;
  recentPages: number[];
}): Promise<void> {
  await supabase
    .from("pdf_reading_progress")
    .upsert(
      {
        user_id: input.userId,
        document_id: input.documentId,
        current_page: input.currentPage,
        current_section_id: input.currentSectionId ?? null,
        recent_pages: input.recentPages.slice(-20),
        last_read_at: new Date().toISOString(),
      },
      { onConflict: "user_id,document_id" },
    );
}

export async function loadReadingProgress(userId: string, documentId: string) {
  const { data } = await supabase
    .from("pdf_reading_progress")
    .select("current_page,current_section_id,recent_pages,seconds_read,last_read_at")
    .eq("user_id", userId)
    .eq("document_id", documentId)
    .maybeSingle();
  return data ?? null;
}

// ---------- Internals --------------------------------------------------------

async function outlineToSections(
  pdf: PdfProxy,
  nodes: OutlineNode[],
  level = 1,
  acc: DocSection[] = [],
): Promise<DocSection[]> {
  for (const n of nodes) {
    let page: number | null = null;
    try {
      let dest = n.dest as unknown;
      if (typeof dest === "string") dest = await pdf.getDestination(dest);
      if (Array.isArray(dest) && dest[0]) {
        const idx = await pdf.getPageIndex(dest[0]);
        page = idx + 1;
      }
    } catch {
      // silent — page number is best-effort
    }
    acc.push({
      title: cleanTitle(n.title),
      level,
      page_start: page,
      sort_order: acc.length,
      kind: level === 1 ? "chapter" : "section",
    });
    if (n.items?.length) await outlineToSections(pdf, n.items, level + 1, acc);
  }
  return acc;
}

async function headingHeuristic(pdf: PdfProxy, pagesToScan: number): Promise<DocSection[]> {
  // Two-pass: collect all font sizes to find heading thresholds, then extract.
  const samples: Array<{ page: number; str: string; size: number; fontName?: string }> = [];
  for (let p = 1; p <= pagesToScan; p++) {
    const page = await safe<PdfPageProxy | null>(() => pdf.getPage(p), null);
    if (!page) continue;
    const content = await safe<{ items: TextItem[] }>(() => page.getTextContent(), { items: [] });
    for (const it of content.items) {
      const s = (it.str ?? "").trim();
      if (!s || s.length > 140) continue;
      const size = fontHeightOf(it);
      if (!size) continue;
      samples.push({ page: p, str: s, size, fontName: it.fontName });
    }
  }
  if (!samples.length) return [];

  // Determine the top two font-size buckets → chapter (largest), section (next).
  const sizes = Array.from(new Set(samples.map((s) => Math.round(s.size * 10) / 10))).sort((a, b) => b - a);
  const chapterMin = sizes[0];
  const sectionMin = sizes[1] ?? sizes[0];
  const bodyMin = median(samples.map((s) => s.size));
  // If everything is the same size (e.g. scanned uniform PDF), give up.
  if (chapterMin <= bodyMin * 1.15) return [];

  const out: DocSection[] = [];
  const seen = new Set<string>();
  for (const s of samples) {
    const isChapter = s.size >= chapterMin - 0.05;
    const isSection = !isChapter && s.size >= sectionMin - 0.05 && s.size > bodyMin * 1.1;
    if (!isChapter && !isSection) continue;
    if (!looksLikeHeading(s.str)) continue;
    const key = `${s.page}::${s.str.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      title: cleanTitle(s.str),
      level: isChapter ? 1 : 2,
      page_start: s.page,
      sort_order: out.length,
      kind: isChapter ? "chapter" : "section",
    });
  }
  return out;
}

function fontHeightOf(item: TextItem): number {
  if (item.height && item.height > 0) return item.height;
  const t = item.transform;
  if (t && t.length >= 4) return Math.abs(t[3]);
  return 0;
}

function looksLikeHeading(s: string): boolean {
  const trimmed = s.trim();
  if (trimmed.length < 2 || trimmed.length > 120) return false;
  // Reject sentences that end in a period followed by more text — probably body.
  if (/[.!?]\s+\S/.test(trimmed)) return false;
  // Prefer titles that start with a capital letter, number, or common heading token.
  return /^[A-Z0-9]|^Chapter\b|^Unit\b|^Section\b/.test(trimmed);
}

function cleanTitle(t: string): string {
  return t.replace(/\s+/g, " ").trim().slice(0, 200);
}

function median(nums: number[]): number {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

function firstString(...vals: unknown[]): string | null {
  for (const v of vals) {
    if (typeof v === "string" && v.trim()) return v.trim().slice(0, 300);
  }
  return null;
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}
