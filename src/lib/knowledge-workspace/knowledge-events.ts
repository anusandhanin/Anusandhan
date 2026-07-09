/**
 * Knowledge Workspace — event helpers.
 *
 * Publishes note-relationship / navigation events onto the shared workflow
 * event bus. The existing Knowledge Graph consumer subscribes to these
 * events and owns persistence. This module NEVER writes to the KG directly.
 */

import { eventBus, type EventRecord } from "@/lib/workflow";

export const KNOWLEDGE_EVENTS = {
  LinkCreated:        "note.link.created",
  LinkUpdated:        "note.link.updated",
  LinkDeleted:        "note.link.deleted",
  BacklinkDiscovered: "backlink.discovered",
  CollectionUpdated:  "collection.updated",
  Navigation:         "knowledge.navigation",
  ConceptReferenced:  "concept.referenced",
} as const;

export type KnowledgeEventName =
  (typeof KNOWLEDGE_EVENTS)[keyof typeof KNOWLEDGE_EVENTS];

function genId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export function publishKnowledgeEvent(input: {
  user_id: string;
  name: KnowledgeEventName;
  correlation_id?: string;
  payload?: Record<string, unknown>;
}): void {
  const record: EventRecord = {
    id: genId("kw"),
    correlation_id: input.correlation_id ?? genId("cor"),
    timestamp: new Date().toISOString(),
    category: "knowledge-workspace",
    name: input.name,
    producer: "knowledge-workspace",
    payload: { user_id: input.user_id, ...(input.payload ?? {}) },
    metadata: {},
    version: "1.0.0",
    status: "pending",
    priority: "normal",
    retry_count: 0,
  };
  void Promise.resolve().then(() => eventBus.publish(record).catch(() => {}));
}
