/**
 * AI Notes — context builder.
 *
 * Assembles everything the orchestrator prompt needs. Reuses existing
 * building blocks: `ReaderContext` (Slice 3), `buildGroundingPackage`
 * (Slice 3.5), `NotesStore` / `NotesWorkspace` (Slice 4.1), and the
 * per-user AI notes memory (this slice). Never queries providers.
 */

import { buildGroundingPackage, type GroundingPackage } from "@/lib/reader-grounding";
import { getNotesStore, type Note, type NoteSourceRef } from "@/lib/smart-notes";
import { readAINoteMemory, type AINoteMemory } from "./ai-notes-memory";
import type { ReaderContext } from "@/lib/reader-ai";

export type AINoteContext = {
  correlation_id: string;
  user_id: string;
  language: AINoteMemory["language"];
  memory: AINoteMemory;
  reader: ReaderContext | null;
  grounding: GroundingPackage | null;
  active_note: {
    id?: string;
    title: string;
    body: string;
    tags: string[];
    sources: NoteSourceRef[];
  } | null;
  selection?: string;
  recent_notes: { id: string; title: string; snippet: string }[];
  workspace: { panel: "notes" };
  exam?: string | null;
  subject?: string | null;
  sources_used: string[];
};

export type BuildAINoteContextInput = {
  user_id: string;
  reader?: ReaderContext | null;
  active_note_id?: string;
  selection?: string;
  query?: string;
  correlation_id?: string;
  exam?: string | null;
  subject?: string | null;
};

function genId(p: string): string {
  return `${p}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function buildAINoteContext(
  input: BuildAINoteContextInput,
): Promise<AINoteContext> {
  const correlation_id = input.correlation_id ?? genId("ain-ctx");
  const memory = readAINoteMemory(input.user_id);
  const notes = getNotesStore(input.user_id);
  const active = input.active_note_id ? notes.get(input.active_note_id) : null;
  const recent = notes.list().slice(0, 5).map((n: Note) => ({
    id: n.id, title: n.title,
    snippet: n.body.slice(0, 200),
  }));

  let grounding: GroundingPackage | null = null;
  if (input.reader && input.query) {
    try {
      grounding = await buildGroundingPackage({ context: input.reader, query: input.query });
    } catch { grounding = null; }
  }

  const sources_used: string[] = ["ai-notes.memory", "smart-notes.recent"];
  if (input.reader) sources_used.push("reader-ai.context");
  if (grounding) sources_used.push("reader-grounding.package");
  if (active) sources_used.push("smart-notes.active");

  return {
    correlation_id,
    user_id: input.user_id,
    language: memory.language,
    memory,
    reader: input.reader ?? null,
    grounding,
    active_note: active ? {
      id: active.id, title: active.title, body: active.body,
      tags: active.tags, sources: active.sources,
    } : null,
    selection: input.selection,
    recent_notes: recent,
    workspace: { panel: "notes" },
    exam: input.exam ?? input.reader?.student.exam ?? null,
    subject: input.subject ?? input.reader?.student.subject ?? null,
    sources_used,
  };
}
