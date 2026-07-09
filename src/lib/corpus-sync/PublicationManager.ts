import type { ChangeEvent } from "./types";

export type PublicationStage =
  | "detected"
  | "validated"
  | "ai_reviewed"
  | "human_review"
  | "approved"
  | "published"
  | "indexed"
  | "rejected";

export interface PublicationRecord {
  eventId: string;
  stage: PublicationStage;
  history: Array<{ stage: PublicationStage; at: string; actor?: string; note?: string }>;
}

export class PublicationManager {
  private records = new Map<string, PublicationRecord>();

  begin(event: ChangeEvent): PublicationRecord {
    const record: PublicationRecord = {
      eventId: event.id,
      stage: "detected",
      history: [{ stage: "detected", at: event.timestamp }],
    };
    this.records.set(event.id, record);
    return record;
  }

  advance(eventId: string, stage: PublicationStage, actor?: string, note?: string) {
    const rec = this.records.get(eventId);
    if (!rec) throw new Error(`unknown publication ${eventId}`);
    rec.stage = stage;
    rec.history.push({ stage, at: new Date().toISOString(), actor, note });
    return rec;
  }

  get(eventId: string) {
    return this.records.get(eventId);
  }

  pendingReviews(): PublicationRecord[] {
    return [...this.records.values()].filter((r) => r.stage === "human_review");
  }
}
