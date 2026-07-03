
CREATE TABLE IF NOT EXISTS public.mistakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quiz_id uuid,
  question_id uuid,
  question_text text NOT NULL,
  correct_answer text,
  user_answer text,
  subject text,
  chapter text,
  concept_id uuid REFERENCES public.concepts(id) ON DELETE SET NULL,
  mistake_type text NOT NULL DEFAULT 'unknown',
  difficulty int NOT NULL DEFAULT 3,
  frequency int NOT NULL DEFAULT 1,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  next_review_at timestamptz NOT NULL DEFAULT (now() + interval '1 day'),
  mastery numeric NOT NULL DEFAULT 0,
  explanation text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mistakes TO authenticated;
GRANT ALL ON public.mistakes TO service_role;
ALTER TABLE public.mistakes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own mistakes" ON public.mistakes FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS mistakes_user_next_review_idx ON public.mistakes(user_id, next_review_at);
CREATE INDEX IF NOT EXISTS mistakes_user_subject_idx ON public.mistakes(user_id, subject);

CREATE TRIGGER mistakes_touch BEFORE UPDATE ON public.mistakes
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE IF NOT EXISTS public.answer_confidence (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  attempt_id uuid REFERENCES public.quiz_attempts(id) ON DELETE CASCADE,
  question_id uuid,
  confidence text NOT NULL CHECK (confidence IN ('very_confident','confident','unsure','guessing')),
  was_correct boolean NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.answer_confidence TO authenticated;
GRANT ALL ON public.answer_confidence TO service_role;
ALTER TABLE public.answer_confidence ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own confidence" ON public.answer_confidence FOR ALL
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS answer_confidence_user_idx ON public.answer_confidence(user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.on_quiz_attempt_capture_mistakes()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _q RECORD;
  _quiz RECORD;
  _subj text;
  _picked int;
  _picked_txt text;
  _correct_txt text;
  _concept_id uuid;
BEGIN
  SELECT q.*, s.name AS subject_name INTO _quiz
    FROM public.quizzes q
    LEFT JOIN public.subjects s ON s.id = q.subject_id
   WHERE q.id = NEW.quiz_id;
  _subj := _quiz.subject_name;

  FOR _q IN
    SELECT id, question, options, correct_index FROM public.questions WHERE quiz_id = NEW.quiz_id
  LOOP
    BEGIN
      _picked := NULLIF((NEW.answers ->> _q.id::text), '')::int;
    EXCEPTION WHEN OTHERS THEN _picked := NULL;
    END;
    IF _picked IS NULL OR _picked = _q.correct_index THEN CONTINUE; END IF;

    _picked_txt := COALESCE(_q.options -> _picked ->> 'text', _q.options ->> _picked, _picked::text);
    _correct_txt := COALESCE(_q.options -> _q.correct_index ->> 'text', _q.options ->> _q.correct_index, _q.correct_index::text);

    SELECT c.id INTO _concept_id FROM public.concepts c
    WHERE LOWER(COALESCE(_quiz.title,'')) LIKE '%' || LOWER(c.title) || '%'
       OR LOWER(COALESCE(_q.question,'')) LIKE '%' || LOWER(c.title) || '%'
    LIMIT 1;

    INSERT INTO public.mistakes (
      user_id, quiz_id, question_id, question_text, correct_answer, user_answer,
      subject, concept_id, last_seen_at, next_review_at
    )
    VALUES (
      NEW.user_id, NEW.quiz_id, _q.id, _q.question, _correct_txt, _picked_txt,
      _subj, _concept_id, now(), now() + interval '1 day'
    )
    ON CONFLICT (user_id, question_id) DO UPDATE SET
      frequency = public.mistakes.frequency + 1,
      last_seen_at = now(),
      user_answer = EXCLUDED.user_answer,
      correct_answer = EXCLUDED.correct_answer,
      next_review_at = now() + (interval '1 day' * GREATEST(1, public.mistakes.frequency)),
      resolved_at = NULL,
      updated_at = now();
  END LOOP;
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS quiz_attempts_capture_mistakes ON public.quiz_attempts;
CREATE TRIGGER quiz_attempts_capture_mistakes
  AFTER INSERT ON public.quiz_attempts
  FOR EACH ROW EXECUTE FUNCTION public.on_quiz_attempt_capture_mistakes();

CREATE OR REPLACE FUNCTION public.get_learning_timeline(
  _limit int DEFAULT 60,
  _subject text DEFAULT NULL,
  _user_id uuid DEFAULT auth.uid()
) RETURNS TABLE(at timestamptz, kind text, title text, detail text, subject text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH events AS (
    SELECT qa.created_at AS at, 'quiz_completed'::text AS kind,
      COALESCE(q.title,'Quiz') AS title,
      (qa.correct_count || '/' || qa.total_count || ' correct') AS detail,
      s.name AS subject
    FROM public.quiz_attempts qa
    LEFT JOIN public.quizzes q ON q.id = qa.quiz_id
    LEFT JOIN public.subjects s ON s.id = q.subject_id
    WHERE qa.user_id = COALESCE(_user_id, auth.uid())
    UNION ALL
    SELECT m.created_at, 'mistake'::text, LEFT(m.question_text, 80),
      'Missed x'||m.frequency, m.subject
    FROM public.mistakes m WHERE m.user_id = COALESCE(_user_id, auth.uid())
    UNION ALL
    SELECT n.created_at, 'note_created'::text, n.title, 'Note generated', NULLIF(n.subject,'')
    FROM public.ai_notes n WHERE n.user_id = COALESCE(_user_id, auth.uid())
    UNION ALL
    SELECT r.updated_at, 'flashcard_reviewed'::text, LEFT(COALESCE(f.front,'Card'),80),
      COALESCE(r.last_rating,'reviewed'), NULL
    FROM public.ai_flashcard_reviews r
    LEFT JOIN public.ai_flashcards f ON f.id = r.card_id
    WHERE r.user_id = COALESCE(_user_id, auth.uid())
    UNION ALL
    SELECT e.occurred_at, 'session'::text, COALESCE(e.topic, e.event_type),
      e.event_type, NULLIF(e.subject,'')
    FROM public.learning_events e WHERE e.user_id = COALESCE(_user_id, auth.uid())
    UNION ALL
    SELECT m.updated_at, 'mastery_updated'::text, c.title,
      'Mastery '||ROUND(m.mastery*100)::text||'% ('||m.status||')', c.subject
    FROM public.user_concept_mastery m
    JOIN public.concepts c ON c.id = m.concept_id
    WHERE m.user_id = COALESCE(_user_id, auth.uid())
  )
  SELECT at, kind, title, detail, subject FROM events
  WHERE _subject IS NULL OR subject = _subject
  ORDER BY at DESC
  LIMIT GREATEST(1, LEAST(_limit, 300));
$$;

CREATE OR REPLACE FUNCTION public.generate_weekly_report(_user_id uuid DEFAULT auth.uid())
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _since timestamptz := now() - interval '7 days';
  _quiz_count int; _quiz_correct int; _quiz_total int;
  _new_mistakes int; _resolved int;
  _cards_reviewed int; _study_minutes int;
  _topics jsonb; _weak jsonb; _strong jsonb;
  _mastered int; _confidence jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT COUNT(*), COALESCE(SUM(correct_count),0), COALESCE(SUM(total_count),0)
    INTO _quiz_count, _quiz_correct, _quiz_total
    FROM public.quiz_attempts WHERE user_id = _uid AND created_at >= _since;

  SELECT COUNT(*) INTO _new_mistakes FROM public.mistakes
    WHERE user_id = _uid AND created_at >= _since;
  SELECT COUNT(*) INTO _resolved FROM public.mistakes
    WHERE user_id = _uid AND resolved_at >= _since;

  SELECT COUNT(*) INTO _cards_reviewed FROM public.ai_flashcard_reviews
    WHERE user_id = _uid AND updated_at >= _since;

  SELECT COALESCE(SUM(duration_seconds)/60,0)::int INTO _study_minutes
    FROM public.learning_events WHERE user_id = _uid AND occurred_at >= _since;

  SELECT COALESCE(jsonb_agg(DISTINCT topic), '[]'::jsonb) INTO _topics
    FROM public.learning_events
    WHERE user_id = _uid AND occurred_at >= _since AND topic IS NOT NULL;

  SELECT COUNT(*) INTO _mastered FROM public.user_concept_mastery
    WHERE user_id = _uid AND status = 'mastered' AND updated_at >= _since;

  SELECT COALESCE(jsonb_agg(row_to_json(s) ORDER BY (s.mastery)::text DESC), '[]'::jsonb) INTO _strong
    FROM (
      SELECT c.subject, ROUND(AVG(COALESCE(m.mastery,0))::numeric, 3) AS mastery
      FROM public.concepts c
      LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid
      GROUP BY c.subject ORDER BY mastery DESC LIMIT 3
    ) s;

  SELECT COALESCE(jsonb_agg(row_to_json(w)), '[]'::jsonb) INTO _weak
    FROM (
      SELECT c.subject, ROUND(AVG(COALESCE(m.mastery,0))::numeric, 3) AS mastery
      FROM public.concepts c
      LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid
      GROUP BY c.subject ORDER BY mastery ASC LIMIT 3
    ) w;

  SELECT jsonb_build_object(
    'very_confident_correct', COALESCE(SUM(CASE WHEN confidence='very_confident' AND was_correct THEN 1 ELSE 0 END),0),
    'very_confident_wrong',   COALESCE(SUM(CASE WHEN confidence='very_confident' AND NOT was_correct THEN 1 ELSE 0 END),0),
    'guessing_correct',       COALESCE(SUM(CASE WHEN confidence='guessing' AND was_correct THEN 1 ELSE 0 END),0),
    'guessing_wrong',         COALESCE(SUM(CASE WHEN confidence='guessing' AND NOT was_correct THEN 1 ELSE 0 END),0),
    'total', COUNT(*)
  ) INTO _confidence
  FROM public.answer_confidence WHERE user_id = _uid AND created_at >= _since;

  RETURN jsonb_build_object(
    'since', _since,
    'topics_studied', _topics,
    'quiz', jsonb_build_object('attempts',_quiz_count,'correct',_quiz_correct,'total',_quiz_total,
      'accuracy', CASE WHEN _quiz_total>0 THEN ROUND((_quiz_correct::numeric/_quiz_total)*100,1) ELSE 0 END),
    'mistakes', jsonb_build_object('new',_new_mistakes,'resolved',_resolved),
    'flashcards_reviewed', _cards_reviewed,
    'study_minutes', _study_minutes,
    'concepts_mastered', _mastered,
    'strong_subjects', _strong,
    'weak_subjects', _weak,
    'confidence', COALESCE(_confidence, '{}'::jsonb)
  );
END; $$;
