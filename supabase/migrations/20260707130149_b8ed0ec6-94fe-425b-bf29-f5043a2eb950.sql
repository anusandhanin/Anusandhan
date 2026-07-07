
-- Slice 3: PYQ Intelligence — aggregate refresh RPCs + nightly cron

-- Refresh yearly stats (per exam/year × subject/chapter/topic)
CREATE OR REPLACE FUNCTION public.refresh_pyq_yearly_stats(_exam_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _rows integer;
BEGIN
  IF _exam_id IS NULL THEN
    DELETE FROM public.pyq_yearly_stats;
  ELSE
    DELETE FROM public.pyq_yearly_stats WHERE exam_id = _exam_id;
  END IF;

  INSERT INTO public.pyq_yearly_stats
    (exam_id, year, subject_id, chapter_id, topic_id, count, avg_difficulty, avg_marks)
  SELECT
    q.exam_id,
    q.year,
    q.subject_id,
    q.chapter_id,
    q.topic_id,
    COUNT(*)::int,
    AVG(
      CASE q.difficulty
        WHEN 'easy' THEN 1
        WHEN 'medium' THEN 2
        WHEN 'hard' THEN 3
        WHEN 'expert' THEN 4
        ELSE 2
      END
    )::numeric,
    AVG(COALESCE(q.marks, 0))::numeric
  FROM public.pyq_questions q
  WHERE q.year IS NOT NULL
    AND (_exam_id IS NULL OR q.exam_id = _exam_id)
  GROUP BY q.exam_id, q.year, q.subject_id, q.chapter_id, q.topic_id;

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_pyq_yearly_stats(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_pyq_yearly_stats(uuid) TO service_role;

-- Refresh concept weights with linear-regression trend + recency
CREATE OR REPLACE FUNCTION public.refresh_pyq_concept_weights(_exam_id uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _rows integer;
  _current_year integer := EXTRACT(YEAR FROM now())::int;
BEGIN
  IF _exam_id IS NULL THEN
    DELETE FROM public.pyq_concept_weights;
  ELSE
    DELETE FROM public.pyq_concept_weights WHERE exam_id = _exam_id;
  END IF;

  INSERT INTO public.pyq_concept_weights
    (exam_id, concept_id, subject_id, chapter_id, topic_id,
     frequency, weighted_frequency, trend_slope, last_seen_year,
     difficulty_mean, predicted_importance, updated_at)
  SELECT
    exam_id,
    concept_id,
    (array_agg(subject_id ORDER BY year DESC NULLS LAST))[1],
    (array_agg(chapter_id ORDER BY year DESC NULLS LAST))[1],
    (array_agg(topic_id   ORDER BY year DESC NULLS LAST))[1],
    SUM(cnt)::int,
    SUM(cnt * EXP(-0.25 * GREATEST(_current_year - year, 0)))::numeric,
    COALESCE(regr_slope(cnt::float, year::float), 0)::numeric,
    MAX(year),
    AVG(diff)::numeric,
    (
      SUM(cnt * EXP(-0.25 * GREATEST(_current_year - year, 0)))
      * (1 + GREATEST(COALESCE(regr_slope(cnt::float, year::float), 0), -0.9))
    )::numeric,
    now()
  FROM (
    SELECT
      q.exam_id,
      q.concept_id,
      q.subject_id,
      q.chapter_id,
      q.topic_id,
      q.year,
      COUNT(*)::int AS cnt,
      AVG(
        CASE q.difficulty
          WHEN 'easy' THEN 1
          WHEN 'medium' THEN 2
          WHEN 'hard' THEN 3
          WHEN 'expert' THEN 4
          ELSE 2
        END
      )::float AS diff
    FROM public.pyq_questions q
    WHERE q.concept_id IS NOT NULL
      AND q.year IS NOT NULL
      AND (_exam_id IS NULL OR q.exam_id = _exam_id)
    GROUP BY q.exam_id, q.concept_id, q.subject_id, q.chapter_id, q.topic_id, q.year
  ) g
  GROUP BY exam_id, concept_id;

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_pyq_concept_weights(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.refresh_pyq_concept_weights(uuid) TO service_role;

-- Fetch unembedded question stems in batches for the worker
CREATE OR REPLACE FUNCTION public.pyq_unembedded_batch(_limit int DEFAULT 50)
RETURNS TABLE (id uuid, stem text, options jsonb)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id, q.stem, q.options
  FROM public.pyq_questions q
  LEFT JOIN public.pyq_embeddings e ON e.question_id = q.id
  WHERE e.question_id IS NULL
  ORDER BY q.created_at DESC
  LIMIT GREATEST(_limit, 1);
$$;

REVOKE ALL ON FUNCTION public.pyq_unembedded_batch(int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pyq_unembedded_batch(int) TO service_role;

-- Vector similarity search
CREATE OR REPLACE FUNCTION public.pyq_search_similar(
  _query_embedding vector(1536),
  _exam_id uuid DEFAULT NULL,
  _limit int DEFAULT 10
)
RETURNS TABLE (question_id uuid, similarity float)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    e.question_id,
    1 - (e.embedding <=> _query_embedding) AS similarity
  FROM public.pyq_embeddings e
  JOIN public.pyq_questions q ON q.id = e.question_id
  WHERE (_exam_id IS NULL OR q.exam_id = _exam_id)
  ORDER BY e.embedding <=> _query_embedding
  LIMIT GREATEST(_limit, 1);
$$;

REVOKE ALL ON FUNCTION public.pyq_search_similar(vector, uuid, int) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pyq_search_similar(vector, uuid, int) TO service_role, authenticated;

-- Schedule nightly reindex via pg_cron
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
    PERFORM cron.unschedule('pyq-nightly-reindex')
      WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'pyq-nightly-reindex');

    PERFORM cron.schedule(
      'pyq-nightly-reindex',
      '17 3 * * *',
      $cron$
      SELECT net.http_post(
        url := 'https://project--dxwptzmxzkvpwiqafqso.lovable.app/api/public/hooks/pyq-reindex',
        headers := jsonb_build_object(
          'content-type', 'application/json',
          'apikey', 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImR4d3B0em14emt2cHdpcWFmcXNvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODI0NzAxMjgsImV4cCI6MjA5ODA0NjEyOH0.xDUjILSHoMo_yxJvBCrfafQ0jGG-_IwmhMdoML56vF8'
        ),
        body := jsonb_build_object('trigger', 'cron')
      );
      $cron$
    );
  END IF;
END $$;
