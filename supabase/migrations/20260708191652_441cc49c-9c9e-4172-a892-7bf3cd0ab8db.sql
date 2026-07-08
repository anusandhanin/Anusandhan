
ALTER TABLE public.document_knowledge
  ADD COLUMN IF NOT EXISTS processing_stage TEXT,
  ADD COLUMN IF NOT EXISTS stage_progress NUMERIC(4,3),
  ADD COLUMN IF NOT EXISTS stage_message TEXT;

ALTER TABLE public.document_knowledge REPLICA IDENTITY FULL;
ALTER TABLE public.pdf_documents REPLICA IDENTITY FULL;

DO $$
BEGIN
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.document_knowledge;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.pdf_documents;
  EXCEPTION WHEN duplicate_object THEN NULL;
  END;
END $$;
