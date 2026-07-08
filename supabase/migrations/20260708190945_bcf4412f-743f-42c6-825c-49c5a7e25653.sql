
-- ============================================================
-- Raman Document Reader Agent — canonical knowledge tables
-- ============================================================

-- 1) document_knowledge: single source of truth per document
CREATE TABLE public.document_knowledge (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','processing','ready','low_confidence','failed')),
  agent_version TEXT NOT NULL DEFAULT 'raman-doc-reader/v2',
  model_id TEXT,
  -- Core canonical output (all 20 stages)
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  structure JSONB NOT NULL DEFAULT '{}'::jsonb,
  knowledge_graph JSONB NOT NULL DEFAULT '{}'::jsonb,
  chunk_plan JSONB NOT NULL DEFAULT '[]'::jsonb,
  search_index JSONB NOT NULL DEFAULT '{}'::jsonb,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  canonical JSONB NOT NULL DEFAULT '{}'::jsonb, -- full canonical payload
  -- Per-section confidence 0..1
  confidence JSONB NOT NULL DEFAULT '{}'::jsonb,
  quality JSONB NOT NULL DEFAULT '{}'::jsonb,
  overall_confidence NUMERIC(4,3),
  -- Diagnostics
  error TEXT,
  processing_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, agent_version)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_knowledge TO authenticated;
GRANT ALL ON public.document_knowledge TO service_role;

ALTER TABLE public.document_knowledge ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own document_knowledge - select"
  ON public.document_knowledge FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own document_knowledge - insert"
  ON public.document_knowledge FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_knowledge - update"
  ON public.document_knowledge FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_knowledge - delete"
  ON public.document_knowledge FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX idx_document_knowledge_user ON public.document_knowledge(user_id);
CREATE INDEX idx_document_knowledge_document ON public.document_knowledge(document_id);
CREATE INDEX idx_document_knowledge_status ON public.document_knowledge(status);

-- 2) document_concepts: normalized concepts for fast lookup
CREATE TABLE public.document_concepts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  knowledge_id UUID NOT NULL REFERENCES public.document_knowledge(id) ON DELETE CASCADE,
  concept_key TEXT NOT NULL,             -- stable id from the agent
  name TEXT NOT NULL,
  subject TEXT,
  chapter TEXT,
  topic TEXT,
  difficulty TEXT CHECK (difficulty IN ('beginner','intermediate','advanced','expert')),
  importance NUMERIC(4,3),
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,  -- definition/explanation/formula/etc.
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (knowledge_id, concept_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_concepts TO authenticated;
GRANT ALL ON public.document_concepts TO service_role;

ALTER TABLE public.document_concepts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own document_concepts - select"
  ON public.document_concepts FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own document_concepts - insert"
  ON public.document_concepts FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_concepts - update"
  ON public.document_concepts FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_concepts - delete"
  ON public.document_concepts FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX idx_document_concepts_user ON public.document_concepts(user_id);
CREATE INDEX idx_document_concepts_document ON public.document_concepts(document_id);
CREATE INDEX idx_document_concepts_subject ON public.document_concepts(subject);

-- 3) document_questions: normalized questions (MCQ, numerical, subjective, PYQ)
CREATE TABLE public.document_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  document_id UUID NOT NULL REFERENCES public.pdf_documents(id) ON DELETE CASCADE,
  knowledge_id UUID NOT NULL REFERENCES public.document_knowledge(id) ON DELETE CASCADE,
  question_key TEXT NOT NULL,             -- stable id from the agent
  question_type TEXT,                     -- mcq | msq | numerical | subjective | true_false | ...
  question TEXT NOT NULL,
  options JSONB,
  correct_answer JSONB,
  explanation TEXT,
  topic TEXT,
  chapter TEXT,
  exam TEXT,
  year INTEGER,
  marks NUMERIC(6,2),
  negative_marking NUMERIC(6,2),
  difficulty TEXT CHECK (difficulty IN ('beginner','intermediate','advanced','expert')),
  is_pyq BOOLEAN NOT NULL DEFAULT FALSE,
  citations JSONB NOT NULL DEFAULT '[]'::jsonb,
  confidence NUMERIC(4,3),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (knowledge_id, question_key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.document_questions TO authenticated;
GRANT ALL ON public.document_questions TO service_role;

ALTER TABLE public.document_questions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own document_questions - select"
  ON public.document_questions FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own document_questions - insert"
  ON public.document_questions FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_questions - update"
  ON public.document_questions FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own document_questions - delete"
  ON public.document_questions FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX idx_document_questions_user ON public.document_questions(user_id);
CREATE INDEX idx_document_questions_document ON public.document_questions(document_id);
CREATE INDEX idx_document_questions_exam ON public.document_questions(exam);
CREATE INDEX idx_document_questions_pyq ON public.document_questions(is_pyq);

-- updated_at trigger for document_knowledge
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER LANGUAGE plpgsql SET search_path = public AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;

CREATE TRIGGER trg_document_knowledge_updated
BEFORE UPDATE ON public.document_knowledge
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
