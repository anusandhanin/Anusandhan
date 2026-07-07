// Binary document parsers for the Content Intelligence Pipeline.
//
// Runs inside the Cloudflare Worker SSR runtime. All parsers are pure-JS /
// WASM (no native bindings, no filesystem). Each parser returns plain text
// plus lightweight metadata; the ingestion worker persists the text and
// hands it off to the extraction stage.
//
// Supported MIME types:
//   application/pdf                            → unpdf (WASM)
//   application/vnd.openxmlformats-*.document  → DOCX via fflate + w:t
//   application/vnd.openxmlformats-*.presentation → PPTX via fflate + a:t
//   application/vnd.openxmlformats-*.sheet     → XLSX via SheetJS
//   application/msword / vnd.ms-*              → best-effort text scrape
//   text/html                                  → tag strip
//   text/markdown, text/plain, text/csv        → passthrough
//   application/json, application/xml          → passthrough

import { unzipSync, strFromU8 } from "fflate";
import { extractText, getDocumentProxy } from "unpdf";
import * as XLSX from "xlsx";

export type ParseResult = {
  text: string;
  page_count: number | null;
  format: string;
  needs_ocr: boolean;
  warnings: string[];
};

const MAX_TEXT = 500_000;

function clip(text: string): string {
  return text.length > MAX_TEXT ? text.slice(0, MAX_TEXT) : text;
}

// ---------- PDF -----------------------------------------------------------

async function parsePdf(bytes: Uint8Array): Promise<ParseResult> {
  const pdf = await getDocumentProxy(bytes);
  const { totalPages, text } = await extractText(pdf, { mergePages: true });
  const merged = Array.isArray(text) ? text.join("\n\n") : String(text ?? "");
  const cleaned = merged.replace(/\u0000/g, "").trim();
  const needs_ocr = cleaned.length < 40 * Math.max(1, totalPages);
  return {
    text: clip(cleaned),
    page_count: totalPages,
    format: "pdf",
    needs_ocr,
    warnings: needs_ocr
      ? ["Very little embedded text — likely a scanned PDF; OCR recommended."]
      : [],
  };
}

// ---------- OOXML (DOCX / PPTX) ------------------------------------------

function xmlTextNodes(xml: string, tag: "w:t" | "a:t"): string {
  // Extract text runs. OOXML text runs never contain nested elements, so a
  // permissive regex is safe and avoids pulling in a DOM parser on Workers.
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "g");
  const parts: string[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    parts.push(
      m[1]
        .replace(/&amp;/g, "&")
        .replace(/&lt;/g, "<")
        .replace(/&gt;/g, ">")
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'"),
    );
  }
  return parts.join(" ");
}

function parseDocx(bytes: Uint8Array): ParseResult {
  const files = unzipSync(bytes);
  const doc = files["word/document.xml"];
  if (!doc) throw new Error("DOCX missing word/document.xml");
  const xml = strFromU8(doc);
  // Split paragraphs so we preserve rough structure.
  const paragraphs = xml
    .split(/<\/w:p>/)
    .map((chunk) => xmlTextNodes(chunk + "</w:p>", "w:t").trim())
    .filter(Boolean);
  const text = paragraphs.join("\n").trim();
  return {
    text: clip(text),
    page_count: null,
    format: "docx",
    needs_ocr: false,
    warnings: [],
  };
}

function parsePptx(bytes: Uint8Array): ParseResult {
  const files = unzipSync(bytes);
  const slideNames = Object.keys(files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => {
      const na = Number(a.match(/slide(\d+)\.xml/)?.[1] ?? 0);
      const nb = Number(b.match(/slide(\d+)\.xml/)?.[1] ?? 0);
      return na - nb;
    });
  if (slideNames.length === 0) throw new Error("PPTX contains no slides");
  const chunks: string[] = [];
  for (let i = 0; i < slideNames.length; i++) {
    const xml = strFromU8(files[slideNames[i]]);
    const slideText = xmlTextNodes(xml, "a:t").trim();
    chunks.push(`--- Slide ${i + 1} ---\n${slideText}`);
  }
  return {
    text: clip(chunks.join("\n\n")),
    page_count: slideNames.length,
    format: "pptx",
    needs_ocr: false,
    warnings: [],
  };
}

// ---------- XLSX / CSV ---------------------------------------------------

