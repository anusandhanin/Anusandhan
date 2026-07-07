
-- === pyq_embeddings ===============================================
CREATE TABLE IF NOT EXISTS public.pyq_embeddings (
  question_id UUID PRIMARY KEY REFERENCES public.pyq_questions(id) ON DELETE CASCADE,
  embedding vector(1536) NOT NULL,
  model_version TEXT NOT NULL DEFAULT 'openai/text-embedding-3-small',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT ALL ON public.pyq_embeddings TO service_role;
ALTER TABLE public.pyq_embeddings ENABLE ROW LEVEL SECURITY;
-- No policies: authenticated cannot read raw vectors; service_role bypasses RLS.
CREATE INDEX IF NOT EXISTS idx_pyq_embeddings_hnsw
  ON public.pyq_embeddings USING hnsw (embedding vector_cosine_ops);

-- === pyq_clusters =================================================
CREATE TABLE IF NOT EXISTS public.pyq_clusters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.exam_chapters(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.exam_topics(id) ON DELETE SET NULL,
  concept_id UUID REFERENCES public.concepts(id) ON DELETE SET NULL,
  centroid vector(1536),
  size INTEGER NOT NULL DEFAULT 0,
  canonical_question_id UUID REFERENCES public.pyq_questions(id) ON DELETE SET NULL,
  label TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.pyq_clusters TO authenticated;
GRANT ALL ON public.pyq_clusters TO service_role;
ALTER TABLE public.pyq_clusters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pyq_clusters read all" ON public.pyq_clusters FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_pyq_clusters_exam ON public.pyq_clusters(exam_id);
CREATE INDEX IF NOT EXISTS idx_pyq_clusters_concept ON public.pyq_clusters(concept_id);

-- === pyq_question_clusters ========================================
CREATE TABLE IF NOT EXISTS public.pyq_question_clusters (
  question_id UUID NOT NULL REFERENCES public.pyq_questions(id) ON DELETE CASCADE,
  cluster_id UUID NOT NULL REFERENCES public.pyq_clusters(id) ON DELETE CASCADE,
  similarity NUMERIC NOT NULL DEFAULT 0,
  PRIMARY KEY (question_id, cluster_id)
);
GRANT SELECT ON public.pyq_question_clusters TO authenticated;
GRANT ALL ON public.pyq_question_clusters TO service_role;
ALTER TABLE public.pyq_question_clusters ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pyq_question_clusters read all" ON public.pyq_question_clusters FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_pyq_qc_cluster ON public.pyq_question_clusters(cluster_id);

-- === pyq_concept_weights ==========================================
CREATE TABLE IF NOT EXISTS public.pyq_concept_weights (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  concept_id UUID REFERENCES public.concepts(id) ON DELETE CASCADE,
  subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.exam_chapters(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.exam_topics(id) ON DELETE SET NULL,
  frequency INTEGER NOT NULL DEFAULT 0,
  weighted_frequency NUMERIC NOT NULL DEFAULT 0,
  trend_slope NUMERIC NOT NULL DEFAULT 0,
  last_seen_year INTEGER,
  difficulty_mean NUMERIC,
  predicted_importance NUMERIC NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pyq_cw_exam_concept
  ON public.pyq_concept_weights(exam_id, COALESCE(concept_id, '00000000-0000-0000-0000-000000000000'::uuid),
                                COALESCE(topic_id, '00000000-0000-0000-0000-000000000000'::uuid),
                                COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid));
GRANT SELECT ON public.pyq_concept_weights TO authenticated;
GRANT ALL ON public.pyq_concept_weights TO service_role;
ALTER TABLE public.pyq_concept_weights ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pyq_concept_weights read all" ON public.pyq_concept_weights FOR SELECT TO authenticated USING (true);
CREATE INDEX IF NOT EXISTS idx_pyq_cw_exam_importance
  ON public.pyq_concept_weights(exam_id, predicted_importance DESC);

-- === pyq_yearly_stats =============================================
CREATE TABLE IF NOT EXISTS public.pyq_yearly_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  subject_id UUID REFERENCES public.exam_subjects(id) ON DELETE SET NULL,
  chapter_id UUID REFERENCES public.exam_chapters(id) ON DELETE SET NULL,
  topic_id UUID REFERENCES public.exam_topics(id) ON DELETE SET NULL,
  count INTEGER NOT NULL DEFAULT 0,
  avg_difficulty NUMERIC,
  avg_marks NUMERIC,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_pyq_ys_exam_year_topic
  ON public.pyq_yearly_stats(exam_id, year,
    COALESCE(subject_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid),
    COALESCE(topic_id,   '00000000-0000-0000-0000-000000000000'::uuid));
GRANT SELECT ON public.pyq_yearly_stats TO authenticated;
GRANT ALL ON public.pyq_yearly_stats TO service_role;
ALTER TABLE public.pyq_yearly_stats ENABLE ROW LEVEL SECURITY;
CREATE POLICY "pyq_yearly_stats read all" ON public.pyq_yearly_stats FOR SELECT TO authenticated USING (true);

-- === touch triggers ===============================================
DROP TRIGGER IF EXISTS trg_pyq_embeddings_updated ON public.pyq_embeddings;
CREATE TRIGGER trg_pyq_embeddings_updated BEFORE UPDATE ON public.pyq_embeddings
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_pyq_clusters_updated ON public.pyq_clusters;
CREATE TRIGGER trg_pyq_clusters_updated BEFORE UPDATE ON public.pyq_clusters
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_pyq_cw_updated ON public.pyq_concept_weights;
CREATE TRIGGER trg_pyq_cw_updated BEFORE UPDATE ON public.pyq_concept_weights
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_pyq_ys_updated ON public.pyq_yearly_stats;
CREATE TRIGGER trg_pyq_ys_updated BEFORE UPDATE ON public.pyq_yearly_stats
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- === promote_extracted_pyq ========================================
CREATE OR REPLACE FUNCTION public.promote_extracted_pyq(_item_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _item RECORD;
  _doc RECORD;
  _payload jsonb;
  _exam_id uuid;
  _paper_id uuid;
  _qid uuid;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO _item FROM public.content_extracted_items WHERE id = _item_id;
  IF NOT FOUND OR _item.kind <> 'pyq' THEN
    RAISE EXCEPTION 'Not a pyq extracted item';
  END IF;

  SELECT * INTO _doc FROM public.content_documents WHERE id = _item.document_id;
  _payload := COALESCE(_item.payload, '{}'::jsonb);
  _exam_id := NULLIF(_payload->>'exam_id','')::uuid;
  IF _exam_id IS NULL THEN
    _exam_id := NULLIF(_doc.metadata->>'exam_id','')::uuid;
  END IF;
  IF _exam_id IS NULL THEN
    RAISE EXCEPTION 'exam_id required to promote pyq';
  END IF;

  _paper_id := NULLIF(_payload->>'paper_id','')::uuid;

  INSERT INTO public.pyq_questions (
    paper_id, exam_id, subject, chapter, topic,
    question_type, stem, options, correct_answer, explanation,
    difficulty, year, marks, tags, source, is_ai_generated, metadata, created_by
  ) VALUES (
    _paper_id, _exam_id,
    _payload->>'subject', _payload->>'chapter', _payload->>'topic',
    COALESCE((_payload->>'question_type')::pyq_question_type, 'mcq_single'),
    _payload->>'stem',
    COALESCE(_payload->'options','[]'::jsonb),
    COALESCE(_payload->'correct_answer','[]'::jsonb),
    _payload->>'explanation',
    COALESCE((_payload->>'difficulty')::pyq_difficulty, 'medium'),
    NULLIF(_payload->>'year','')::int,
    COALESCE(NULLIF(_payload->>'marks','')::numeric, 1),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(_payload->'tags')), '{}'::text[]),
    _payload->>'source',
    false,
    _payload,
    auth.uid()
  ) RETURNING id INTO _qid;

  UPDATE public.content_extracted_items
    SET status = 'promoted', updated_at = now()
    WHERE id = _item_id;

  RETURN _qid;
END;
$$;
GRANT EXECUTE ON FUNCTION public.promote_extracted_pyq(uuid) TO authenticated;
