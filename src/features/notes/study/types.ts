/**
 * Study Workspace types — thin surface over `ai_notes` so the workspace
 * never needs to reach into Supabase-generated types directly.
 */
export type StudyNoteRow = {
  id: string;
  title: string;
  content: string;
  subject: string | null;
  topic: string | null;
  format: string | null;
  tags: string[] | null;
  pinned: boolean;
  favorited: boolean;
  reading_time_minutes: number | null;
  created_at: string;
  updated_at: string;
  last_opened_at: string | null;
};

export type Heading = {
  id: string;
  depth: number;
  text: string;
};

export type StudyTabId =
  | "overview"
  | "reading"
  | "revision"
  | "flashcards"
  | "quiz"
  | "mindmap"
  | "infographic"
  | "practice"
  | "raman"
  | "history";
