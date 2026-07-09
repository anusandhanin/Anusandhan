import type { ContentSource, RawDocument } from "../types";
import type { SourceAdapter } from "../sources/registry";

/** Adapter for any source whose payload is already text (or fetchable as text). */
const textAdapter = (kind: ContentSource["kind"], mime: string): SourceAdapter => ({
  kind,
  async load(source): Promise<RawDocument> {
    let text = "";
    if (source.uri.startsWith("inline:")) {
      text = decodeURIComponent(source.uri.slice("inline:".length));
    } else if (typeof fetch === "function") {
      const res = await fetch(source.uri);
      if (!res.ok) throw new Error(`failed to load ${source.uri}: ${res.status}`);
      text = await res.text();
    } else {
      throw new Error("no fetch available and uri is not inline");
    }
    return { sourceId: source.id, mime, text, uri: source.uri };
  },
});

/** Adapter for binary sources (PDF/images/scans). Bytes are returned untouched;
 *  the downstream document pipeline is expected to parse them (OCR etc.). */
const binaryAdapter = (kind: ContentSource["kind"], mime: string): SourceAdapter => ({
  kind,
  async load(source): Promise<RawDocument> {
    if (source.uri.startsWith("inline-b64:")) {
      const b64 = source.uri.slice("inline-b64:".length);
      const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return { sourceId: source.id, mime, bytes, uri: source.uri };
    }
    if (typeof fetch === "function") {
      const res = await fetch(source.uri);
      if (!res.ok) throw new Error(`failed to load ${source.uri}: ${res.status}`);
      const buf = new Uint8Array(await res.arrayBuffer());
      return { sourceId: source.id, mime, bytes: buf, uri: source.uri };
    }
    throw new Error("no fetch available");
  },
});

export const builtinSourceAdapters: SourceAdapter[] = [
  textAdapter("markdown", "text/markdown"),
  textAdapter("txt", "text/plain"),
  textAdapter("html", "text/html"),
  textAdapter("csv", "text/csv"),
  textAdapter("json", "application/json"),
  textAdapter("teacher_notes", "text/plain"),
  textAdapter("student_notes", "text/plain"),
  textAdapter("answer_key", "text/plain"),
  textAdapter("notification", "text/plain"),
  textAdapter("syllabus", "text/plain"),
  textAdapter("oer", "text/plain"),
  textAdapter("ncert", "text/plain"),
  textAdapter("pyq", "text/plain"),
  textAdapter("research", "text/plain"),
  textAdapter("slides", "text/plain"),
  textAdapter("public_textbook", "text/plain"),
  binaryAdapter("government_pdf", "application/pdf"),
  binaryAdapter("docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
  binaryAdapter("image", "image/*"),
  binaryAdapter("scanned_book", "application/pdf"),
  binaryAdapter("scanned_handwritten", "application/pdf"),
];
