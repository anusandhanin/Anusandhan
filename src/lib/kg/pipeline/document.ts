import type { RawDocument, ExtractedText, Citation } from "../types";

export interface DocumentParser {
  canParse: (mime: string) => boolean;
  parse: (raw: RawDocument) => Promise<ExtractedText>;
}

export class DocumentPipeline {
  private parsers: DocumentParser[] = [];
  register(p: DocumentParser) { this.parsers.push(p); }
  async parse(raw: RawDocument): Promise<ExtractedText> {
    const parser = this.parsers.find((p) => p.canParse(raw.mime));
    if (!parser) throw new Error(`no parser for mime ${raw.mime}`);
    return parser.parse(raw);
  }
}

export function cleanText(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/\u00A0/g, " ")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Fallback text-only parser. Real PDF/OCR/DOCX adapters are supplied by host. */
export const plainTextParser: DocumentParser = {
  canParse: (m) => m.startsWith("text/") || m === "application/json",
  parse: async (raw) => {
    const text = cleanText(raw.text ?? new TextDecoder().decode(raw.bytes ?? new Uint8Array()));
    const citations: Citation[] = [{ sourceId: raw.sourceId }];
    const headings = [...text.matchAll(/^#{1,6}\s+(.+)$/gm)].map((m, i) => ({
      page: 1, level: m[0].split(/\s/)[0].length, text: m[1] ?? `Heading ${i + 1}`,
    }));
    return {
      sourceId: raw.sourceId, text,
      pages: [{ page: 1, text }],
      images: [], tables: [], formulas: [], headings, citations,
    };
  },
};
