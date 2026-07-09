import type { ContentSource, RawDocument } from "../types";
import type {
  ResourceConnector, ConnectorConfig, ConnectorCapabilities,
  ConnectorHealth, FetchedResource,
} from "./types";
import { DownloadManager } from "./download";
import { classifyDocument } from "./classifier";

const TEXT_KINDS: ContentSource["kind"][] = [
  "markdown", "txt", "html", "csv", "json", "teacher_notes",
  "student_notes", "answer_key", "notification", "syllabus",
  "oer", "ncert", "pyq", "research", "slides", "public_textbook",
];
const BINARY_KINDS: ContentSource["kind"][] = [
  "government_pdf", "docx", "image", "scanned_book", "scanned_handwritten",
];
const MIME: Partial<Record<ContentSource["kind"], string>> = {
  markdown: "text/markdown", txt: "text/plain", html: "text/html",
  csv: "text/csv", json: "application/json", government_pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  image: "image/*", scanned_book: "application/pdf", scanned_handwritten: "application/pdf",
};

const capabilities: ConnectorCapabilities = {
  formats: [...TEXT_KINDS, ...BINARY_KINDS],
  supportsIncremental: true,
  supportsResume: false,
  supportsScheduling: true,
};

/** Default HTTP connector — fetches any URI, delegates binary decoding to the downstream pipeline. */
export class HttpFileConnector implements ResourceConnector {
  readonly id = "http-file";
  readonly capabilities = capabilities;
  private downloader = new DownloadManager();

  supports(source: ContentSource) {
    return TEXT_KINDS.includes(source.kind) || BINARY_KINDS.includes(source.kind);
  }

  async fetch(source: ContentSource, config: ConnectorConfig = {}): Promise<FetchedResource> {
    const asText = TEXT_KINDS.includes(source.kind);
    const uri = source.uri;
    let raw: RawDocument;
    let etag: string | undefined;
    let lastModified: string | undefined;
    let bytes: number | undefined;

    if (uri.startsWith("inline:")) {
      raw = { sourceId: source.id, mime: MIME[source.kind] ?? "text/plain", text: decodeURIComponent(uri.slice(7)), uri };
    } else if (uri.startsWith("inline-b64:")) {
      const b64 = uri.slice(11);
      const bin = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
      const buf = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
      raw = { sourceId: source.id, mime: MIME[source.kind] ?? "application/octet-stream", bytes: buf, uri };
      bytes = buf.byteLength;
    } else {
      const res = await this.downloader.download(uri, config, { asText });
      etag = res.etag; lastModified = res.lastModified;
      bytes = res.bytes?.byteLength;
      raw = asText
        ? { sourceId: source.id, mime: MIME[source.kind] ?? res.contentType ?? "text/plain", text: res.text ?? "", uri }
        : { sourceId: source.id, mime: MIME[source.kind] ?? res.contentType ?? "application/octet-stream", bytes: res.bytes, uri };
    }
    const hint = `${uri} ${raw.text?.slice(0, 512) ?? ""}`;
    return { source, raw, etag, lastModified, bytes, classification: classifyDocument(hint).kind === "Unknown" ? undefined : classifyDocument(hint) as unknown as FetchedResource["classification"] };
  }

  async health(): Promise<ConnectorHealth> { return typeof fetch === "function" ? "healthy" : "degraded"; }
}
