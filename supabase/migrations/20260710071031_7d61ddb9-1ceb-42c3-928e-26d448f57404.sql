-- 1) learning_objects
CREATE TABLE public.learning_objects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN (
    'note','flashcard','flashcard_deck','quiz','quiz_question','quiz_attempt',
    'mindmap','mindmap_node','pdf','pdf_section','pdf_highlight',
    'formula','definition','example','pyq','raman_conversation',
    'weak_topic','concept','chapter'
  )),
  external_id text,
  title text NOT NULL,
  subject text,
  chapter text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_objects TO authenticated;
GRANT ALL ON public.learning_objects TO service_role;

ALTER TABLE public.learning_objects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own learning_objects — select"
  ON public.learning_objects FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own learning_objects — insert"
  ON public.learning_objects FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning_objects — update"
  ON public.learning_objects FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning_objects — delete"
  ON public.learning_objects FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE UNIQUE INDEX learning_objects_user_kind_external_key
  ON public.learning_objects (user_id, kind, external_id)
  WHERE external_id IS NOT NULL;
CREATE INDEX learning_objects_user_kind_idx
  ON public.learning_objects (user_id, kind);
CREATE INDEX learning_objects_user_chapter_idx
  ON public.learning_objects (user_id, chapter);
CREATE INDEX learning_objects_user_subject_idx
  ON public.learning_objects (user_id, subject);

-- 2) learning_edges
CREATE TABLE public.learning_edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_id uuid NOT NULL REFERENCES public.learning_objects(id) ON DELETE CASCADE,
  target_id uuid NOT NULL REFERENCES public.learning_objects(id) ON DELETE CASCADE,
  relation_type text NOT NULL CHECK (relation_type IN (
    'generated_from','references','tests','explains','summarizes',
    'derived_from','related_to','appears_in'
  )),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT learning_edges_no_self CHECK (source_id <> target_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.learning_edges TO authenticated;
GRANT ALL ON public.learning_edges TO service_role;

ALTER TABLE public.learning_edges ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own learning_edges — select"
  ON public.learning_edges FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own learning_edges — insert"
  ON public.learning_edges FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning_edges — update"
  ON public.learning_edges FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own learning_edges — delete"
  ON public.learning_edges FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE UNIQUE INDEX learning_edges_unique_triple
  ON public.learning_edges (user_id, source_id, target_id, relation_type);
CREATE INDEX learning_edges_source_idx
  ON public.learning_edges (user_id, source_id, relation_type);
CREATE INDEX learning_edges_target_idx
  ON public.learning_edges (user_id, target_id, relation_type);

-- 3) concept_memory
CREATE TABLE public.concept_memory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_id uuid NOT NULL REFERENCES public.learning_objects(id) ON DELETE CASCADE,
  last_studied_at timestamptz,
  revision_count integer NOT NULL DEFAULT 0,
  quiz_accuracy numeric(5,4),
  flashcard_confidence numeric(5,4),
  raman_interactions integer NOT NULL DEFAULT 0,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  mastery_score numeric(5,4),
  next_review_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.concept_memory TO authenticated;
GRANT ALL ON public.concept_memory TO service_role;

ALTER TABLE public.concept_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "own concept_memory — select"
  ON public.concept_memory FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "own concept_memory — insert"
  ON public.concept_memory FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own concept_memory — update"
  ON public.concept_memory FOR UPDATE
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own concept_memory — delete"
  ON public.concept_memory FOR DELETE
  TO authenticated
  USING (auth.uid() = user_id);

CREATE UNIQUE INDEX concept_memory_unique_concept
  ON public.concept_memory (user_id, concept_id);
CREATE INDEX concept_memory_next_review_idx
  ON public.concept_memory (user_id, next_review_at);

-- 4) updated_at trigger (reuse if exists)
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER learning_objects_set_updated_at
  BEFORE UPDATE ON public.learning_objects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER concept_memory_set_updated_at
  BEFORE UPDATE ON public.concept_memory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();