-- pdf_documents ---------------------------------------------------------------
CREATE TABLE public.pdf_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  storage_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint,
  title text,
  subject text,
  author text,
  page_count integer,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  extraction_status text NOT NULL DEFAULT 'pending', -- pending | indexing | ready | failed
  extraction_source text NOT NULL DEFAULT 'client',  -- client | server | hybrid
  extracted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, storage_path)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_documents TO authenticated;
GRANT ALL ON public.pdf_documents TO service_role;

ALTER TABLE public.pdf_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own pdf documents"
  ON public.pdf_documents FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX pdf_documents_user_idx ON public.pdf_documents(user_id);

CREATE TRIGGER pdf_documents_touch
  BEFORE UPDATE ON public.pdf_documents
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- pdf_sections ----------------------------------------------------------------
CREATE TABLE public.pdf_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_id uuid REFERENCES public.pdf_sections(id) ON DELETE CASCADE,
  level integer NOT NULL DEFAULT 1,     -- 1 = chapter, 2 = section, 3 = subsection, ...
  sort_order integer NOT NULL DEFAULT 0,
  title text NOT NULL,
  page_start integer,
  page_end integer,
  kind text NOT NULL DEFAULT 'heading', -- heading | chapter | section | figure | table | formula
  snippet text,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_sections TO authenticated;
GRANT ALL ON public.pdf_sections TO service_role;

ALTER TABLE public.pdf_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own pdf sections"
  ON public.pdf_sections FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX pdf_sections_doc_idx ON public.pdf_sections(document_id, sort_order);
CREATE INDEX pdf_sections_user_idx ON public.pdf_sections(user_id);

-- pdf_reading_progress --------------------------------------------------------
CREATE TABLE public.pdf_reading_progress (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id uuid NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  current_page integer NOT NULL DEFAULT 1,
  current_section_id uuid REFERENCES public.pdf_sections(id) ON DELETE SET NULL,
  recent_pages integer[] NOT NULL DEFAULT '{}',
  seconds_read integer NOT NULL DEFAULT 0,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, document_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pdf_reading_progress TO authenticated;
GRANT ALL ON public.pdf_reading_progress TO service_role;

ALTER TABLE public.pdf_reading_progress ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own pdf reading progress"
  ON public.pdf_reading_progress FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER pdf_reading_progress_touch
  BEFORE UPDATE ON public.pdf_reading_progress
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