function parseXlsx(bytes: Uint8Array): ParseResult {
  const wb = XLSX.read(bytes, { type: "array" });
  const chunks: string[] = [];
  for (const sheetName of wb.SheetNames) {
    const sheet = wb.Sheets[sheetName];
    if (!sheet) continue;
    const csv = XLSX.utils.sheet_to_csv(sheet, { blankrows: false });
    chunks.push(`--- Sheet: ${sheetName} ---\n${csv}`);
  }
  return {
    text: clip(chunks.join("\n\n")),
    page_count: wb.SheetNames.length,
    format: "xlsx",
    needs_ocr: false,
    warnings: [],
  };
}

// ---------- HTML ----------------------------------------------------------

function parseHtml(html: string): ParseResult {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
  return {
    text: clip(stripped),
    page_count: null,
    format: "html",
    needs_ocr: false,
    warnings: [],
  };
}

// ---------- Legacy .doc (best-effort) ------------------------------------

function parseLegacyDoc(bytes: Uint8Array): ParseResult {
  // .doc (OLE compound binary) has no pure-JS parser on Workers. We scrape
  // printable ASCII/Latin-1 runs so the caller at least sees the visible
  // text and can flag the doc for re-upload as DOCX/PDF.
  let out = "";
  let run = "";
  for (let i = 0; i < bytes.length; i++) {
    const b = bytes[i];
    if ((b >= 0x20 && b <= 0x7e) || b === 0x0a || b === 0x0d || b === 0x09) {
      run += String.fromCharCode(b);
    } else {
      if (run.length >= 4) out += run + " ";
      run = "";
    }
  }
  if (run.length >= 4) out += run;
  const text = out.replace(/\s+/g, " ").trim();
  return {
    text: clip(text),
    page_count: null,
    format: "doc",
    needs_ocr: false,
    warnings: [
      "Legacy .doc parsed via text scrape. Re-upload as .docx or .pdf for better fidelity.",
    ],
  };
}

// ---------- Dispatcher ----------------------------------------------------

export function detectFormat(mime: string, name: string): string {
  const m = (mime ?? "").toLowerCase();
  const n = (name ?? "").toLowerCase();
  if (m === "application/pdf" || n.endsWith(".pdf")) return "pdf";
  if (
    m === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    n.endsWith(".docx")
  )
    return "docx";
  if (
    m === "application/vnd.openxmlformats-officedocument.presentationml.presentation" ||
    n.endsWith(".pptx")
  )
    return "pptx";
  if (
    m === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" ||
    n.endsWith(".xlsx")
  )
    return "xlsx";
  if (m === "application/msword" || n.endsWith(".doc")) return "doc";
  if (m === "text/html" || n.endsWith(".html") || n.endsWith(".htm")) return "html";
  if (m === "text/markdown" || n.endsWith(".md") || n.endsWith(".markdown")) return "markdown";
  if (m === "text/csv" || n.endsWith(".csv")) return "csv";
  if (m === "application/json" || n.endsWith(".json")) return "json";
  if (m === "application/xml" || m === "text/xml" || n.endsWith(".xml")) return "xml";
  if (m.startsWith("text/") || n.endsWith(".txt")) return "text";
  if (m.startsWith("image/")) return "image";
  return "unknown";
}

export async function parseDocument(
  bytes: Uint8Array,
  mime: string,
  name: string,
): Promise<ParseResult> {
  const format = detectFormat(mime, name);
  switch (format) {
    case "pdf":
      return parsePdf(bytes);
    case "docx":
      return parseDocx(bytes);
    case "pptx":
      return parsePptx(bytes);
    case "xlsx":
      return parseXlsx(bytes);
    case "doc":
      return parseLegacyDoc(bytes);
    case "html":
      return parseHtml(new TextDecoder("utf-8").decode(bytes));
    case "markdown":
    case "text":
    case "csv":
    case "json":
    case "xml": {
      const text = new TextDecoder("utf-8").decode(bytes).replace(/\u0000/g, "");
      return {
        text: clip(text.trim()),
        page_count: null,
        format,
        needs_ocr: false,
        warnings: [],
      };
    }
    case "image":
      return {
        text: "",
        page_count: 1,
        format: "image",
        needs_ocr: true,
        warnings: ["Image source — OCR stage required to extract text."],
      };
    default:
      return {
        text: "",
        page_count: null,
        format: "unknown",
        needs_ocr: false,
        warnings: [`Unsupported format for MIME "${mime}" / name "${name}".`],
      };
  }
}
