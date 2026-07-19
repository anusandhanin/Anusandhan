import type { UnifiedAsset } from "@/lib/learning-assets.functions";

export type SearchFilter =
  | "all"
  | "note"
  | "flashcards"
  | "quiz"
  | "mindmap"
  | "infographic"
  | "mock"
  | "pyq"
  | "bookmark"
  | "upload"
  | "raman_session"
  | "concept"
  | "recent"
  | "favorite";

export const FILTER_CHIPS: { id: SearchFilter; label: string }[] = [
  { id: "all", label: "Everything" },
  { id: "note", label: "Notes" },
  { id: "flashcards", label: "Flashcards" },
  { id: "quiz", label: "Quizzes" },
  { id: "mindmap", label: "Mind Maps" },
  { id: "infographic", label: "Infographics" },
  { id: "mock", label: "Mocks" },
  { id: "bookmark", label: "Bookmarks" },
  { id: "upload", label: "Uploads" },
  { id: "raman_session", label: "Chats" },
  { id: "concept", label: "Concepts" },
  { id: "recent", label: "Recent" },
  { id: "favorite", label: "Favorites" },
];

export type SearchResult = UnifiedAsset & {
  matched?: "title" | "subject" | "topic" | "content";
};

export type GroupedResults = {
  subject: string;
  items: SearchResult[];
}[];
