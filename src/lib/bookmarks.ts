// Client-side bookmarks store (localStorage + Cloud KV mirror).
// Overlays existing DB bookmarks without altering the backend schema.
import { kvSetAuto } from "@/lib/persistence/cloud-kv";

export type BookmarkKind =
  | "chat" | "note" | "flashcard" | "quiz" | "mindmap"
  | "infographic" | "pdf" | "image" | "study_plan";

export type Bookmark = {
  id: string;
  kind: BookmarkKind;
  title: string;
  url?: string;
  preview?: string;
  tags: string[];
  folderId: string | null;
  pinned?: boolean;
  createdAt: number;
};

export type BookmarkFolder = {
  id: string;
  name: string;
  pinned?: boolean;
  favorite?: boolean;
  createdAt: number;
};

const LS_BM = "anusandhan.bookmarks.v1";
const LS_FOL = "anusandhan.bookmark_folders.v1";

export const KIND_META: Record<BookmarkKind, { label: string; icon: string; color: string }> = {
  chat:        { label: "Raman Chat",     icon: "💬", color: "bg-violet-100 text-violet-700" },
  note:        { label: "Note",        icon: "📝", color: "bg-amber-100 text-amber-700" },
  flashcard:   { label: "Flashcard",   icon: "🃏", color: "bg-pink-100 text-pink-700" },
  quiz:        { label: "Quiz",        icon: "🎯", color: "bg-blue-100 text-blue-700" },
  mindmap:     { label: "Mind Map",    icon: "🧠", color: "bg-emerald-100 text-emerald-700" },
  infographic: { label: "Infographic", icon: "📊", color: "bg-fuchsia-100 text-fuchsia-700" },
  pdf:         { label: "PDF",         icon: "📄", color: "bg-red-100 text-red-700" },
  image:       { label: "Image",       icon: "🖼", color: "bg-cyan-100 text-cyan-700" },
  study_plan:  { label: "Study Plan",  icon: "📅", color: "bg-indigo-100 text-indigo-700" },
};

export function loadBookmarks(): Bookmark[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS_BM) || "[]"); } catch { return []; }
}
export function saveBookmarks(b: Bookmark[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_BM, JSON.stringify(b));
  kvSetAuto("bookmarks", "items", b);
}
export function loadFolders(): BookmarkFolder[] {
  if (typeof window === "undefined") return [];
  try { return JSON.parse(localStorage.getItem(LS_FOL) || "[]"); } catch { return []; }
}
export function saveFolders(f: BookmarkFolder[]) {
  if (typeof window === "undefined") return;
  localStorage.setItem(LS_FOL, JSON.stringify(f));
  kvSetAuto("bookmarks", "folders", f);
}

export function addBookmark(b: Omit<Bookmark, "id" | "createdAt" | "tags" | "folderId"> & Partial<Bookmark>): Bookmark {
  const list = loadBookmarks();
  const item: Bookmark = {
    id: crypto.randomUUID(), createdAt: Date.now(),
    tags: [], folderId: null, ...b,
  } as Bookmark;
  saveBookmarks([item, ...list]);
  // Learning Engine: fire-and-forget event so bookmarking flows through the
  // same personalization pipeline as everything else.
  void (async () => {
    try {
      const { recordLearningEvent } = await import("@/lib/learning-engine");
      await recordLearningEvent({
        event_type: "bookmark_added",
        source: "bookmarks",
        metadata: { kind: item.kind, title: item.title },
      });
    } catch { /* ignore */ }
  })();
  return item;
}

