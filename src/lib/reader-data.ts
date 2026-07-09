// Reader Workspace data layer — Slice 2.
//
// Highlights / bookmarks / annotations / events. All queries use the browser
// Supabase client and rely on RLS ("own row only") — no server functions.
//
// Events are append-only observability rows in `reader_events`; Knowledge
// Graph / workflow consumers can subscribe to them later without a schema
// change.

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import {
  bootstrapReaderPlatform,
  publishReaderPlatformEvent,
  READER_EVENTS,
  type ReaderEventName,
} from "@/lib/reader-platform";

// Map the legacy `reader_events.event_type` strings to platform event names.
const READER_EVENT_MAP: Record<string, ReaderEventName> = {
  "highlight.created": READER_EVENTS.HighlightCreated,
  "highlight.updated": READER_EVENTS.HighlightUpdated,
  "highlight.deleted": READER_EVENTS.HighlightDeleted,
  "bookmark.created": READER_EVENTS.BookmarkCreated,
  "bookmark.deleted": READER_EVENTS.BookmarkDeleted,
  "annotation.created": READER_EVENTS.AnnotationCreated,
  "annotation.updated": READER_EVENTS.AnnotationUpdated,
  "annotation.deleted": READER_EVENTS.AnnotationDeleted,
  "note.created": READER_EVENTS.NoteCreated,
  "note.updated": READER_EVENTS.NoteUpdated,
  "ai.explanation.generated": READER_EVENTS.AiActionCompleted,
  "concept.tagged": READER_EVENTS.HighlightUpdated,
};

export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";

export const HIGHLIGHT_COLORS: {
  key: HighlightColor;
  label: string;
  swatch: string; // tailwind background
  mark: string;   // <mark> class
}[] = [
  { key: "yellow", label: "Yellow", swatch: "bg-yellow-300", mark: "reader-hl reader-hl-yellow" },
  { key: "green",  label: "Green",  swatch: "bg-emerald-300", mark: "reader-hl reader-hl-green" },
  { key: "blue",   label: "Blue",   swatch: "bg-sky-300",     mark: "reader-hl reader-hl-blue" },
  { key: "pink",   label: "Pink",   swatch: "bg-pink-300",    mark: "reader-hl reader-hl-pink" },
  { key: "purple", label: "Purple", swatch: "bg-violet-300",  mark: "reader-hl reader-hl-purple" },
];

export type Highlight = {
  id: string;
  user_id: string;
  note_id: string;
  color: HighlightColor;
  quote: string;
  prefix: string | null;
  suffix: string | null;
  paragraph_index: number | null;
  label: string | null;
  concept: string | null;
  tags: string[];
  created_at: string;
  updated_at: string;
};

export type Bookmark = {
  id: string;
  user_id: string;
  note_id: string;
  kind: "page" | "paragraph" | "chapter";
  anchor: string | null;
  paragraph_index: number | null;
  name: string | null;
  pinned: boolean;
  created_at: string;
};

export type Annotation = {
  id: string;
  user_id: string;
  note_id: string;
  highlight_id: string | null;
  paragraph_index: number | null;
  body: string;
  tags: string[];
  pinned: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
};

/* -------------- event bus (observability + KG hook) -------------- */

export type ReaderEventType =
  | "highlight.created" | "highlight.updated" | "highlight.deleted"
  | "bookmark.created" | "bookmark.deleted"
  | "annotation.created" | "annotation.updated" | "annotation.deleted"
  | "note.created" | "note.updated"
  | "ai.explanation.generated" | "concept.tagged";

export async function publishReaderEvent(
  userId: string,
  noteId: string | null,
  event_type: ReaderEventType,
  payload: Record<string, unknown> = {},
): Promise<void> {
  // Mirror onto the platform event bus (Slice 2.5). Fire-and-forget so the
  // Reader is never blocked by downstream consumers.
  bootstrapReaderPlatform();
  const platformName = READER_EVENT_MAP[event_type];
  if (platformName) {
    void publishReaderPlatformEvent({
      user_id: userId,
      name: platformName,
      payload: { note_id: noteId, ...payload },
    });
  }
  // Fire-and-forget — never block the UI on telemetry.
  try {
    await supabase.from("reader_events").insert({
      user_id: userId, note_id: noteId, event_type,
      payload: payload as never,
    });
  } catch {
    /* swallow — offline queue lands in a later slice */
  }
}

/* -------------- highlights -------------- */

