
-- 1. Extend kind CHECK to include 'pyq'
ALTER TABLE public.content_extracted_items DROP CONSTRAINT IF EXISTS extracted_kind_chk;
ALTER TABLE public.content_extracted_items ADD CONSTRAINT extracted_kind_chk
  CHECK (kind = ANY (ARRAY[
    'chapter','topic','subtopic','concept','question','answer',
    'explanation','definition','formula','example','case_study',
    'diagram','fact','learning_objective','pyq'
  ]));

-- 2. Promotion tracking columns
ALTER TABLE public.content_extracted_items
  ADD COLUMN IF NOT EXISTS promotion_status TEXT
    CHECK (promotion_status IN ('pending','promoted','skipped')),
  ADD COLUMN IF NOT EXISTS pyq_question_id UUID
    REFERENCES public.pyq_questions(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_extracted_pyq_status
  ON public.content_extracted_items(promotion_status)
  WHERE kind = 'pyq';
CREATE UNIQUE INDEX IF NOT EXISTS uq_extracted_pyq_link
  ON public.content_extracted_items(pyq_question_id)
  WHERE pyq_question_id IS NOT NULL;

-- 3. Extend ingestion stage CHECK for pyq_extract
ALTER TABLE public.content_ingestion_jobs DROP CONSTRAINT IF EXISTS jobs_stage_chk;
ALTER TABLE public.content_ingestion_jobs ADD CONSTRAINT jobs_stage_chk
  CHECK (stage = ANY (ARRAY['parse','extract','embed','enrich','index','pyq_extract']));

-- 4. Replace promote_extracted_pyq (fixes Slice 1's payload/status refs, adds idempotency)
DROP FUNCTION IF EXISTS public.promote_extracted_pyq(uuid);
CREATE OR REPLACE FUNCTION public.promote_extracted_pyq(
  _item_id UUID,
  _exam_id_override UUID DEFAULT NULL,
  _paper_id_override UUID DEFAULT NULL
) RETURNS UUID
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
  _qtype pyq_question_type;
  _diff pyq_difficulty;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;

  SELECT * INTO _item FROM public.content_extracted_items WHERE id = _item_id;
  IF NOT FOUND OR _item.kind <> 'pyq' THEN
    RAISE EXCEPTION 'Not a pyq extracted item';
  END IF;

  -- Idempotency: already promoted → return existing PYQ id
  IF _item.pyq_question_id IS NOT NULL THEN
    RETURN _item.pyq_question_id;
  END IF;

  SELECT * INTO _doc FROM public.content_documents WHERE id = _item.document_id;
  _payload := COALESCE(_item.data, '{}'::jsonb);

  _exam_id := COALESCE(
    _exam_id_override,
    NULLIF(_payload->>'exam_id','')::uuid,
    NULLIF(_doc.metadata->>'exam_id','')::uuid
  );
  IF _exam_id IS NULL THEN
    RAISE EXCEPTION 'exam_id required: pass override or set metadata.exam_id on document';
  END IF;

  _paper_id := COALESCE(_paper_id_override, NULLIF(_payload->>'paper_id','')::uuid);

  BEGIN
    _qtype := COALESCE((_payload->>'question_type')::pyq_question_type, 'mcq_single');
  EXCEPTION WHEN OTHERS THEN _qtype := 'mcq_single';
  END;
  BEGIN
    _diff := COALESCE((_payload->>'difficulty')::pyq_difficulty, 'medium');
  EXCEPTION WHEN OTHERS THEN _diff := 'medium';
  END;

  INSERT INTO public.pyq_questions (
    paper_id, exam_id, subject, chapter, topic,
    question_type, stem, options, correct_answer, explanation,
    difficulty, year, marks, negative_marks, tags, source,
    is_ai_generated, quality_score, metadata, created_by
  ) VALUES (
    _paper_id, _exam_id,
    NULLIF(_payload->>'subject',''),
    NULLIF(_payload->>'chapter',''),
    NULLIF(_payload->>'topic',''),
    _qtype,
    COALESCE(NULLIF(_payload->>'stem',''), _item.body, ''),
    COALESCE(_payload->'options','[]'::jsonb),
    COALESCE(_payload->'correct_answer','[]'::jsonb),
    NULLIF(_payload->>'explanation',''),
    _diff,
    NULLIF(_payload->>'year','')::int,
    COALESCE(NULLIF(_payload->>'marks','')::numeric, 1),
    COALESCE(NULLIF(_payload->>'negative_marks','')::numeric, 0),
    COALESCE(ARRAY(SELECT jsonb_array_elements_text(_payload->'tags')), '{}'::text[]),
    COALESCE(NULLIF(_payload->>'source',''), _doc.title),
    false,
    _item.confidence,
    jsonb_build_object(
      'document_id', _doc.id,
      'extracted_item_id', _item.id,
      'source_page', _item.page_start,
      'language', _item.language,
      'extraction', _payload
    ),
    auth.uid()
  ) RETURNING id INTO _qid;

  UPDATE public.content_extracted_items
     SET promotion_status = 'promoted',
         pyq_question_id  = _qid,
         approved         = true,
         approved_by      = auth.uid(),
         approved_at      = now(),
         updated_at       = now()
   WHERE id = _item_id;

  RETURN _qid;
END;
$$;
GRANT EXECUTE ON FUNCTION public.promote_extracted_pyq(uuid, uuid, uuid) TO authenticated;

-- 5. Bulk promote (returns per-item result JSON)
CREATE OR REPLACE FUNCTION public.bulk_promote_extracted_pyqs(_item_ids UUID[])
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _id uuid;
  _qid uuid;
  _out jsonb := '[]'::jsonb;
  _err text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF _item_ids IS NULL THEN RETURN _out; END IF;

  FOREACH _id IN ARRAY _item_ids LOOP
    BEGIN
      _qid := public.promote_extracted_pyq(_id, NULL, NULL);
      _out := _out || jsonb_build_object('item_id', _id, 'ok', true, 'pyq_id', _qid);
    EXCEPTION WHEN OTHERS THEN
      _err := SQLERRM;
      _out := _out || jsonb_build_object('item_id', _id, 'ok', false, 'error', _err);
    END;
  END LOOP;
  RETURN _out;
END;
$$;
GRANT EXECUTE ON FUNCTION public.bulk_promote_extracted_pyqs(uuid[]) TO authenticated;

-- 6. Mark newly-inserted pyq items as pending by default
CREATE OR REPLACE FUNCTION public.tg_extracted_pyq_default_status()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.kind = 'pyq' AND NEW.promotion_status IS NULL THEN
    NEW.promotion_status := 'pending';
  END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS trg_extracted_pyq_status ON public.content_extracted_items;
CREATE TRIGGER trg_extracted_pyq_status BEFORE INSERT ON public.content_extracted_items
  FOR EACH ROW EXECUTE FUNCTION public.tg_extracted_pyq_default_status();
