
-- ============================================================================
-- Exam Architect v1.1 — Versioned Intelligence Engine
-- ============================================================================

-- 1. exam_intelligence: immutable versioned canonical intelligence
CREATE TABLE public.exam_intelligence (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  syllabus_version TEXT,
  pattern_version TEXT,
  prompt_version TEXT NOT NULL DEFAULT 'architect/v1',
  source_model TEXT,
  status TEXT NOT NULL DEFAULT 'draft', -- draft | published | superseded | failed | rolled_back
  is_latest BOOLEAN NOT NULL DEFAULT false,
  confidence_score NUMERIC(4,3),
  basic_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  eligibility JSONB NOT NULL DEFAULT '{}'::jsonb,
  selection_process JSONB NOT NULL DEFAULT '{}'::jsonb,
  exam_pattern JSONB NOT NULL DEFAULT '{}'::jsonb,
  syllabus_graph JSONB NOT NULL DEFAULT '{}'::jsonb,
  topic_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  pyq_intelligence JSONB NOT NULL DEFAULT '{}'::jsonb,
  knowledge_graph JSONB NOT NULL DEFAULT '{}'::jsonb,
  roadmaps JSONB NOT NULL DEFAULT '{}'::jsonb,
  analytics JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_recommendations JSONB NOT NULL DEFAULT '{}'::jsonb,
  books JSONB NOT NULL DEFAULT '{}'::jsonb,
  resources JSONB NOT NULL DEFAULT '{}'::jsonb,
  current_affairs JSONB NOT NULL DEFAULT '{}'::jsonb,
  validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  published_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (exam_id, version)
);

CREATE INDEX exam_intelligence_exam_idx ON public.exam_intelligence(exam_id);
CREATE INDEX exam_intelligence_latest_idx ON public.exam_intelligence(exam_id) WHERE is_latest = true;
CREATE INDEX exam_intelligence_status_idx ON public.exam_intelligence(status);

GRANT SELECT ON public.exam_intelligence TO anon, authenticated;
GRANT ALL ON public.exam_intelligence TO service_role;

ALTER TABLE public.exam_intelligence ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Published exam intelligence is public"
  ON public.exam_intelligence FOR SELECT
  USING (status = 'published' OR status = 'superseded' OR status = 'rolled_back');