export function useHighlights(userId: string, noteId: string) {
  return useQuery({
    queryKey: ["reader-highlights", userId, noteId],
    enabled: !!userId && !!noteId,
    queryFn: async (): Promise<Highlight[]> => {
      const { data, error } = await supabase
        .from("reader_highlights")
        .select("*")
        .eq("note_id", noteId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as Highlight[];
    },
  });
}

export function useCreateHighlight(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      color: HighlightColor;
      quote: string;
      prefix?: string | null;
      suffix?: string | null;
      paragraph_index?: number | null;
      label?: string | null;
      concept?: string | null;
      tags?: string[];
    }): Promise<Highlight> => {
      const row = {
        user_id: userId,
        note_id: noteId,
        color: input.color,
        quote: input.quote,
        prefix: input.prefix ?? null,
        suffix: input.suffix ?? null,
        paragraph_index: input.paragraph_index ?? null,
        label: input.label ?? null,
        concept: input.concept ?? null,
        tags: input.tags ?? [],
      };
      const { data, error } = await supabase
        .from("reader_highlights").insert(row).select("*").single();
      if (error) throw error;
      const h = data as Highlight;
      void publishReaderEvent(userId, noteId, "highlight.created",
        { highlight_id: h.id, color: h.color, quote_len: h.quote.length });
      return h;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-highlights", userId, noteId] }),
  });
}

export function useUpdateHighlight(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; patch: Partial<Highlight> }) => {
      const { error } = await supabase
        .from("reader_highlights").update(input.patch).eq("id", input.id);
      if (error) throw error;
      void publishReaderEvent(userId, noteId, "highlight.updated",
        { highlight_id: input.id, fields: Object.keys(input.patch) });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-highlights", userId, noteId] }),
  });
}

export function useDeleteHighlight(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("reader_highlights").delete().eq("id", id);
      if (error) throw error;
      void publishReaderEvent(userId, noteId, "highlight.deleted", { highlight_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-highlights", userId, noteId] }),
  });
}

/* -------------- bookmarks -------------- */

export function useBookmarks(userId: string, noteId: string) {
  return useQuery({
    queryKey: ["reader-bookmarks", userId, noteId],
    enabled: !!userId && !!noteId,
    queryFn: async (): Promise<Bookmark[]> => {
      const { data, error } = await supabase
        .from("reader_bookmarks")
        .select("*")
        .eq("note_id", noteId)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Bookmark[];
    },
  });
}

export function useCreateBookmark(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      kind?: Bookmark["kind"];
      anchor?: string | null;
      paragraph_index?: number | null;
      name?: string | null;
    }): Promise<Bookmark> => {
      const row = {
        user_id: userId,
        note_id: noteId,
        kind: input.kind ?? "paragraph",
        anchor: input.anchor ?? null,
        paragraph_index: input.paragraph_index ?? null,
        name: input.name ?? null,
        pinned: false,
      };
      const { data, error } = await supabase
        .from("reader_bookmarks").insert(row).select("*").single();
      if (error) throw error;
      const b = data as Bookmark;
      void publishReaderEvent(userId, noteId, "bookmark.created",
        { bookmark_id: b.id, kind: b.kind });
      return b;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-bookmarks", userId, noteId] }),
  });
}

export function useToggleBookmarkPin(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; pinned: boolean }) => {
      const { error } = await supabase
        .from("reader_bookmarks").update({ pinned: input.pinned }).eq("id", input.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-bookmarks", userId, noteId] }),
  });
}

export function useDeleteBookmark(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("reader_bookmarks").delete().eq("id", id);
      if (error) throw error;
      void publishReaderEvent(userId, noteId, "bookmark.deleted", { bookmark_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-bookmarks", userId, noteId] }),
  });
}

/* -------------- annotations -------------- */

export function useAnnotations(userId: string, noteId: string) {
  return useQuery({
    queryKey: ["reader-annotations", userId, noteId],
    enabled: !!userId && !!noteId,
    queryFn: async (): Promise<Annotation[]> => {
      const { data, error } = await supabase
        .from("reader_annotations")
        .select("*")
        .eq("note_id", noteId)
        .eq("archived", false)
        .order("pinned", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Annotation[];
    },
  });
}

export function useUpsertAnnotation(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      id?: string;
      highlight_id?: string | null;
      paragraph_index?: number | null;
      body: string;
      tags?: string[];
      pinned?: boolean;
    }): Promise<Annotation> => {
      if (input.id) {
        const patch = {
          body: input.body,
          tags: input.tags ?? [],
          pinned: input.pinned ?? false,
        };
        const { data, error } = await supabase
          .from("reader_annotations").update(patch).eq("id", input.id).select("*").single();
        if (error) throw error;
        void publishReaderEvent(userId, noteId, "annotation.updated", { annotation_id: input.id });
        return data as Annotation;
      }
      const row = {
        user_id: userId,
        note_id: noteId,
        highlight_id: input.highlight_id ?? null,
        paragraph_index: input.paragraph_index ?? null,
        body: input.body,
        tags: input.tags ?? [],
        pinned: input.pinned ?? false,
        archived: false,
      };
      const { data, error } = await supabase
        .from("reader_annotations").insert(row).select("*").single();
      if (error) throw error;
      const a = data as Annotation;
      void publishReaderEvent(userId, noteId, "annotation.created",
        { annotation_id: a.id, has_highlight: !!a.highlight_id });
      return a;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-annotations", userId, noteId] }),
  });
}

export function useDeleteAnnotation(userId: string, noteId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("reader_annotations").delete().eq("id", id);
      if (error) throw error;
      void publishReaderEvent(userId, noteId, "annotation.deleted", { annotation_id: id });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["reader-annotations", userId, noteId] }),
  });
}
