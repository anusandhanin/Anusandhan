import type { Chunk, ExtractedText, EntityMetadata } from "../types";
import { approxTokens, stableId } from "../util";

export interface ChunkOptions {
  maxTokens?: number;
  overlapTokens?: number;
  splitByHeading?: boolean;
}

export function chunkDocument(
  extracted: ExtractedText,
  metadata: EntityMetadata = {},
  opts: ChunkOptions = {},
): Chunk[] {
  const maxTokens = opts.maxTokens ?? 700;
  const overlap = opts.overlapTokens ?? 80;
  const chunks: Chunk[] = [];

  const segments = splitByHeadings(extracted, opts.splitByHeading ?? true);
  let order = 0;
  for (const seg of segments) {
    for (const piece of packSemantic(seg.text, maxTokens, overlap)) {
      const id = stableId(extracted.sourceId, seg.heading, order, piece.slice(0, 40));
      chunks.push({
        id, sourceId: extracted.sourceId, text: piece,
        tokens: approxTokens(piece), order: order++,
        hierarchy: { heading: seg.heading, chapter: metadata.chapter, topic: metadata.topic },
        location: { page: seg.page },
        metadata,
      });
    }
  }
  return chunks;
}

function splitByHeadings(e: ExtractedText, enabled: boolean) {
  if (!enabled || !e.headings.length) return [{ heading: undefined as string | undefined, page: 1, text: e.text }];
  const out: { heading?: string; page: number; text: string }[] = [];
  const positions = e.headings.map((h) => ({ ...h, idx: e.text.indexOf(h.text) })).filter((h) => h.idx >= 0);
  positions.sort((a, b) => a.idx - b.idx);
  for (let i = 0; i < positions.length; i++) {
    const start = positions[i].idx;
    const end = i + 1 < positions.length ? positions[i + 1].idx : e.text.length;
    out.push({ heading: positions[i].text, page: positions[i].page, text: e.text.slice(start, end) });
  }
  return out;
}

function packSemantic(text: string, maxTokens: number, overlap: number): string[] {
  const paragraphs = text.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const out: string[] = [];
  let buf = "";
  for (const p of paragraphs) {
    const candidate = buf ? `${buf}\n\n${p}` : p;
    if (approxTokens(candidate) > maxTokens && buf) {
      out.push(buf);
      const tail = buf.slice(-overlap * 4);
      buf = `${tail}\n\n${p}`;
    } else {
      buf = candidate;
    }
  }
  if (buf.trim()) out.push(buf);
  return out.length ? out : [text];
}
