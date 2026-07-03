
CREATE TABLE public.pdf_selection_marks (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('highlight','bookmark')),
  color TEXT,
  page INT NOT NULL,
  selected_text TEXT NOT NULL,
  chapter_title TEXT,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX pdf_selection_marks_user_doc_idx ON public.pdf_selection_marks (user_id, document_id, page);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_selection_marks TO authenticated;
GRANT ALL ON public.pdf_selection_marks TO service_role;
ALTER TABLE public.pdf_selection_marks ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users manage their own selection marks"
  ON public.pdf_selection_marks FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
