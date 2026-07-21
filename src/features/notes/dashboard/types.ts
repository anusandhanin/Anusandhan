export type StudyNote = {
  id: string;
  title: string;
  content: string;
  subject?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  last_opened_at?: string | null;
};
