import type { GroundedResponse, GroundingRequest } from "./types";

interface Entry { at: number; value: GroundedResponse; }

/** Semantic-ish cache keyed by (userId, examId, topic, normalized query, provider). */
export class GroundingCache {
  private map = new Map<string, Entry>();
  constructor(private ttlMs = 5 * 60_000) {}

  key(req: GroundingRequest): string {
    const q = req.query.trim().toLowerCase().replace(/\s+/g, " ");
    return [req.userId, req.examId, req.topicId ?? "", q, req.provider ?? "default", req.model ?? "default"].join("|");
  }
  get(req: GroundingRequest): GroundedResponse | undefined {
    const key = this.key(req);
    const entry = this.map.get(key);
    if (!entry) return undefined;
    if (Date.now() - entry.at > this.ttlMs) { this.map.delete(key); return undefined; }
    return entry.value;
  }
  set(req: GroundingRequest, value: GroundedResponse) {
    this.map.set(this.key(req), { at: Date.now(), value });
  }
  invalidate() { this.map.clear(); }
  size() { return this.map.size; }
}