CREATE POLICY "Admins manage exam intelligence"
  ON public.exam_intelligence FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER exam_intelligence_touch BEFORE UPDATE ON public.exam_intelligence
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 2. exam_knowledge_graph: normalized relation edges
CREATE TABLE public.exam_knowledge_graph (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  intelligence_id UUID NOT NULL REFERENCES public.exam_intelligence(id) ON DELETE CASCADE,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  from_node_key TEXT NOT NULL,
  to_node_key TEXT NOT NULL,
  from_node_type TEXT NOT NULL, -- topic | chapter | subject | book | resource | pyq_pattern
  to_node_type TEXT NOT NULL,
  relation_type TEXT NOT NULL,  -- PREREQUISITE | DEPENDS_ON | RELATED | BUILDS_ON | NEXT_TOPIC | PREVIOUS_TOPIC | COMMON_CONFUSION | REVISION_OF | FREQUENT_WITH | CURRENT_AFFAIRS | BOOK_REFERENCE | QUESTION_PATTERN | SAME_CONCEPT | EXAMPLE_OF | APPLICATION_OF
  weight NUMERIC(4,3) DEFAULT 0.5,
  confidence NUMERIC(4,3) DEFAULT 0.5,
  source TEXT DEFAULT 'ai-derived',
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX ekg_intel_idx ON public.exam_knowledge_graph(intelligence_id);
CREATE INDEX ekg_exam_idx ON public.exam_knowledge_graph(exam_id);
CREATE INDEX ekg_from_idx ON public.exam_knowledge_graph(from_node_key);
CREATE INDEX ekg_to_idx ON public.exam_knowledge_graph(to_node_key);
CREATE INDEX ekg_relation_idx ON public.exam_knowledge_graph(relation_type);

GRANT SELECT ON public.exam_knowledge_graph TO anon, authenticated;
GRANT ALL ON public.exam_knowledge_graph TO service_role;

ALTER TABLE public.exam_knowledge_graph ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Exam knowledge graph is public"
  ON public.exam_knowledge_graph FOR SELECT USING (true);

CREATE POLICY "Admins manage exam knowledge graph"
  ON public.exam_knowledge_graph FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 3. exam_embeddings: semantic embeddings for retrieval
CREATE TABLE public.exam_embeddings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  intelligence_id UUID REFERENCES public.exam_intelligence(id) ON DELETE CASCADE,
  node_type TEXT NOT NULL, -- exam | subject | chapter | topic | recommendation | roadmap | book | resource | graph_node | analytics
  node_key TEXT NOT NULL,
  node_label TEXT,
  content TEXT NOT NULL,
  embedding vector(768),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX exam_embeddings_exam_idx ON public.exam_embeddings(exam_id);
CREATE INDEX exam_embeddings_intel_idx ON public.exam_embeddings(intelligence_id);
CREATE INDEX exam_embeddings_type_idx ON public.exam_embeddings(node_type);

GRANT SELECT ON public.exam_embeddings TO authenticated;
GRANT ALL ON public.exam_embeddings TO service_role;

ALTER TABLE public.exam_embeddings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Exam embeddings readable by authenticated"
  ON public.exam_embeddings FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage exam embeddings"
  ON public.exam_embeddings FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 4. exam_architect_runs: full audit log
CREATE TABLE public.exam_architect_runs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  exam_id UUID NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  intelligence_id UUID REFERENCES public.exam_intelligence(id) ON DELETE SET NULL,
  triggered_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  trigger_reason TEXT, -- full | pyq_refresh | books_refresh | notification_change | rollback | scheduled
  status TEXT NOT NULL DEFAULT 'pending', -- pending | running | succeeded | failed | partial
  model TEXT,
  prompt_version TEXT,
  stages JSONB NOT NULL DEFAULT '[]'::jsonb, -- [{stage, status, ms, cached, tokens, error}]
  cache_hits INTEGER NOT NULL DEFAULT 0,
  cache_misses INTEGER NOT NULL DEFAULT 0,
  validation_errors JSONB NOT NULL DEFAULT '[]'::jsonb,
  retry_count INTEGER NOT NULL DEFAULT 0,
  total_tokens INTEGER,
  estimated_cost_usd NUMERIC(10,6),
  total_runtime_ms INTEGER,
  generated_version INTEGER,
  rollback_target_version INTEGER,
  output_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  error TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX architect_runs_exam_idx ON public.exam_architect_runs(exam_id);
CREATE INDEX architect_runs_status_idx ON public.exam_architect_runs(status);
CREATE INDEX architect_runs_started_idx ON public.exam_architect_runs(started_at DESC);

GRANT SELECT, INSERT, UPDATE ON public.exam_architect_runs TO authenticated;
GRANT ALL ON public.exam_architect_runs TO service_role;

ALTER TABLE public.exam_architect_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins view architect runs"
  ON public.exam_architect_runs FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Admins manage architect runs"
  ON public.exam_architect_runs FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER architect_runs_touch BEFORE UPDATE ON public.exam_architect_runs
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- 5. Helper: promote a version to latest (atomically demotes previous latest → superseded)
CREATE OR REPLACE FUNCTION public.promote_exam_intelligence(_intelligence_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _exam_id UUID;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT exam_id INTO _exam_id FROM public.exam_intelligence WHERE id = _intelligence_id;
  IF _exam_id IS NULL THEN RAISE EXCEPTION 'Intelligence version not found'; END IF;

  UPDATE public.exam_intelligence
     SET is_latest = false,
         status = CASE WHEN status = 'published' THEN 'superseded' ELSE status END
   WHERE exam_id = _exam_id AND id <> _intelligence_id AND is_latest = true;

  UPDATE public.exam_intelligence
     SET is_latest = true,
         status = 'published',
         published_at = COALESCE(published_at, now())
   WHERE id = _intelligence_id;

  RETURN _intelligence_id;
END;
$$;

-- 6. Helper: rollback to a previous version (marks current as rolled_back, promotes target)
CREATE OR REPLACE FUNCTION public.rollback_exam_intelligence(_exam_id UUID, _target_version INTEGER)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _target_id UUID;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT id INTO _target_id
    FROM public.exam_intelligence
   WHERE exam_id = _exam_id AND version = _target_version;

  IF _target_id IS NULL THEN
    RAISE EXCEPTION 'Target version % not found for exam', _target_version;
  END IF;

  UPDATE public.exam_intelligence
     SET is_latest = false,
         status = 'rolled_back'
   WHERE exam_id = _exam_id AND is_latest = true;

  UPDATE public.exam_intelligence
     SET is_latest = true,
         status = 'published',
         published_at = now()
   WHERE id = _target_id;

  RETURN _target_id;
END;
$$;
