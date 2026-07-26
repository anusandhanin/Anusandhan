-- ============================================================
-- 04_schema_export.sql
-- Anusandhan — full public-schema recreation script (SCHEMA ONLY, NO DATA)
-- Generated from live database via pg_dump --schema-only (public schema)
-- Execute top-to-bottom against a fresh Supabase project as the postgres role.
-- ============================================================

-- ------------------------------------------------------------
-- SECTION 1: EXTENSIONS  (must run first)
-- ------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS extensions;
CREATE EXTENSION IF NOT EXISTS plpgsql;                                  -- pg_catalog, 1.0
CREATE EXTENSION IF NOT EXISTS pgcrypto      WITH SCHEMA extensions;     -- 1.3
CREATE EXTENSION IF NOT EXISTS "uuid-ossp"   WITH SCHEMA extensions;     -- 1.1
CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA extensions;-- 1.11
CREATE EXTENSION IF NOT EXISTS vector        WITH SCHEMA public;         -- 0.8.0 (pgvector, required by *_embeddings tables)
CREATE EXTENSION IF NOT EXISTS pg_net        WITH SCHEMA public;         -- 0.20.3 (required by cron HTTP hooks)
CREATE EXTENSION IF NOT EXISTS pg_cron;                                  -- 1.6.4 (scheduled jobs)
-- supabase_vault (0.3.1) is provisioned by Supabase automatically.

-- ------------------------------------------------------------
-- SECTION 2..9: ENUMS, TABLES, SEQUENCES, CONSTRAINTS, INDEXES,
--               FUNCTIONS, TRIGGERS, VIEWS, RLS + POLICIES,
--               GRANTS, COMMENTS  (pg_dump ordered output)
-- ------------------------------------------------------------

--
-- PostgreSQL database dump
--

\restrict OIy4tblVeb0plVlminKmAeaGXVoutgqdXyAiIhI8wrc6sOL9MojnZYBcDHuYgY4

-- Dumped from database version 17.6
-- Dumped by pg_dump version 17.9

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


--
-- Name: app_role; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.app_role AS ENUM (
    'admin',
    'student',
    'super_admin',
    'moderator',
    'editor',
    'support'
);


--
-- Name: beta_experiment_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.beta_experiment_status AS ENUM (
    'draft',
    'running',
    'paused',
    'completed'
);


--
-- Name: beta_invite_tier; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.beta_invite_tier AS ENUM (
    'early_access',
    'premium',
    'creator',
    'institution',
    'internal',
    'qa',
    'admin',
    'public'
);


--
-- Name: beta_referral_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.beta_referral_status AS ENUM (
    'pending',
    'converted',
    'rewarded',
    'fraud'
);


--
-- Name: beta_waitlist_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.beta_waitlist_status AS ENUM (
    'waiting',
    'invited',
    'joined',
    'dropped'
);


--
-- Name: mock_blueprint_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.mock_blueprint_status AS ENUM (
    'draft',
    'validated',
    'generated',
    'archived'
);


--
-- Name: pyq_difficulty; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pyq_difficulty AS ENUM (
    'easy',
    'medium',
    'hard'
);


--
-- Name: pyq_question_type; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pyq_question_type AS ENUM (
    'mcq_single',
    'mcq_multi',
    'numerical',
    'descriptive',
    'true_false',
    'assertion_reason'
);


--
-- Name: pyq_session_mode; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pyq_session_mode AS ENUM (
    'single',
    'mini',
    'practice',
    'full',
    'paper'
);


--
-- Name: pyq_session_source; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pyq_session_source AS ENUM (
    'official',
    'ai',
    'mixed'
);


--
-- Name: pyq_session_status; Type: TYPE; Schema: public; Owner: -
--

CREATE TYPE public.pyq_session_status AS ENUM (
    'in_progress',
    'submitted',
    'abandoned'
);


--
-- Name: admin_list_user_sessions(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_list_user_sessions(_user_id uuid) RETURNS TABLE(id uuid, created_at timestamp with time zone, updated_at timestamp with time zone, refreshed_at timestamp with time zone, not_after timestamp with time zone, user_agent text, ip text, aal text)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: super_admin required';
  END IF;
  RETURN QUERY
    SELECT s.id,
           s.created_at,
           s.updated_at,
           s.refreshed_at,
           s.not_after,
           s.user_agent,
           host(s.ip)::text AS ip,
           s.aal::text
      FROM auth.sessions s
     WHERE s.user_id = _user_id
     ORDER BY COALESCE(s.refreshed_at, s.updated_at, s.created_at) DESC;
END;
$$;


--
-- Name: admin_overview_counts(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_overview_counts() RETURNS jsonb
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _out jsonb;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')
          OR public.has_role(auth.uid(),'moderator') OR public.has_role(auth.uid(),'editor')
          OR public.has_role(auth.uid(),'support')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  SELECT jsonb_build_object(
    'users',(SELECT COUNT(*) FROM auth.users),
    'super_admins',(SELECT COUNT(*) FROM public.user_roles WHERE role='super_admin'),
    'admins',(SELECT COUNT(*) FROM public.user_roles WHERE role='admin'),
    'moderators',(SELECT COUNT(*) FROM public.user_roles WHERE role='moderator'),
    'editors',(SELECT COUNT(*) FROM public.user_roles WHERE role='editor'),
    'support',(SELECT COUNT(*) FROM public.user_roles WHERE role='support'),
    'pending_invites',(SELECT COUNT(*) FROM public.admin_invitations WHERE status='pending'),
    'recent_role_changes',(SELECT COUNT(*) FROM public.role_audit_log WHERE created_at > now() - interval '7 days'),
    'failed_authorizations',(SELECT COUNT(*) FROM public.admin_security_events
                             WHERE event_type IN ('forbidden','permission_denied','role_escalation_attempt')
                               AND created_at > now() - interval '7 days')
  ) INTO _out;
  RETURN _out;
END;
$$;


--
-- Name: admin_revoke_session(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.admin_revoke_session(_session_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public', 'auth'
    AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    RAISE EXCEPTION 'Forbidden: super_admin required';
  END IF;
  DELETE FROM auth.sessions WHERE id = _session_id;
  RETURN FOUND;
END;
$$;


--
-- Name: agent_jobs_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.agent_jobs_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;


--
-- Name: award_xp(uuid, integer, text, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb DEFAULT '{}'::jsonb) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF _amount IS NULL OR _amount = 0 THEN RETURN; END IF;
  INSERT INTO public.user_xp (user_id, total_xp, level)
  VALUES (_user_id, GREATEST(_amount, 0), public.level_for_xp(GREATEST(_amount, 0)))
  ON CONFLICT (user_id) DO UPDATE
    SET total_xp = GREATEST(0, public.user_xp.total_xp + _amount),
        level    = public.level_for_xp(GREATEST(0, public.user_xp.total_xp + _amount)),
        updated_at = now();
  INSERT INTO public.xp_events (user_id, amount, reason, metadata)
  VALUES (_user_id, _amount, _reason, COALESCE(_metadata, '{}'::jsonb));
END;
$$;


--
-- Name: bootstrap_super_admin(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bootstrap_super_admin(_user_id uuid) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _count int;
BEGIN
  SELECT public.count_super_admins() INTO _count;
  IF _count > 0 THEN RAISE EXCEPTION 'Bootstrap denied: a Super Admin already exists.'; END IF;
  IF auth.uid() IS NULL OR (auth.uid() <> _user_id AND NOT public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Bootstrap denied: not authorized.';
  END IF;
  INSERT INTO public.user_roles(user_id, role) VALUES (_user_id,'super_admin')
    ON CONFLICT (user_id, role) DO NOTHING;
  RETURN jsonb_build_object('ok', true, 'user_id', _user_id);
END;
$$;


--
-- Name: bulk_promote_extracted_pyqs(uuid[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.bulk_promote_extracted_pyqs(_item_ids uuid[]) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: cancel_ingestion_job(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.cancel_ingestion_job(_job_id uuid) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  UPDATE public.content_ingestion_jobs
     SET cancel_requested = true,
         updated_at       = now()
   WHERE id = _job_id
     AND status IN ('queued','leased','running','retrying');
  RETURN FOUND;
END $$;


--
-- Name: check_concept_prerequisites(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid DEFAULT auth.uid()) RETURNS TABLE(prereq_id uuid, prereq_slug text, prereq_title text, mastery numeric, status text)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  SELECT
    p.id, p.slug, p.title,
    COALESCE(m.mastery, 0),
    COALESCE(m.status, 'not_started')
  FROM public.concepts target
  JOIN public.concept_edges e ON e.to_concept = target.id AND e.relation = 'prerequisite'
  JOIN public.concepts p ON p.id = e.from_concept
  LEFT JOIN public.user_concept_mastery m
    ON m.concept_id = p.id AND m.user_id = COALESCE(_user_id, auth.uid())
  WHERE target.slug = _concept_slug
  ORDER BY COALESCE(m.mastery, 0) ASC;
$$;


--
-- Name: compute_raman_priority_scores(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.compute_raman_priority_scores(_user_id uuid DEFAULT auth.uid()) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _exam text;
  _rows int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT COALESCE(learner_profile->>'exam', learner_profile->>'target_exam', '')
    INTO _exam FROM public.profiles WHERE id = _uid;

  WITH mistakes_agg AS (
    SELECT concept_id, COUNT(*) AS n
      FROM public.mistakes
     WHERE user_id = _uid AND resolved_at IS NULL AND concept_id IS NOT NULL
     GROUP BY concept_id
  ),
  base AS (
    SELECT
      c.id AS concept_id,
      COALESCE(m.mastery, 0)::numeric AS mastery,
      COALESCE(m.attempts, 0)::int AS attempts,
      COALESCE(m.correct, 0)::int AS correct,
      m.last_practiced_at,
      c.difficulty, c.importance, c.exam_weight,
      COALESCE(mk.n, 0) AS mistake_count,
      COALESCE(w.weight, c.exam_weight) AS effective_weight
    FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m
      ON m.concept_id = c.id AND m.user_id = _uid
    LEFT JOIN mistakes_agg mk ON mk.concept_id = c.id
    LEFT JOIN public.concept_exam_weights w
      ON w.concept_id = c.id AND _exam <> '' AND w.exam_slug = _exam
    WHERE COALESCE(m.attempts, 0) > 0 OR COALESCE(mk.n, 0) > 0
  ),
  scored AS (
    SELECT
      b.concept_id,
      -- Individual factors (each 0..1)
      GREATEST(0, LEAST(1, 1 - b.mastery))                                              AS mastery_gap,
      LEAST(1,
        EXTRACT(EPOCH FROM (now() - COALESCE(b.last_practiced_at, now() - interval '30 days')))
        / EXTRACT(EPOCH FROM interval '14 days')
      )                                                                                 AS decay,
      LEAST(1, b.mistake_count::numeric / 5.0)                                          AS mistake_load,
      (b.effective_weight::numeric / 5.0)                                               AS exam_weight_n,
      CASE WHEN b.attempts > 0 THEN GREATEST(0, 1 - b.correct::numeric / b.attempts) ELSE 0 END AS accuracy_gap,
      (b.importance::numeric / 5.0)                                                     AS importance_n,
      (b.difficulty::numeric / 5.0)                                                     AS difficulty_n,
      CASE WHEN b.attempts >= 3 THEN 0.9 WHEN b.attempts >= 1 THEN 0.6 ELSE 0.3 END     AS confidence,
      b.mastery, b.attempts, b.mistake_count, b.last_practiced_at, b.effective_weight
    FROM base b
  ),
  final AS (
    SELECT
      s.concept_id,
      ROUND(100 * (
        0.30 * s.mastery_gap +
        0.20 * s.decay +
        0.15 * s.mistake_load +
        0.15 * s.exam_weight_n +
        0.10 * s.accuracy_gap +
        0.05 * s.importance_n +
        0.05 * s.difficulty_n
      ))::numeric AS score,
      s.confidence,
      jsonb_build_object(
        'mastery',        s.mastery,
        'mastery_gap',    ROUND(s.mastery_gap::numeric, 3),
        'decay',          ROUND(s.decay::numeric, 3),
        'mistakes',       s.mistake_count,
        'mistake_load',   ROUND(s.mistake_load::numeric, 3),
        'exam_weight',    s.effective_weight,
        'accuracy_gap',   ROUND(s.accuracy_gap::numeric, 3),
        'attempts',       s.attempts,
        'last_practiced', s.last_practiced_at
      ) AS factors
    FROM scored s
  )
  INSERT INTO public.raman_priority_scores (user_id, concept_id, score, factors, confidence, computed_at)
  SELECT _uid, f.concept_id, f.score, f.factors, f.confidence, now()
    FROM final f
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    score = EXCLUDED.score,
    factors = EXCLUDED.factors,
    confidence = EXCLUDED.confidence,
    computed_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $$;


--
-- Name: count_super_admins(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.count_super_admins() RETURNS integer
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$ SELECT COUNT(*)::int FROM public.user_roles WHERE role='super_admin'; $$;


--
-- Name: derive_mastery_status(numeric, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT CASE
    WHEN _attempts = 0 THEN 'not_started'
    WHEN _mastery >= 0.85 THEN 'mastered'
    WHEN _mastery >= 0.6 THEN 'learning'
    WHEN _mastery >= 0.4 THEN 'needs_revision'
    ELSE 'weak'
  END;
$$;


--
-- Name: derive_mastery_status(numeric, integer, numeric, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT CASE
    WHEN COALESCE(_attempts,0) = 0 THEN 'not_started'
    WHEN _days_since IS NOT NULL AND _days_since > 21 AND COALESCE(_mastery,0) >= 0.6 THEN 'needs_revision'
    WHEN COALESCE(_mastery,0) >= 0.90 THEN 'mastered'
    WHEN COALESCE(_mastery,0) >= 0.75 THEN 'good'
    WHEN COALESCE(_mastery,0) >= 0.60 AND COALESCE(_recent_accuracy, _mastery) > COALESCE(_mastery,0) THEN 'improving'
    WHEN COALESCE(_mastery,0) >= 0.50 THEN 'practicing'
    WHEN COALESCE(_mastery,0) >= 0.30 THEN 'learning'
    ELSE 'weak'
  END;
$$;


--
-- Name: enqueue_ingestion_job(uuid, text, integer, jsonb); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer DEFAULT 100, _payload jsonb DEFAULT '{}'::jsonb) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _id uuid;
BEGIN
  INSERT INTO public.content_ingestion_jobs (document_id, stage, priority, payload)
  VALUES (_document_id, _stage, _priority, COALESCE(_payload, '{}'::jsonb))
  RETURNING id INTO _id;
  RETURN _id;
END $$;


--
-- Name: find_root_blockers(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.find_root_blockers(_user_id uuid DEFAULT auth.uid(), _limit integer DEFAULT 5) RETURNS TABLE(concept_id uuid, slug text, title text, mastery numeric, blocks integer)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  WITH weak AS (
    SELECT c.id FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = COALESCE(_user_id, auth.uid())
    WHERE COALESCE(m.mastery, 0) < 0.6 AND COALESCE(m.attempts, 0) > 0
  ),
  blockers AS (
    SELECT e.from_concept AS pid, COUNT(DISTINCT e.to_concept) AS blocks
    FROM public.concept_edges e JOIN weak w ON w.id = e.to_concept
    WHERE e.relation = 'prerequisite'
    GROUP BY e.from_concept
    HAVING COUNT(DISTINCT e.to_concept) >= 2
  )
  SELECT p.id, p.slug, p.title,
         COALESCE(m.mastery, 0) AS mastery,
         b.blocks::int
  FROM blockers b
  JOIN public.concepts p ON p.id = b.pid
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = p.id AND m.user_id = COALESCE(_user_id, auth.uid())
  WHERE COALESCE(m.mastery, 0) < 0.7
  ORDER BY b.blocks DESC, COALESCE(m.mastery, 0) ASC
  LIMIT GREATEST(1, _limit);
$$;


--
-- Name: generate_weekly_report(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.generate_weekly_report(_user_id uuid DEFAULT auth.uid()) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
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


--
-- Name: get_community_stats(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_community_stats(_slug text) RETURNS TABLE(community_id uuid, kind text, name text, member_count integer, qualified_referrals bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    c.id,
    c.kind,
    c.name,
    (SELECT count(*)::int FROM public.community_memberships cm WHERE cm.community_id = c.id),
    COALESCE((
      SELECT sum(rp.qualified)
      FROM public.community_memberships cm
      JOIN public.referral_progress rp ON rp.user_id = cm.user_id
      WHERE cm.community_id = c.id
    ), 0)
  FROM public.communities c
  WHERE c.slug = _slug;
$$;


--
-- Name: get_concept_explanation(text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_concept_explanation(_slug text, _user_id uuid DEFAULT auth.uid()) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _concept RECORD;
  _mastery RECORD;
  _evidence jsonb := '[]'::jsonb;
  _weak jsonb := '[]'::jsonb;
  _timeline jsonb := '[]'::jsonb;
  _downstream int := 0;
  _sessions_estimate int := 0;
  _wrong_quiz int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _concept FROM public.concepts WHERE slug = _slug;
  IF NOT FOUND THEN RETURN jsonb_build_object('error','not_found'); END IF;

  SELECT * INTO _mastery FROM public.user_concept_mastery WHERE user_id = _uid AND concept_id = _concept.id;

  -- Downstream count (transitive dependents via prerequisite edges)
  WITH RECURSIVE down AS (
    SELECT to_concept AS id FROM public.concept_edges WHERE from_concept = _concept.id AND relation = 'prerequisite'
    UNION
    SELECT e.to_concept FROM public.concept_edges e JOIN down d ON e.from_concept = d.id AND e.relation = 'prerequisite'
  )
  SELECT COUNT(*)::int INTO _downstream FROM down;

  -- Wrong quiz question estimate
  SELECT COALESCE(SUM(GREATEST(0, qa.total_count - qa.correct_count)), 0)::int
    INTO _wrong_quiz
  FROM public.quiz_attempts qa JOIN public.quizzes q ON q.id = qa.quiz_id
  WHERE qa.user_id = _uid
    AND (LOWER(COALESCE(q.title,'')) LIKE '%' || LOWER(_concept.title) || '%'
      OR LOWER(COALESCE(q.description,'')) LIKE '%' || LOWER(_concept.title) || '%');

  -- Weak prereqs
  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'id', p.id, 'slug', p.slug, 'title', p.title,
    'mastery', COALESCE(m.mastery, 0),
    'status', COALESCE(m.status, 'not_started')
  ) ORDER BY COALESCE(m.mastery, 0) ASC), '[]'::jsonb)
  INTO _weak
  FROM public.concept_edges e
  JOIN public.concepts p ON p.id = e.from_concept
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = p.id AND m.user_id = _uid
  WHERE e.to_concept = _concept.id AND e.relation = 'prerequisite'
    AND COALESCE(m.mastery, 0) < 0.6;

  -- Evidence bullets
  _evidence := jsonb_build_array();
  IF _mastery.mastery IS NOT NULL THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','mastery',
      'label','Your current mastery of ' || _concept.title || ' is ' || ROUND(_mastery.mastery * 100)::text || '%',
      'value', _mastery.mastery);
  ELSE
    _evidence := _evidence || jsonb_build_object(
      'kind','not_started',
      'label','You haven''t practiced ' || _concept.title || ' yet');
  END IF;
  IF _wrong_quiz > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','quiz_errors',
      'label','You missed ' || _wrong_quiz || ' related quiz question' || CASE WHEN _wrong_quiz=1 THEN '' ELSE 's' END,
      'value', _wrong_quiz);
  END IF;
  IF _downstream > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','unlocks',
      'label','Mastering this unlocks ' || _downstream || ' downstream concept' || CASE WHEN _downstream=1 THEN '' ELSE 's' END,
      'value', _downstream);
  END IF;
  IF jsonb_array_length(_weak) > 0 THEN
    _evidence := _evidence || jsonb_build_object(
      'kind','prereq',
      'label',(_weak->0->>'title') || ' (a prerequisite) is at ' || ROUND(((_weak->0->>'mastery')::numeric) * 100)::text || '%',
      'value',(_weak->0->>'mastery')::numeric);
  END IF;

  -- Sessions estimate to mastery: gap / 0.07 per session, min 1
  _sessions_estimate := GREATEST(0, CEIL(GREATEST(0, 0.85 - COALESCE(_mastery.mastery, 0)) / 0.07))::int;

  -- Timeline (recent 15 events across signals)
  SELECT COALESCE(jsonb_agg(row_to_json(t) ORDER BY t.at DESC), '[]'::jsonb)
  INTO _timeline
  FROM (
    SELECT qa.created_at AS at, 'quiz'::text AS kind,
      ('Quiz: ' || qa.correct_count || '/' || qa.total_count)::text AS detail
    FROM public.quiz_attempts qa JOIN public.quizzes q ON q.id = qa.quiz_id
    WHERE qa.user_id = _uid
      AND (LOWER(COALESCE(q.title,'')) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT r.updated_at AS at, 'flashcard'::text,
      ('Flashcard review: ' || COALESCE(r.last_rating,'reviewed'))::text
    FROM public.ai_flashcard_reviews r
    JOIN public.ai_flashcards f ON f.id = r.card_id
    WHERE r.user_id = _uid
      AND (LOWER(f.front) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT n.updated_at AS at, 'note'::text, ('Note: ' || n.title)::text
    FROM public.ai_notes n WHERE n.user_id = _uid
      AND (LOWER(n.title) LIKE '%' || LOWER(_concept.title) || '%')
    UNION ALL
    SELECT e.occurred_at AS at, 'session'::text,
      ('Study: ' || COALESCE(e.topic, e.event_type))::text
    FROM public.learning_events e WHERE e.user_id = _uid
      AND (LOWER(COALESCE(e.topic,'')) LIKE '%' || LOWER(_concept.title) || '%')
    ORDER BY at DESC LIMIT 15
  ) t;

  RETURN jsonb_build_object(
    'concept', jsonb_build_object('id',_concept.id,'slug',_concept.slug,'title',_concept.title,'subject',_concept.subject),
    'mastery', COALESCE(_mastery.mastery, 0),
    'status',  COALESCE(_mastery.status, 'not_started'),
    'attempts', COALESCE(_mastery.attempts, 0),
    'evidence', _evidence,
    'weak_prereqs', _weak,
    'timeline', _timeline,
    'prediction', jsonb_build_object(
      'downstream_count', _downstream,
      'sessions_to_master', _sessions_estimate,
      'wrong_quiz_questions', _wrong_quiz
    )
  );
END; $$;


--
-- Name: get_inviter_public(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_inviter_public(_code text) RETURNS TABLE(display_name text, avatar_url text, ambassador_level text, qualified_referrals integer, institution_name text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    p.full_name,
    p.avatar_url,
    COALESCE((
      SELECT sal.key FROM public.student_ambassador_levels sal
      WHERE sal.min_referrals <= COALESCE(rp.qualified, 0)
      ORDER BY sal.min_referrals DESC LIMIT 1
    ), 'newcomer') AS ambassador_level,
    COALESCE(rp.qualified, 0)::int AS qualified_referrals,
    p.institution_name
  FROM public.referral_codes rc
  JOIN public.profiles p ON p.id = rc.user_id
  LEFT JOIN public.referral_progress rp ON rp.user_id = rc.user_id
  WHERE rc.code = _code
  LIMIT 1;
$$;


--
-- Name: get_learning_insights(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_learning_insights(_user_id uuid DEFAULT auth.uid()) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _subjects jsonb;
  _strongest text;
  _weakest text;
  _blockers jsonb;
  _overall numeric;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT COALESCE(jsonb_agg(row_to_json(x) ORDER BY x.mastery DESC), '[]'::jsonb)
  INTO _subjects
  FROM (
    SELECT c.subject,
           ROUND(AVG(COALESCE(m.mastery, 0))::numeric, 3) AS mastery,
           COUNT(*)::int AS total,
           SUM(CASE WHEN COALESCE(m.status,'not_started') = 'mastered' THEN 1 ELSE 0 END)::int AS mastered
    FROM public.concepts c
    LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid
    GROUP BY c.subject
  ) x;

  SELECT (x->>'subject') INTO _strongest FROM jsonb_array_elements(_subjects) x LIMIT 1;
  SELECT (x->>'subject') INTO _weakest
  FROM jsonb_array_elements(_subjects) x
  ORDER BY (x->>'mastery')::numeric ASC LIMIT 1;

  SELECT ROUND(AVG(COALESCE(m.mastery,0))::numeric, 3) INTO _overall
  FROM public.concepts c
  LEFT JOIN public.user_concept_mastery m ON m.concept_id = c.id AND m.user_id = _uid;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'slug', slug, 'title', title, 'mastery', mastery, 'blocks', blocks
  )), '[]'::jsonb)
  INTO _blockers
  FROM public.find_root_blockers(_uid, 5);

  RETURN jsonb_build_object(
    'overall_mastery', COALESCE(_overall, 0),
    'subjects', _subjects,
    'strongest_subject', _strongest,
    'weakest_subject', _weakest,
    'root_blockers', _blockers
  );
END; $$;


--
-- Name: get_learning_timeline(integer, text, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_learning_timeline(_limit integer DEFAULT 60, _subject text DEFAULT NULL::text, _user_id uuid DEFAULT auth.uid()) RETURNS TABLE(at timestamp with time zone, kind text, title text, detail text, subject text)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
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


--
-- Name: get_performance_snapshot(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_performance_snapshot(_user_id uuid DEFAULT auth.uid()) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _res jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  WITH pyq AS (
    SELECT
      COALESCE(SUM(correct_count),0)::int AS c,
      COALESCE(SUM(wrong_count),0)::int   AS w,
      COALESCE(SUM(skipped_count),0)::int AS s,
      COALESCE(AVG(accuracy),0)::numeric  AS acc,
      COALESCE(AVG(avg_time_per_question),0)::numeric AS t,
      COALESCE(AVG(predicted_readiness),0)::numeric   AS readiness,
      COUNT(*)::int AS sessions
    FROM public.pyq_practice_sessions
    WHERE user_id = _uid AND status = 'submitted'
  ),
  quiz AS (
    SELECT
      COALESCE(SUM(correct_count),0)::int AS c,
      COALESCE(SUM(total_count),0)::int   AS t,
      COUNT(*)::int AS attempts
    FROM public.quiz_attempts WHERE user_id = _uid
  ),
  streak AS (
    SELECT current_streak, longest_streak
    FROM public.user_streaks WHERE user_id = _uid
  ),
  study_time AS (
    SELECT
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at::date = current_date),0)::int AS today,
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at >= now() - interval '7 days'),0)::int AS week,
      COALESCE(SUM(duration_seconds) FILTER (WHERE occurred_at >= now() - interval '30 days'),0)::int AS month
    FROM public.learning_events WHERE user_id = _uid
  ),
  mastery AS (
    SELECT
      COUNT(*) FILTER (WHERE status = 'mastered')::int AS mastered,
      COUNT(*) FILTER (WHERE status IN ('good','improving','practicing'))::int AS progressing,
      COUNT(*) FILTER (WHERE status IN ('weak','learning','needs_revision'))::int AS weak,
      COALESCE(AVG(mastery)*100, 0)::numeric AS avg_score,
      COUNT(*) FILTER (WHERE attempts > 0)::int AS active
    FROM public.user_concept_mastery WHERE user_id = _uid
  ),
  subj AS (
    SELECT COALESCE(jsonb_object_agg(subject, jsonb_build_object(
      'mastery', ROUND(m::numeric, 3),
      'concepts', n
    )), '{}'::jsonb) AS by_subject
    FROM (
      SELECT c.subject,
        AVG(COALESCE(ucm.mastery,0))::numeric AS m,
        COUNT(*)::int AS n
      FROM public.concepts c
      LEFT JOIN public.user_concept_mastery ucm
        ON ucm.concept_id = c.id AND ucm.user_id = _uid
      WHERE c.subject IS NOT NULL
      GROUP BY c.subject
    ) s
  )
  SELECT jsonb_build_object(
    'overall_accuracy', ROUND(GREATEST(
      pyq.acc,
      CASE WHEN quiz.t > 0 THEN quiz.c::numeric / quiz.t ELSE 0 END
    )::numeric, 3),
    'pyq', jsonb_build_object(
      'sessions', pyq.sessions,
      'correct', pyq.c, 'wrong', pyq.w, 'skipped', pyq.s,
      'accuracy', ROUND(pyq.acc, 3),
      'avg_time_per_question', ROUND(pyq.t, 1)
    ),
    'quiz', jsonb_build_object(
      'attempts', quiz.attempts, 'correct', quiz.c, 'total', quiz.t,
      'accuracy', CASE WHEN quiz.t > 0 THEN ROUND(quiz.c::numeric / quiz.t, 3) ELSE 0 END
    ),
    'exam_readiness', ROUND(pyq.readiness * 100, 1),
    'streak', jsonb_build_object(
      'current', COALESCE(streak.current_streak, 0),
      'longest', COALESCE(streak.longest_streak, 0)
    ),
    'study_time', jsonb_build_object(
      'today_minutes', ROUND(study_time.today / 60.0, 1),
      'week_minutes',  ROUND(study_time.week  / 60.0, 1),
      'month_minutes', ROUND(study_time.month / 60.0, 1)
    ),
    'mastery', jsonb_build_object(
      'mastered', mastery.mastered,
      'progressing', mastery.progressing,
      'weak', mastery.weak,
      'active_concepts', mastery.active,
      'avg_score', ROUND(mastery.avg_score, 1)
    ),
    'subjects', subj.by_subject
  ) INTO _res
  FROM pyq, quiz, streak, study_time, mastery, subj;

  RETURN COALESCE(_res, '{}'::jsonb);
END; $$;


--
-- Name: get_quiz_questions(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_quiz_questions(_quiz_id uuid) RETURNS TABLE(id uuid, quiz_id uuid, question text, options jsonb, explanation text, sort_order integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT q.id, q.quiz_id, q.question, q.options, q.explanation, q.sort_order
  FROM public.questions q
  WHERE q.quiz_id = _quiz_id
  ORDER BY q.sort_order;
$$;


--
-- Name: get_raman_next_best_action(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_raman_next_best_action(_user_id uuid DEFAULT auth.uid()) RETURNS jsonb
    LANGUAGE plpgsql STABLE
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _row RECORD;
  _action text;
  _to text;
  _label text;
  _why text;
  _days int;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  SELECT s.*, c.title, c.subject, c.chapter, c.slug
    INTO _row
    FROM public.raman_priority_scores s
    JOIN public.concepts c ON c.id = s.concept_id
   WHERE s.user_id = _uid
   ORDER BY s.score DESC, s.confidence DESC
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'ok', false,
      'reason', 'no_scores',
      'message', 'Complete a quiz or study session so Raman can plan your next step.'
    );
  END IF;

  _days := COALESCE(EXTRACT(DAY FROM now() - (_row.factors->>'last_practiced')::timestamptz), 30)::int;

  IF (_row.factors->>'mistakes')::int > 0 THEN
    _action := 'practice_mistakes';
    _to := '/mistake-book';
    _label := 'Practice mistakes in ' || COALESCE(_row.chapter, _row.title);
    _why := 'You have ' || (_row.factors->>'mistakes') || ' unresolved mistake' ||
            CASE WHEN (_row.factors->>'mistakes')::int = 1 THEN '' ELSE 's' END ||
            ' in this topic and your mastery is at ' ||
            ROUND(((_row.factors->>'mastery')::numeric) * 100)::text || '%.';
  ELSIF (_row.factors->>'mastery')::numeric < 0.5 THEN
    _action := 'study_notes';
    _to := '/study-hub/' || lower(replace(COALESCE(_row.chapter, _row.title), ' ', '%20'));
    _label := 'Study ' || COALESCE(_row.chapter, _row.title);
    _why := 'Mastery is only ' || ROUND(((_row.factors->>'mastery')::numeric) * 100)::text ||
            '% — building foundations here will unlock later topics.';
  ELSIF _days > 7 THEN
    _action := 'review_flashcards';
    _to := '/ai/smart-flashcards';
    _label := 'Review ' || COALESCE(_row.chapter, _row.title);
    _why := 'You haven''t revised this in ' || _days ||
            ' days — a short flashcard pass will stop it from decaying.';
  ELSIF (_row.factors->>'mastery')::numeric < 0.85 THEN
    _action := 'retry_quiz';
    _to := '/ai/quiz-studio';
    _label := 'Take a quiz on ' || COALESCE(_row.chapter, _row.title);
    _why := 'You''re close — a quiz at your current mastery of ' ||
            ROUND(((_row.factors->>'mastery')::numeric) * 100)::text || '% should push you toward mastered.';
  ELSE
    _action := 'advance';
    _to := '/study-hub';
    _label := 'Explore a new topic';
    _why := 'You''ve mastered your top-priority concept — time to advance.';
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'action', _action,
    'to', _to,
    'label', _label,
    'why', _why,
    'concept', jsonb_build_object(
      'id', _row.concept_id,
      'title', _row.title,
      'subject', _row.subject,
      'chapter', _row.chapter,
      'slug', _row.slug
    ),
    'score', _row.score,
    'confidence', _row.confidence,
    'factors', _row.factors
  );
END; $$;


--
-- Name: get_strong_topics(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_strong_topics(_user_id uuid DEFAULT auth.uid(), _limit integer DEFAULT 5) RETURNS TABLE(concept_id uuid, slug text, title text, subject text, chapter text, mastery numeric, status text, attempts integer)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  SELECT c.id, c.slug, c.title, c.subject, c.chapter,
         m.mastery, m.status, m.attempts
  FROM public.user_concept_mastery m
  JOIN public.concepts c ON c.id = m.concept_id
  WHERE m.user_id = COALESCE(_user_id, auth.uid())
    AND m.attempts >= 3
    AND COALESCE(m.mastery,0) >= 0.75
  ORDER BY m.mastery DESC, m.attempts DESC
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 5), 20));
$$;


--
-- Name: get_weak_topics(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.get_weak_topics(_user_id uuid DEFAULT auth.uid(), _limit integer DEFAULT 5) RETURNS TABLE(concept_id uuid, slug text, title text, subject text, chapter text, mastery numeric, status text, attempts integer, last_practiced_at timestamp with time zone)
    LANGUAGE sql STABLE
    SET search_path TO 'public'
    AS $$
  SELECT c.id, c.slug, c.title, c.subject, c.chapter,
         m.mastery, m.status, m.attempts, m.last_practiced_at
  FROM public.user_concept_mastery m
  JOIN public.concepts c ON c.id = m.concept_id
  WHERE m.user_id = COALESCE(_user_id, auth.uid())
    AND m.attempts > 0
    AND (m.status IN ('weak','learning','needs_revision') OR COALESCE(m.mastery,0) < 0.6)
  ORDER BY m.mastery ASC NULLS FIRST, m.last_practiced_at ASC NULLS FIRST
  LIMIT GREATEST(1, LEAST(COALESCE(_limit, 5), 20));
$$;


--
-- Name: handle_new_user(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.handle_new_user() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, avatar_url)
  VALUES (NEW.id, COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1)), NEW.raw_user_meta_data->>'avatar_url');
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'student');
  RETURN NEW;
END;
$$;


--
-- Name: has_fresh_step_up(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_fresh_step_up(_user_id uuid, _max_age_seconds integer DEFAULT 300) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.admin_step_up_verifications
    WHERE user_id = _user_id
      AND consumed_at IS NULL
      AND verified_at > now() - make_interval(secs => _max_age_seconds)
      AND expires_at > now()
  );
$$;


--
-- Name: has_role(uuid, public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.has_role(_user_id uuid, _role public.app_role) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;


--
-- Name: heartbeat_ingestion_job(uuid, uuid, integer, text, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.heartbeat_ingestion_job(_job_id uuid, _lease_token uuid, _percentage integer DEFAULT NULL::integer, _stage_label text DEFAULT NULL::text, _estimated_remaining_secs integer DEFAULT NULL::integer) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _cancelled boolean;
BEGIN
  UPDATE public.content_ingestion_jobs
     SET last_heartbeat        = now(),
         status                = CASE WHEN status = 'leased' THEN 'running' ELSE status END,
         progress_percentage   = COALESCE(_percentage, progress_percentage),
         current_stage_label   = COALESCE(_stage_label, current_stage_label),
         estimated_remaining_secs = COALESCE(_estimated_remaining_secs, estimated_remaining_secs),
         updated_at            = now()
   WHERE id = _job_id
     AND lease_token = _lease_token
  RETURNING cancel_requested INTO _cancelled;
  RETURN COALESCE(NOT _cancelled, false);
END $$;


--
-- Name: highest_role(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.highest_role(_user_id uuid) RETURNS public.app_role
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT role FROM public.user_roles
  WHERE user_id = _user_id
  ORDER BY public.role_rank(role) DESC
  LIMIT 1
$$;


--
-- Name: ingest_pyq_session_mastery(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.ingest_pyq_session_mastery(_session_id uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid;
  _rows int := 0;
BEGIN
  SELECT user_id INTO _uid FROM public.pyq_practice_sessions WHERE id = _session_id;
  IF _uid IS NULL THEN RETURN 0; END IF;

  WITH sess AS (
    SELECT a.is_correct, a.is_skipped, a.time_taken_seconds,
           q.topic, q.chapter, q.subject
    FROM public.pyq_session_attempts a
    JOIN public.pyq_questions q ON q.id = a.question_id
    WHERE a.session_id = _session_id
  ),
  matched AS (
    SELECT c.id AS concept_id,
      COUNT(*) FILTER (WHERE NOT s.is_skipped)::int AS attempts,
      COUNT(*) FILTER (WHERE s.is_correct)::int AS correct,
      AVG(NULLIF(s.time_taken_seconds, 0)) AS avg_time
    FROM sess s
    JOIN public.concepts c ON
         (s.topic   IS NOT NULL AND LOWER(c.title)   = LOWER(s.topic))
      OR (s.chapter IS NOT NULL AND LOWER(c.chapter) = LOWER(s.chapter))
    GROUP BY c.id
    HAVING COUNT(*) FILTER (WHERE NOT s.is_skipped) > 0
  )
  INSERT INTO public.user_concept_mastery AS ucm
    (user_id, concept_id, mastery, status, attempts, correct,
     recent_accuracy, recent_attempts, avg_time_seconds,
     last_practiced_at, updated_at)
  SELECT
    _uid, m.concept_id,
    LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
    public.derive_mastery_status(
      LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
      m.attempts,
      LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
      0
    ),
    m.attempts, m.correct,
    LEAST(1, GREATEST(0, m.correct::numeric / NULLIF(m.attempts, 0))),
    m.attempts, m.avg_time,
    now(), now()
  FROM matched m
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    attempts         = ucm.attempts + EXCLUDED.attempts,
    correct          = ucm.correct + EXCLUDED.correct,
    mastery          = LEAST(1, GREATEST(0,
                         (ucm.correct + EXCLUDED.correct)::numeric
                         / NULLIF(ucm.attempts + EXCLUDED.attempts, 0))),
    recent_accuracy  = EXCLUDED.recent_accuracy,
    recent_attempts  = EXCLUDED.recent_attempts,
    avg_time_seconds = COALESCE(
      (COALESCE(ucm.avg_time_seconds, EXCLUDED.avg_time_seconds) + EXCLUDED.avg_time_seconds) / 2,
      EXCLUDED.avg_time_seconds
    ),
    status           = public.derive_mastery_status(
                         LEAST(1, GREATEST(0,
                           (ucm.correct + EXCLUDED.correct)::numeric
                           / NULLIF(ucm.attempts + EXCLUDED.attempts, 0))),
                         ucm.attempts + EXCLUDED.attempts,
                         EXCLUDED.recent_accuracy,
                         0
                       ),
    last_practiced_at = now(),
    updated_at        = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $$;


--
-- Name: is_admin_or_higher(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.is_admin_or_higher(_user_id uuid) RETURNS boolean
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('admin','super_admin')
  );
$$;


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: agent_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.agent_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    workflow text NOT NULL,
    title text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    current_step text,
    current_step_index integer DEFAULT 0 NOT NULL,
    total_steps integer DEFAULT 1 NOT NULL,
    progress numeric DEFAULT 0 NOT NULL,
    input jsonb DEFAULT '{}'::jsonb NOT NULL,
    state jsonb DEFAULT '{}'::jsonb NOT NULL,
    output jsonb,
    output_link text,
    error jsonb,
    retry_count integer DEFAULT 0 NOT NULL,
    max_retries integer DEFAULT 3 NOT NULL,
    priority integer DEFAULT 0 NOT NULL,
    lease_owner text,
    lease_expires_at timestamp with time zone,
    scheduled_for timestamp with time zone DEFAULT now() NOT NULL,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    eta timestamp with time zone,
    duration_ms integer,
    tokens_used integer DEFAULT 0 NOT NULL,
    metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT agent_jobs_status_check CHECK ((status = ANY (ARRAY['queued'::text, 'running'::text, 'paused'::text, 'completed'::text, 'failed'::text, 'cancelled'::text, 'awaiting_user'::text])))
);


--
-- Name: lease_agent_jobs(text, integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lease_agent_jobs(_owner text, _limit integer, _lease_seconds integer DEFAULT 120) RETURNS SETOF public.agent_jobs
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  RETURN QUERY
  WITH cte AS (
    SELECT id FROM public.agent_jobs
    WHERE scheduled_for <= now()
      AND (
        status = 'queued'
        OR (status = 'running' AND (lease_expires_at IS NULL OR lease_expires_at < now()))
      )
    ORDER BY priority DESC, scheduled_for ASC
    LIMIT _limit
    FOR UPDATE SKIP LOCKED
  )
  UPDATE public.agent_jobs j
  SET status = 'running',
      lease_owner = _owner,
      lease_expires_at = now() + make_interval(secs => _lease_seconds),
      started_at = COALESCE(j.started_at, now())
  FROM cte
  WHERE j.id = cte.id
  RETURNING j.*;
END; $$;


--
-- Name: content_ingestion_jobs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_ingestion_jobs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    stage text NOT NULL,
    status text DEFAULT 'queued'::text NOT NULL,
    priority integer DEFAULT 100 NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    max_attempts integer DEFAULT 3 NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    result jsonb,
    last_error text,
    scheduled_at timestamp with time zone DEFAULT now() NOT NULL,
    leased_at timestamp with time zone,
    lease_token uuid,
    started_at timestamp with time zone,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    progress_percentage integer DEFAULT 0 NOT NULL,
    current_stage_label text,
    estimated_remaining_secs integer,
    last_heartbeat timestamp with time zone,
    cancel_requested boolean DEFAULT false NOT NULL,
    cancelled_at timestamp with time zone,
    failure_category text,
    failure_meta jsonb,
    queue_wait_ms integer,
    execution_ms integer,
    heartbeat_latency_ms integer,
    CONSTRAINT jobs_stage_chk CHECK ((stage = ANY (ARRAY['parse'::text, 'extract'::text, 'embed'::text, 'enrich'::text, 'index'::text, 'pyq_extract'::text]))),
    CONSTRAINT jobs_status_chk CHECK ((status = ANY (ARRAY['queued'::text, 'leased'::text, 'running'::text, 'succeeded'::text, 'failed'::text, 'cancelled'::text])))
);


--
-- Name: lease_ingestion_jobs(integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.lease_ingestion_jobs(_limit integer DEFAULT 3, _lease_seconds integer DEFAULT 300) RETURNS SETOF public.content_ingestion_jobs
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _token uuid := gen_random_uuid();
BEGIN
  RETURN QUERY
  WITH picked AS (
    SELECT id FROM public.content_ingestion_jobs
     WHERE cancel_requested = false
       AND (
         (status = 'queued' AND scheduled_at <= now())
         OR (
           status IN ('leased','running','retrying')
           AND COALESCE(last_heartbeat, leased_at) < now() - make_interval(secs => _lease_seconds)
         )
       )
     ORDER BY priority ASC, scheduled_at ASC
     LIMIT GREATEST(1, LEAST(_limit, 20))
     FOR UPDATE SKIP LOCKED
  )
  UPDATE public.content_ingestion_jobs j
     SET status         = 'leased',
         leased_at      = now(),
         lease_token    = _token,
         attempts       = j.attempts + 1,
         last_heartbeat = now(),
         updated_at     = now()
    FROM picked
   WHERE j.id = picked.id
  RETURNING j.*;
END $$;


--
-- Name: level_for_xp(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.level_for_xp(_xp integer) RETURNS integer
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT GREATEST(1, 1 + FLOOR(SQRT(GREATEST(_xp, 0)::numeric / 100))::int);
$$;


--
-- Name: match_content_items(public.vector, integer, text, text, text[]); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.match_content_items(query_embedding public.vector, match_count integer DEFAULT 8, filter_exam text DEFAULT NULL::text, filter_subject text DEFAULT NULL::text, filter_kinds text[] DEFAULT NULL::text[]) RETURNS TABLE(id uuid, document_id uuid, kind text, title text, body text, data jsonb, page_start integer, page_end integer, language text, similarity double precision, document_title text, document_exam text, document_subject text, document_chapter text)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    i.id,
    i.document_id,
    i.kind,
    i.title,
    i.body,
    i.data,
    i.page_start,
    i.page_end,
    i.language,
    1 - (i.embedding <=> query_embedding) AS similarity,
    d.title AS document_title,
    d.exam AS document_exam,
    d.subject AS document_subject,
    d.chapter AS document_chapter
  FROM public.content_extracted_items i
  JOIN public.content_documents d ON d.id = i.document_id
  WHERE i.approved = true
    AND i.embedding IS NOT NULL
    AND d.review_status = 'published'
    AND d.status = 'ready'
    AND (filter_exam IS NULL OR d.exam = filter_exam)
    AND (filter_subject IS NULL OR d.subject = filter_subject)
    AND (filter_kinds IS NULL OR i.kind = ANY(filter_kinds))
  ORDER BY i.embedding <=> query_embedding
  LIMIT LEAST(GREATEST(match_count, 1), 50);
$$;


--
-- Name: match_pdf_chunks(public.vector, uuid, uuid, integer, text[], integer, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer DEFAULT 8, _kinds text[] DEFAULT NULL::text[], _min_page integer DEFAULT NULL::integer, _max_page integer DEFAULT NULL::integer) RETURNS TABLE(id uuid, chunk_index integer, page integer, page_end integer, chapter_title text, heading text, kind text, text text, similarity double precision)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT
    c.id, c.chunk_index, c.page, c.page_end,
    c.chapter_title, c.heading, c.kind, c.text,
    1 - (c.embedding <=> _query_embedding) AS similarity
  FROM public.pdf_chunks c
  WHERE c.document_id = _document_id
    AND c.user_id     = _user_id
    AND c.embedding IS NOT NULL
    AND (_kinds    IS NULL OR c.kind = ANY(_kinds))
    AND (_min_page IS NULL OR c.page >= _min_page)
    AND (_max_page IS NULL OR c.page <= _max_page)
  ORDER BY c.embedding <=> _query_embedding
  LIMIT GREATEST(1, LEAST(_match_count, 40));
$$;


--
-- Name: on_learning_event(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.on_learning_event() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  INSERT INTO public.learner_stats (user_id, events_seen, last_event_at)
  VALUES (NEW.user_id, 1, NEW.occurred_at)
  ON CONFLICT (user_id) DO UPDATE
    SET events_seen = public.learner_stats.events_seen + 1,
        last_event_at = GREATEST(
          COALESCE(public.learner_stats.last_event_at, NEW.occurred_at),
          NEW.occurred_at
        ),
        updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: on_quiz_attempt_capture_mistakes(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.on_quiz_attempt_capture_mistakes() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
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


--
-- Name: on_quiz_attempt_gamify(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.on_quiz_attempt_gamify() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _xp INT; _perfect_bonus INT := 0; _attempts INT;
  _today DATE := (now() AT TIME ZONE 'UTC')::date;
  _dc RECORD; _new_progress INT; _was_complete BOOLEAN; _now_complete BOOLEAN;
  _ach RECORD; _badge RECORD; _streak INT;
BEGIN
  _xp := COALESCE(NEW.correct_count, 0) * 10 + 5;
  IF NEW.total_count > 0 AND NEW.correct_count = NEW.total_count THEN _perfect_bonus := 50; END IF;
  PERFORM public.award_xp(NEW.user_id, _xp + _perfect_bonus, 'quiz_completed',
    jsonb_build_object('quiz_id', NEW.quiz_id, 'correct', NEW.correct_count, 'total', NEW.total_count, 'perfect_bonus', _perfect_bonus));

  PERFORM public.update_streak(NEW.user_id);
  SELECT current_streak INTO _streak FROM public.user_streaks WHERE user_id = NEW.user_id;

  -- Daily challenges
  FOR _dc IN
    SELECT * FROM public.daily_challenges
     WHERE challenge_date = _today AND challenge_type IN ('quiz','any')
  LOOP
    SELECT (completed_at IS NOT NULL) INTO _was_complete
      FROM public.user_daily_challenges WHERE user_id = NEW.user_id AND challenge_id = _dc.id;
    _was_complete := COALESCE(_was_complete, false);
    INSERT INTO public.user_daily_challenges (user_id, challenge_id, progress, completed_at)
    VALUES (NEW.user_id, _dc.id, LEAST(1, _dc.target_value),
            CASE WHEN 1 >= _dc.target_value THEN now() ELSE NULL END)
    ON CONFLICT (user_id, challenge_id) DO UPDATE
      SET progress = LEAST(_dc.target_value, public.user_daily_challenges.progress + 1),
          completed_at = CASE
            WHEN public.user_daily_challenges.completed_at IS NOT NULL THEN public.user_daily_challenges.completed_at
            WHEN public.user_daily_challenges.progress + 1 >= _dc.target_value THEN now()
            ELSE NULL END,
          updated_at = now();
    SELECT (completed_at IS NOT NULL), progress INTO _now_complete, _new_progress
      FROM public.user_daily_challenges WHERE user_id = NEW.user_id AND challenge_id = _dc.id;
    IF _now_complete AND NOT _was_complete THEN
      PERFORM public.award_xp(NEW.user_id, _dc.xp_reward, 'daily_challenge',
        jsonb_build_object('challenge_id', _dc.id, 'title', _dc.title));
    END IF;
  END LOOP;

  -- Achievements: quizzes_X
  SELECT COUNT(*) INTO _attempts FROM public.quiz_attempts WHERE user_id = NEW.user_id;
  FOR _ach IN SELECT * FROM public.achievements WHERE slug LIKE 'quizzes_%' LOOP
    SELECT (completed_at IS NOT NULL) INTO _was_complete
      FROM public.user_achievements WHERE user_id = NEW.user_id AND achievement_id = _ach.id;
    _was_complete := COALESCE(_was_complete, false);
    INSERT INTO public.user_achievements (user_id, achievement_id, progress, completed_at)
    VALUES (NEW.user_id, _ach.id, LEAST(_attempts, _ach.target_value),
            CASE WHEN _attempts >= _ach.target_value THEN now() ELSE NULL END)
    ON CONFLICT (user_id, achievement_id) DO UPDATE
      SET progress = LEAST(_ach.target_value, _attempts),
          completed_at = CASE
            WHEN public.user_achievements.completed_at IS NOT NULL THEN public.user_achievements.completed_at
            WHEN _attempts >= _ach.target_value THEN now()
            ELSE NULL END,
          updated_at = now();
    IF NOT _was_complete AND _attempts >= _ach.target_value THEN
      PERFORM public.award_xp(NEW.user_id, _ach.xp_reward, 'achievement',
        jsonb_build_object('achievement_id', _ach.id, 'slug', _ach.slug));
    END IF;
  END LOOP;

  -- Badges
  FOR _badge IN
    SELECT * FROM public.badges
     WHERE slug IN ('first-quiz','quiz-rookie','quiz-pro','quiz-master','perfect-score','streak-3','streak-7','streak-30')
  LOOP
    IF (_badge.slug = 'first-quiz' AND _attempts >= 1)
       OR (_badge.slug = 'quiz-rookie' AND _attempts >= 5)
       OR (_badge.slug = 'quiz-pro' AND _attempts >= 25)
       OR (_badge.slug = 'quiz-master' AND _attempts >= 100)
       OR (_badge.slug = 'perfect-score' AND _perfect_bonus > 0)
       OR (_badge.slug = 'streak-3' AND COALESCE(_streak,0) >= 3)
       OR (_badge.slug = 'streak-7' AND COALESCE(_streak,0) >= 7)
       OR (_badge.slug = 'streak-30' AND COALESCE(_streak,0) >= 30)
    THEN
      INSERT INTO public.user_badges (user_id, badge_id)
      VALUES (NEW.user_id, _badge.id) ON CONFLICT DO NOTHING;
      IF FOUND AND _badge.xp_reward > 0 THEN
        PERFORM public.award_xp(NEW.user_id, _badge.xp_reward, 'badge_unlocked',
          jsonb_build_object('badge_id', _badge.id, 'slug', _badge.slug));
      END IF;
    END IF;
  END LOOP;

  RETURN NEW;
END;
$$;


--
-- Name: prevent_last_super_admin_removal(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.prevent_last_super_admin_removal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF OLD.role = 'super_admin' AND public.count_super_admins() <= 1 THEN
    RAISE EXCEPTION 'Cannot revoke the final Super Admin. At least one Super Admin must always exist.'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN OLD;
END;
$$;


--
-- Name: promote_exam_intelligence(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.promote_exam_intelligence(_intelligence_id uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: promote_extracted_pyq(uuid, uuid, uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid DEFAULT NULL::uuid, _paper_id_override uuid DEFAULT NULL::uuid) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: pyq_search_similar(public.vector, uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pyq_search_similar(_query_embedding public.vector, _exam_id uuid DEFAULT NULL::uuid, _limit integer DEFAULT 10) RETURNS TABLE(question_id uuid, similarity double precision)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: pyq_unembedded_batch(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.pyq_unembedded_batch(_limit integer DEFAULT 50) RETURNS TABLE(id uuid, stem text, options jsonb)
    LANGUAGE sql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT q.id, q.stem, q.options
  FROM public.pyq_questions q
  LEFT JOIN public.pyq_embeddings e ON e.question_id = q.id
  WHERE e.question_id IS NULL
  ORDER BY q.created_at DESC
  LIMIT GREATEST(_limit, 1);
$$;


--
-- Name: quest_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.quest_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: raman_touch_conversation(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.raman_touch_conversation() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
begin
  update public.raman_conversations
     set last_message_at = new.created_at, updated_at = now()
   where id = new.conversation_id;
  return new;
end $$;


--
-- Name: recompute_user_mastery(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.recompute_user_mastery(_user_id uuid DEFAULT auth.uid()) RETURNS integer
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
DECLARE _uid uuid := COALESCE(_user_id, auth.uid()); _rows int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  WITH quiz_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(qa.correct_count)::numeric AS correct,
      SUM(GREATEST(qa.total_count,1))::numeric AS total,
      MAX(qa.created_at) AS last_at
    FROM public.concepts c
    JOIN public.quiz_attempts qa ON qa.user_id = _uid
    JOIN public.quizzes q ON q.id = qa.quiz_id
    WHERE LOWER(COALESCE(q.title,''))       LIKE '%' || LOWER(c.title) || '%'
       OR LOWER(COALESCE(q.description,'')) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  flash_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(CASE WHEN r.last_rating IN ('good','easy') OR r.correct_count > r.incorrect_count THEN 1 ELSE 0 END)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(r.updated_at) AS last_at
    FROM public.concepts c
    JOIN public.ai_flashcards f ON f.user_id = _uid
      AND (LOWER(f.front) LIKE '%' || LOWER(c.title) || '%'
           OR LOWER(COALESCE(f.back,'')) LIKE '%' || LOWER(c.title) || '%')
    JOIN public.ai_flashcard_reviews r ON r.card_id = f.id AND r.user_id = _uid
    GROUP BY c.id
  ),
  event_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(COALESCE(e.accuracy, e.completion_percentage/100.0, 0.5))::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(e.occurred_at) AS last_at
    FROM public.concepts c
    JOIN public.learning_events e ON e.user_id = _uid
      AND (LOWER(COALESCE(e.topic,''))    LIKE '%' || LOWER(c.title) || '%'
        OR LOWER(COALESCE(e.subtopic,'')) LIKE '%' || LOWER(c.title) || '%')
    GROUP BY c.id
  ),
  notes_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      (COUNT(*) * 0.65)::numeric AS correct,  -- engagement, mild positive
      COUNT(*)::numeric AS total,
      MAX(n.updated_at) AS last_at
    FROM public.concepts c
    JOIN public.ai_notes n ON n.user_id = _uid
      AND (LOWER(n.title) LIKE '%' || LOWER(c.title) || '%'
        OR LOWER(COALESCE(n.topic,'')) LIKE '%' || LOWER(c.title) || '%')
    GROUP BY c.id
  ),
  plan_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(CASE WHEN i.completed THEN 1 ELSE 0 END)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(i.created_at) AS last_at
    FROM public.concepts c
    JOIN public.study_plan_items i ON i.user_id = _uid
      AND LOWER(i.title) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  nova_signal AS (
    SELECT c.id AS concept_id,
      COUNT(*)::int AS attempts,
      (COUNT(*) * 0.55)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(m.created_at) AS last_at
    FROM public.concepts c
    JOIN public.nova_messages m ON m.user_id = _uid
      AND LOWER(m.content) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  merged AS (
    SELECT concept_id,
      SUM(attempts)::int AS attempts,
      SUM(correct)       AS correct,
      SUM(total)         AS total,
      MAX(last_at)       AS last_at
    FROM (
      SELECT * FROM quiz_signal
      UNION ALL SELECT * FROM flash_signal
      UNION ALL SELECT * FROM event_signal
      UNION ALL SELECT * FROM notes_signal
      UNION ALL SELECT * FROM plan_signal
      UNION ALL SELECT * FROM nova_signal
    ) s
    GROUP BY concept_id
  )
  INSERT INTO public.user_concept_mastery (user_id, concept_id, mastery, status, attempts, correct, last_practiced_at, updated_at)
  SELECT
    _uid, m.concept_id,
    LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))),
    public.derive_mastery_status(LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))), m.attempts),
    m.attempts,
    LEAST(m.attempts, GREATEST(0, m.correct::int)),
    m.last_at, now()
  FROM merged m
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    mastery = EXCLUDED.mastery, status = EXCLUDED.status,
    attempts = EXCLUDED.attempts, correct = EXCLUDED.correct,
    last_practiced_at = EXCLUDED.last_practiced_at, updated_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END; $$;


--
-- Name: record_step_up(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.record_step_up(_method text) RETURNS TABLE(id uuid, expires_at timestamp with time zone)
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid UUID := auth.uid();
  _id UUID;
  _expires TIMESTAMPTZ;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  IF _method NOT IN ('password','totp','mfa') THEN
    RAISE EXCEPTION 'Invalid step-up method: %', _method;
  END IF;
  IF NOT public.is_admin_or_higher(_uid) THEN
    RAISE EXCEPTION 'Forbidden: admin role required';
  END IF;
  INSERT INTO public.admin_step_up_verifications (user_id, method)
    VALUES (_uid, _method)
    RETURNING admin_step_up_verifications.id, admin_step_up_verifications.expires_at
    INTO _id, _expires;
  id := _id;
  expires_at := _expires;
  RETURN NEXT;
END;
$$;


--
-- Name: referrals_touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.referrals_touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


--
-- Name: refresh_pyq_concept_weights(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.refresh_pyq_concept_weights(_exam_id uuid DEFAULT NULL::uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: refresh_pyq_yearly_stats(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.refresh_pyq_yearly_stats(_exam_id uuid DEFAULT NULL::uuid) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: role_audit_compute_hash(text, timestamp with time zone, uuid, uuid, text, text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public', 'extensions'
    AS $$
  SELECT encode(
    extensions.digest(
      convert_to(
        COALESCE(_prev,'') || '|' ||
        COALESCE(to_char(_ts AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'') || '|' ||
        COALESCE(_actor::text,'') || '|' ||
        COALESCE(_target::text,'') || '|' ||
        COALESCE(_action,'') || '|' ||
        COALESCE(_role,'') || '|' ||
        COALESCE(_prev_role,'') || '|' ||
        COALESCE(_reason,''),
        'UTF8'
      ),
      'sha256'
    ),
    'hex'
  );
$$;


--
-- Name: role_audit_log_readonly(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.role_audit_log_readonly() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  RAISE EXCEPTION 'role_audit_log is immutable';
END;
$$;


--
-- Name: role_audit_log_seal(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.role_audit_log_seal() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _prev text;
BEGIN
  SELECT entry_hash INTO _prev
    FROM public.role_audit_log
   ORDER BY chain_seq DESC NULLS LAST, created_at DESC
   LIMIT 1;
  NEW.previous_hash := _prev;
  NEW.entry_hash := public.role_audit_compute_hash(
    _prev, NEW.created_at, NEW.actor_id, NEW.target_id,
    NEW.action, NEW.role::text, NEW.previous_role::text, NEW.reason
  );
  RETURN NEW;
END;
$$;


--
-- Name: role_audit_verify_chain(integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.role_audit_verify_chain(_limit integer DEFAULT 500) RETURNS TABLE(id uuid, ok boolean, expected text, actual text, chain_seq bigint)
    LANGUAGE plpgsql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE _prev text := NULL; _r record;
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'super_admin')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  FOR _r IN
    SELECT * FROM public.role_audit_log
    ORDER BY chain_seq ASC NULLS LAST, created_at ASC
    LIMIT GREATEST(_limit,1)
  LOOP
    expected := public.role_audit_compute_hash(
      _prev, _r.created_at, _r.actor_id, _r.target_id,
      _r.action, _r.role::text, _r.previous_role::text, _r.reason
    );
    actual := _r.entry_hash;
    id := _r.id;
    ok := (expected = actual);
    chain_seq := _r.chain_seq;
    RETURN NEXT;
    _prev := _r.entry_hash;
  END LOOP;
END;
$$;


--
-- Name: role_rank(public.app_role); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.role_rank(_role public.app_role) RETURNS integer
    LANGUAGE sql IMMUTABLE
    AS $$
  SELECT CASE _role::text
    WHEN 'super_admin' THEN 100
    WHEN 'admin'       THEN 90
    WHEN 'moderator'   THEN 60
    WHEN 'editor'      THEN 40
    WHEN 'support'     THEN 30
    WHEN 'student'     THEN 10
    ELSE 0
  END
$$;


--
-- Name: rollback_exam_intelligence(uuid, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.rollback_exam_intelligence(_exam_id uuid, _target_version integer) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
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


--
-- Name: set_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.set_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: slugify(text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.slugify(input text) RETURNS text
    LANGUAGE sql IMMUTABLE
    SET search_path TO 'public'
    AS $$
  SELECT trim(both '-' FROM regexp_replace(lower(coalesce(input, '')), '[^a-z0-9]+', '-', 'g'));
$$;


--
-- Name: snapshot_mock_blueprint_version(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.snapshot_mock_blueprint_version() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.version > OLD.version THEN
    INSERT INTO public.mock_blueprint_versions
      (blueprint_id, user_id, version, status, schema, metadata,
       raman_insights, validation_score, ai_confidence, change_summary)
    VALUES
      (NEW.id, NEW.user_id, NEW.version, NEW.status, NEW.schema, NEW.metadata,
       NEW.raman_insights, NEW.validation_score, NEW.ai_confidence,
       COALESCE(NEW.metadata->>'change_summary', 'Autosaved'));
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: submit_quiz_attempt(uuid, jsonb, integer); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer DEFAULT 0) RETURNS jsonb
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _uid uuid := auth.uid();
  _quiz RECORD;
  _q RECORD;
  _correct int := 0;
  _total int := 0;
  _score numeric := 0;
  _picked int;
  _attempt_id uuid;
  _correct_map jsonb := '{}'::jsonb;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;
  SELECT * INTO _quiz FROM public.quizzes WHERE id = _quiz_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Quiz not found'; END IF;

  FOR _q IN SELECT id, correct_index FROM public.questions WHERE quiz_id = _quiz_id LOOP
    _total := _total + 1;
    _correct_map := _correct_map || jsonb_build_object(_q.id::text, _q.correct_index);
    BEGIN
      _picked := NULLIF((_answers ->> _q.id::text), '')::int;
    EXCEPTION WHEN OTHERS THEN _picked := NULL;
    END;
    IF _picked IS NULL THEN
      CONTINUE;
    ELSIF _picked = _q.correct_index THEN
      _correct := _correct + 1;
      _score := _score + COALESCE(_quiz.marks_per_question, 1);
    ELSE
      _score := _score - COALESCE(_quiz.negative_marking, 0);
    END IF;
  END LOOP;

  INSERT INTO public.quiz_attempts (user_id, quiz_id, score, correct_count, total_count, duration_seconds, answers)
  VALUES (_uid, _quiz_id, _score, _correct, _total, GREATEST(0, COALESCE(_duration_seconds, 0)), COALESCE(_answers, '{}'::jsonb))
  RETURNING id INTO _attempt_id;

  RETURN jsonb_build_object(
    'attempt_id', _attempt_id,
    'score', _score,
    'correct_count', _correct,
    'total_count', _total,
    'correct_answers', _correct_map
  );
END;
$$;


--
-- Name: sync_profile_communities(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_profile_communities() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_cid uuid;
BEGIN
  IF NEW.institution_name IS NOT NULL THEN
    v_cid := public.upsert_community(coalesce(NEW.institution_kind, 'institute'), NEW.institution_name);
    IF v_cid IS NOT NULL THEN
      INSERT INTO public.community_memberships(user_id, community_id) VALUES (NEW.id, v_cid)
        ON CONFLICT (user_id, community_id) DO NOTHING;
    END IF;
  END IF;
  IF NEW.city IS NOT NULL THEN
    v_cid := public.upsert_community('city', NEW.city);
    IF v_cid IS NOT NULL THEN
      INSERT INTO public.community_memberships(user_id, community_id) VALUES (NEW.id, v_cid)
        ON CONFLICT (user_id, community_id) DO NOTHING;
    END IF;
  END IF;
  IF NEW.state IS NOT NULL THEN
    v_cid := public.upsert_community('state', NEW.state);
    IF v_cid IS NOT NULL THEN
      INSERT INTO public.community_memberships(user_id, community_id) VALUES (NEW.id, v_cid)
        ON CONFLICT (user_id, community_id) DO NOTHING;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;


--
-- Name: tg_ai_notes_touch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_ai_notes_touch() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$;


--
-- Name: tg_extracted_pyq_default_status(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_extracted_pyq_default_status() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.kind = 'pyq' AND NEW.promotion_status IS NULL THEN
    NEW.promotion_status := 'pending';
  END IF;
  RETURN NEW;
END $$;


--
-- Name: tg_learning_assets_touch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_learning_assets_touch() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END; $$;


--
-- Name: tg_pyq_session_intelligence(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.tg_pyq_session_intelligence() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
BEGIN
  IF NEW.status = 'submitted' AND (OLD.status IS DISTINCT FROM 'submitted') THEN
    PERFORM public.ingest_pyq_session_mastery(NEW.id);
    PERFORM public.update_streak(NEW.user_id);
  END IF;
  RETURN NEW;
END; $$;


--
-- Name: touch_updated_at(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.touch_updated_at() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$;


--
-- Name: update_streak(uuid); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_streak(_user_id uuid) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE
  _today DATE := (now() AT TIME ZONE 'UTC')::date;
  _last DATE; _current INT; _longest INT;
BEGIN
  SELECT last_active_date, current_streak, longest_streak
    INTO _last, _current, _longest
    FROM public.user_streaks WHERE user_id = _user_id;
  IF _last IS NULL THEN
    INSERT INTO public.user_streaks (user_id, current_streak, longest_streak, last_active_date)
    VALUES (_user_id, 1, 1, _today)
    ON CONFLICT (user_id) DO UPDATE
      SET current_streak = 1, longest_streak = GREATEST(public.user_streaks.longest_streak, 1),
          last_active_date = _today, updated_at = now();
    RETURN;
  END IF;
  IF _last = _today THEN RETURN; END IF;
  IF _last = _today - INTERVAL '1 day' THEN _current := _current + 1; ELSE _current := 1; END IF;
  _longest := GREATEST(_longest, _current);
  UPDATE public.user_streaks
     SET current_streak = _current, longest_streak = _longest,
         last_active_date = _today, updated_at = now()
   WHERE user_id = _user_id;
END;
$$;


--
-- Name: update_updated_at_column(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.update_updated_at_column() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: upsert_community(text, text, text); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.upsert_community(_kind text, _name text, _country text DEFAULT NULL::text) RETURNS uuid
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
DECLARE v_slug text; v_id uuid;
BEGIN
  IF _name IS NULL OR length(trim(_name)) = 0 THEN RETURN NULL; END IF;
  v_slug := public.slugify(_kind || '-' || _name);
  INSERT INTO public.communities(kind, name, slug, country)
    VALUES (_kind, _name, v_slug, _country)
    ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name
    RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;


--
-- Name: user_kv_store_touch(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.user_kv_store_touch() RETURNS trigger
    LANGUAGE plpgsql
    SET search_path TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


--
-- Name: weekly_leaderboard(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.weekly_leaderboard() RETURNS TABLE(user_id uuid, full_name text, avatar_url text, weekly_xp integer, events integer)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path TO 'public'
    AS $$
  SELECT e.user_id,
         COALESCE(p.full_name, 'Learner'::text) AS full_name,
         p.avatar_url,
         sum(e.amount)::int AS weekly_xp,
         count(*)::int AS events
  FROM public.xp_events e
  LEFT JOIN public.profiles p ON p.id = e.user_id
  WHERE e.created_at >= (now() - interval '7 days') AND e.amount > 0
  GROUP BY e.user_id, p.full_name, p.avatar_url
  ORDER BY weekly_xp DESC;
$$;


--
-- Name: achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    target_value integer DEFAULT 1 NOT NULL,
    xp_reward integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_feature_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_feature_flags (
    key text NOT NULL,
    enabled boolean DEFAULT false NOT NULL,
    description text,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_impersonation_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_impersonation_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid NOT NULL,
    target_id uuid NOT NULL,
    reason text,
    ip text,
    user_agent text,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone
);


--
-- Name: admin_invitations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_invitations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    email text NOT NULL,
    role public.app_role NOT NULL,
    invited_by uuid,
    token text NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '14 days'::interval) NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    accepted_at timestamp with time zone,
    accepted_by uuid,
    CONSTRAINT admin_invitations_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'accepted'::text, 'revoked'::text, 'expired'::text])))
);


--
-- Name: admin_known_devices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_known_devices (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    fingerprint_hash text NOT NULL,
    user_agent_summary text,
    ip_hint text,
    first_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_mfa_status; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_mfa_status (
    user_id uuid NOT NULL,
    enrolled boolean DEFAULT false NOT NULL,
    factor_count integer DEFAULT 0 NOT NULL,
    first_enrolled_at timestamp with time zone,
    last_verified_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: admin_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    channel text DEFAULT 'both'::text NOT NULL,
    category text NOT NULL,
    subject text NOT NULL,
    body text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    read_at timestamp with time zone,
    email_status text DEFAULT 'pending'::text,
    email_dispatched_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_notifications_category_check CHECK ((category = ANY (ARRAY['role_change'::text, 'super_admin_promoted'::text, 'new_login'::text, 'new_device'::text, 'session_revoked'::text, 'password_reset_forced'::text, 'mfa_enrolled'::text, 'mfa_removed'::text]))),
    CONSTRAINT admin_notifications_channel_check CHECK ((channel = ANY (ARRAY['in_app'::text, 'email'::text, 'both'::text]))),
    CONSTRAINT admin_notifications_email_status_check CHECK ((email_status = ANY (ARRAY['pending'::text, 'sent'::text, 'skipped'::text, 'failed'::text])))
);


--
-- Name: admin_security_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_security_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    actor_email text,
    event_type text NOT NULL,
    capability text,
    ip text,
    user_agent text,
    detail jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_security_events_event_type_check CHECK ((event_type = ANY (ARRAY['auth_failed'::text, 'forbidden'::text, 'invitation_abuse'::text, 'invitation_expired'::text, 'suspicious_ip'::text, 'role_escalation_attempt'::text, 'permission_denied'::text, 'impersonation_start'::text, 'impersonation_end'::text])))
);


--
-- Name: admin_session_revocations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_session_revocations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid NOT NULL,
    target_id uuid NOT NULL,
    scope text NOT NULL,
    session_id uuid,
    reason text,
    ip text,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT admin_session_revocations_scope_check CHECK ((scope = ANY (ARRAY['single'::text, 'others'::text, 'global'::text, 'password_reset'::text])))
);


--
-- Name: admin_step_up_verifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_step_up_verifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    method text NOT NULL,
    verified_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '00:05:00'::interval) NOT NULL,
    consumed_at timestamp with time zone,
    ip text,
    user_agent text,
    CONSTRAINT admin_step_up_verifications_method_check CHECK ((method = ANY (ARRAY['password'::text, 'totp'::text, 'mfa'::text])))
);


--
-- Name: agent_job_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.agent_job_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    job_id uuid NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    step text,
    message text,
    payload jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_flashcard_decks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_flashcard_decks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    folder_id uuid,
    title text NOT NULL,
    description text,
    source_type text DEFAULT 'topic'::text NOT NULL,
    source_meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    subject text,
    pinned boolean DEFAULT false NOT NULL,
    favorite boolean DEFAULT false NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    review_count integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_flashcard_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_flashcard_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    icon text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_flashcard_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_flashcard_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    card_id uuid NOT NULL,
    deck_id uuid NOT NULL,
    status text DEFAULT 'new'::text NOT NULL,
    level text DEFAULT 'new'::text NOT NULL,
    ease numeric DEFAULT 2.5 NOT NULL,
    interval_days integer DEFAULT 0 NOT NULL,
    repetitions integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    incorrect_count integer DEFAULT 0 NOT NULL,
    time_spent_seconds integer DEFAULT 0 NOT NULL,
    last_rating text,
    next_review_at timestamp with time zone,
    last_reviewed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    stability numeric DEFAULT 1 NOT NULL,
    difficulty numeric DEFAULT 5 NOT NULL,
    retention numeric DEFAULT 1 NOT NULL
);


--
-- Name: ai_flashcards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_flashcards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    deck_id uuid NOT NULL,
    card_type text DEFAULT 'qa'::text NOT NULL,
    front text NOT NULL,
    back text NOT NULL,
    hint text,
    image_url text,
    formula text,
    difficulty text DEFAULT 'medium'::text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source_type text DEFAULT 'manual'::text NOT NULL,
    source_id text,
    source_ref jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: ai_generated_quizzes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_generated_quizzes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    folder_id uuid,
    title text NOT NULL,
    source_type text DEFAULT 'topic'::text NOT NULL,
    source_content text,
    attachments jsonb DEFAULT '[]'::jsonb NOT NULL,
    settings jsonb DEFAULT '{}'::jsonb NOT NULL,
    questions jsonb DEFAULT '[]'::jsonb NOT NULL,
    pinned boolean DEFAULT false NOT NULL,
    status text DEFAULT 'ready'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_note_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_note_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    folder_id uuid,
    title text DEFAULT 'Untitled Notes'::text NOT NULL,
    topic text,
    format text DEFAULT 'short'::text NOT NULL,
    content text DEFAULT ''::text NOT NULL,
    source_files jsonb DEFAULT '[]'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    favorited boolean DEFAULT false NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    subject text,
    reading_time_minutes integer,
    ai_model text,
    last_opened_at timestamp with time zone
);


--
-- Name: ai_quiz_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_quiz_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    quiz_id uuid NOT NULL,
    answers jsonb DEFAULT '{}'::jsonb NOT NULL,
    flagged jsonb DEFAULT '[]'::jsonb NOT NULL,
    current_index integer DEFAULT 0 NOT NULL,
    time_taken_seconds integer DEFAULT 0 NOT NULL,
    score numeric,
    accuracy numeric,
    correct_count integer,
    total_count integer,
    status text DEFAULT 'in_progress'::text NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_quiz_folders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_quiz_folders (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    name text NOT NULL,
    color text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_quiz_generations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_quiz_generations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    topic text NOT NULL,
    difficulty text DEFAULT 'medium'::text NOT NULL,
    question_count integer DEFAULT 10 NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    generated_quiz_id uuid,
    payload jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: ai_response_ratings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_response_ratings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    surface text NOT NULL,
    ref_id uuid,
    rating integer NOT NULL,
    reason text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT ai_response_ratings_rating_check CHECK ((rating = ANY (ARRAY['-1'::integer, 1]))),
    CONSTRAINT ai_response_ratings_surface_check CHECK ((surface = ANY (ARRAY['raman'::text, 'quiz'::text, 'pdf'::text, 'notes'::text, 'flashcards'::text, 'planner'::text, 'other'::text])))
);


--
-- Name: ai_tutor_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_tutor_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    attachments jsonb DEFAULT '[]'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    CONSTRAINT ai_tutor_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
);


--
-- Name: ai_tutor_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.ai_tutor_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'New chat'::text NOT NULL,
    subject_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: answer_confidence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.answer_confidence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    attempt_id uuid,
    question_id uuid,
    confidence text NOT NULL,
    was_correct boolean NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT answer_confidence_confidence_check CHECK ((confidence = ANY (ARRAY['very_confident'::text, 'confident'::text, 'unsure'::text, 'guessing'::text])))
);


--
-- Name: badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    tier text DEFAULT 'bronze'::text NOT NULL,
    xp_reward integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: beta_experiment_assignments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_experiment_assignments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    experiment_id uuid NOT NULL,
    user_id uuid NOT NULL,
    variant text NOT NULL,
    assigned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: beta_experiments; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_experiments (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    hypothesis text,
    status public.beta_experiment_status DEFAULT 'draft'::public.beta_experiment_status NOT NULL,
    variants jsonb DEFAULT '[]'::jsonb NOT NULL,
    allocation jsonb DEFAULT '{}'::jsonb NOT NULL,
    guardrails jsonb DEFAULT '[]'::jsonb NOT NULL,
    primary_metric text,
    started_at timestamp with time zone,
    ended_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: beta_feedback; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_feedback (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    kind text NOT NULL,
    rating integer,
    subject text,
    message text NOT NULL,
    route text,
    user_agent text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'open'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT beta_feedback_kind_check CHECK ((kind = ANY (ARRAY['bug'::text, 'feature'::text, 'rating'::text, 'improvement'::text, 'other'::text]))),
    CONSTRAINT beta_feedback_rating_check CHECK (((rating >= 1) AND (rating <= 5))),
    CONSTRAINT beta_feedback_status_check CHECK ((status = ANY (ARRAY['open'::text, 'triaged'::text, 'resolved'::text, 'closed'::text])))
);


--
-- Name: beta_invite_redemptions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_invite_redemptions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    invite_id uuid NOT NULL,
    user_id uuid NOT NULL,
    redeemed_at timestamp with time zone DEFAULT now() NOT NULL,
    ip_hash text,
    fraud_score numeric(4,3) DEFAULT 0 NOT NULL
);


--
-- Name: beta_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    code text NOT NULL,
    email text,
    tier public.beta_invite_tier DEFAULT 'early_access'::public.beta_invite_tier NOT NULL,
    max_uses integer DEFAULT 1 NOT NULL,
    uses integer DEFAULT 0 NOT NULL,
    expires_at timestamp with time zone,
    campaign text,
    permissions jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: beta_referrals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_referrals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referrer_id uuid NOT NULL,
    referee_id uuid,
    code text NOT NULL,
    source text,
    status public.beta_referral_status DEFAULT 'pending'::public.beta_referral_status NOT NULL,
    reward jsonb DEFAULT '{}'::jsonb NOT NULL,
    fraud_score numeric(4,3) DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    converted_at timestamp with time zone
);


--
-- Name: beta_releases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_releases (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    version text NOT NULL,
    build text,
    environment text DEFAULT 'production'::text NOT NULL,
    commit_sha text,
    notes text,
    deployed_at timestamp with time zone DEFAULT now() NOT NULL,
    metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
    active boolean DEFAULT true NOT NULL
);


--
-- Name: beta_remote_config; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_remote_config (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    description text,
    updated_by uuid,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: beta_waitlist; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.beta_waitlist (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    name text NOT NULL,
    email text NOT NULL,
    country text,
    state text,
    city text,
    institution text,
    exam_interests text[] DEFAULT '{}'::text[] NOT NULL,
    preferred_language text,
    referral_source text,
    priority integer DEFAULT 0 NOT NULL,
    status public.beta_waitlist_status DEFAULT 'waiting'::public.beta_waitlist_status NOT NULL,
    "position" integer,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: bookmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.bookmarks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: celebration_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.celebration_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    seen_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: certificates; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.certificates (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    subtitle text,
    category_id uuid,
    serial text DEFAULT ('EDU-'::text || upper(substr(replace((gen_random_uuid())::text, '-'::text, ''::text), 1, 10))) NOT NULL,
    issued_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: chapters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: communities; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.communities (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    kind text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    country text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: community_memberships; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.community_memberships (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    community_id uuid NOT NULL,
    role text DEFAULT 'member'::text NOT NULL,
    joined_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: concept_edges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.concept_edges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    from_concept uuid NOT NULL,
    to_concept uuid NOT NULL,
    relation text DEFAULT 'prerequisite'::text NOT NULL,
    weight numeric DEFAULT 1.0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT concept_edges_check CHECK ((from_concept <> to_concept)),
    CONSTRAINT concept_edges_relation_check CHECK ((relation = ANY (ARRAY['prerequisite'::text, 'related'::text, 'extends'::text])))
);


--
-- Name: concept_exam_weights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.concept_exam_weights (
    concept_id uuid NOT NULL,
    exam_slug text NOT NULL,
    weight integer DEFAULT 3 NOT NULL,
    frequency integer DEFAULT 1 NOT NULL,
    notes text,
    CONSTRAINT concept_exam_weights_frequency_check CHECK (((frequency >= 1) AND (frequency <= 5))),
    CONSTRAINT concept_exam_weights_weight_check CHECK (((weight >= 1) AND (weight <= 5)))
);


--
-- Name: concept_memory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.concept_memory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    concept_id uuid NOT NULL,
    last_studied_at timestamp with time zone,
    revision_count integer DEFAULT 0 NOT NULL,
    quiz_accuracy numeric(5,4),
    flashcard_confidence numeric(5,4),
    raman_interactions integer DEFAULT 0 NOT NULL,
    time_spent_seconds integer DEFAULT 0 NOT NULL,
    mastery_score numeric(5,4),
    next_review_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: concepts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.concepts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    title text NOT NULL,
    subject text NOT NULL,
    chapter text,
    description text,
    difficulty integer DEFAULT 3 NOT NULL,
    importance integer DEFAULT 3 NOT NULL,
    exam_weight integer DEFAULT 3 NOT NULL,
    est_minutes integer DEFAULT 30 NOT NULL,
    mastery_threshold numeric DEFAULT 0.75 NOT NULL,
    source text DEFAULT 'seed'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT concepts_difficulty_check CHECK (((difficulty >= 1) AND (difficulty <= 5))),
    CONSTRAINT concepts_exam_weight_check CHECK (((exam_weight >= 1) AND (exam_weight <= 5))),
    CONSTRAINT concepts_importance_check CHECK (((importance >= 1) AND (importance <= 5))),
    CONSTRAINT concepts_source_check CHECK ((source = ANY (ARRAY['seed'::text, 'ai'::text, 'user'::text])))
);


--
-- Name: content_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid,
    title text NOT NULL,
    description text,
    exam text,
    subject text,
    chapter text,
    language text DEFAULT 'en'::text NOT NULL,
    year integer,
    document_type text DEFAULT 'syllabus'::text NOT NULL,
    storage_path text NOT NULL,
    mime_type text,
    size_bytes bigint,
    checksum text,
    version integer DEFAULT 1 NOT NULL,
    parent_document_id uuid,
    status text DEFAULT 'queued'::text NOT NULL,
    processing_stage text,
    last_error text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    quality_scores jsonb DEFAULT '{}'::jsonb NOT NULL,
    page_count integer,
    ocr_used boolean DEFAULT false NOT NULL,
    extracted_text_length integer,
    processed_at timestamp with time zone,
    published_at timestamp with time zone,
    archived_at timestamp with time zone,
    uploaded_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    review_status text DEFAULT 'pending_review'::text NOT NULL,
    reviewed_by uuid,
    reviewed_at timestamp with time zone,
    review_notes text,
    CONSTRAINT content_documents_review_status_check CHECK ((review_status = ANY (ARRAY['pending_review'::text, 'approved'::text, 'published'::text, 'rejected'::text, 'archived'::text]))),
    CONSTRAINT content_documents_status_chk CHECK ((status = ANY (ARRAY['queued'::text, 'parsing'::text, 'extracting'::text, 'embedding'::text, 'ready'::text, 'failed'::text, 'archived'::text])))
);


--
-- Name: content_extracted_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_extracted_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    parent_id uuid,
    kind text NOT NULL,
    ordinal integer DEFAULT 0 NOT NULL,
    title text,
    body text,
    page_start integer,
    page_end integer,
    language text DEFAULT 'en'::text NOT NULL,
    data jsonb DEFAULT '{}'::jsonb NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    confidence numeric,
    bloom_level text,
    difficulty text,
    importance_score numeric,
    embedding public.vector(1536),
    approved boolean DEFAULT false NOT NULL,
    approved_by uuid,
    approved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    promotion_status text,
    pyq_question_id uuid,
    CONSTRAINT content_extracted_items_promotion_status_check CHECK ((promotion_status = ANY (ARRAY['pending'::text, 'promoted'::text, 'skipped'::text]))),
    CONSTRAINT extracted_kind_chk CHECK ((kind = ANY (ARRAY['chapter'::text, 'topic'::text, 'subtopic'::text, 'concept'::text, 'question'::text, 'answer'::text, 'explanation'::text, 'definition'::text, 'formula'::text, 'example'::text, 'case_study'::text, 'diagram'::text, 'fact'::text, 'learning_objective'::text, 'pyq'::text])))
);


--
-- Name: content_review_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_review_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    actor_id uuid,
    action text NOT NULL,
    from_status text,
    to_status text NOT NULL,
    notes text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT content_review_events_action_check CHECK ((action = ANY (ARRAY['submit'::text, 'approve'::text, 'publish'::text, 'reject'::text, 'archive'::text, 'reopen'::text, 'edit'::text])))
);


--
-- Name: content_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.content_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    authority text,
    category text,
    homepage_url text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: daily_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.daily_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    challenge_date date NOT NULL,
    title text NOT NULL,
    description text,
    challenge_type text DEFAULT 'quiz'::text NOT NULL,
    target_value integer DEFAULT 1 NOT NULL,
    xp_reward integer DEFAULT 50 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: daily_missions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.daily_missions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    mission_date date NOT NULL,
    title text NOT NULL,
    summary text,
    tasks jsonb DEFAULT '[]'::jsonb NOT NULL,
    estimated_minutes integer,
    difficulty text,
    generated_by text DEFAULT 'ai'::text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: document_concepts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_concepts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid NOT NULL,
    knowledge_id uuid NOT NULL,
    concept_key text NOT NULL,
    name text NOT NULL,
    subject text,
    chapter text,
    topic text,
    difficulty text,
    importance numeric(4,3),
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    citations jsonb DEFAULT '[]'::jsonb NOT NULL,
    confidence numeric(4,3),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_concepts_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text, 'expert'::text])))
);


--
-- Name: document_knowledge; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_knowledge (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid NOT NULL,
    status text DEFAULT 'pending'::text NOT NULL,
    agent_version text DEFAULT 'raman-doc-reader/v2'::text NOT NULL,
    model_id text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    structure jsonb DEFAULT '{}'::jsonb NOT NULL,
    knowledge_graph jsonb DEFAULT '{}'::jsonb NOT NULL,
    chunk_plan jsonb DEFAULT '[]'::jsonb NOT NULL,
    search_index jsonb DEFAULT '{}'::jsonb NOT NULL,
    citations jsonb DEFAULT '[]'::jsonb NOT NULL,
    canonical jsonb DEFAULT '{}'::jsonb NOT NULL,
    confidence jsonb DEFAULT '{}'::jsonb NOT NULL,
    quality jsonb DEFAULT '{}'::jsonb NOT NULL,
    overall_confidence numeric(4,3),
    error text,
    processing_metrics jsonb DEFAULT '{}'::jsonb NOT NULL,
    processed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    processing_stage text,
    stage_progress numeric(4,3),
    stage_message text,
    CONSTRAINT document_knowledge_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'processing'::text, 'ready'::text, 'low_confidence'::text, 'failed'::text])))
);

ALTER TABLE ONLY public.document_knowledge REPLICA IDENTITY FULL;


--
-- Name: document_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.document_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid NOT NULL,
    knowledge_id uuid NOT NULL,
    question_key text NOT NULL,
    question_type text,
    question text NOT NULL,
    options jsonb,
    correct_answer jsonb,
    explanation text,
    topic text,
    chapter text,
    exam text,
    year integer,
    marks numeric(6,2),
    negative_marking numeric(6,2),
    difficulty text,
    is_pyq boolean DEFAULT false NOT NULL,
    citations jsonb DEFAULT '[]'::jsonb NOT NULL,
    confidence numeric(4,3),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT document_questions_difficulty_check CHECK ((difficulty = ANY (ARRAY['beginner'::text, 'intermediate'::text, 'advanced'::text, 'expert'::text])))
);


--
-- Name: exam_architect_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_architect_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    intelligence_id uuid,
    triggered_by uuid,
    trigger_reason text,
    status text DEFAULT 'pending'::text NOT NULL,
    model text,
    prompt_version text,
    stages jsonb DEFAULT '[]'::jsonb NOT NULL,
    cache_hits integer DEFAULT 0 NOT NULL,
    cache_misses integer DEFAULT 0 NOT NULL,
    validation_errors jsonb DEFAULT '[]'::jsonb NOT NULL,
    retry_count integer DEFAULT 0 NOT NULL,
    total_tokens integer,
    estimated_cost_usd numeric(10,6),
    total_runtime_ms integer,
    generated_version integer,
    rollback_target_version integer,
    output_summary jsonb DEFAULT '{}'::jsonb NOT NULL,
    error text,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_bookmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_bookmarks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    item_type text NOT NULL,
    item_ref uuid,
    label text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_categories (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_chapters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_chapters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid NOT NULL,
    name text NOT NULL,
    weightage numeric,
    importance integer,
    sort_order integer DEFAULT 0 NOT NULL
);


--
-- Name: exam_cutoffs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_cutoffs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    year integer NOT NULL,
    category text NOT NULL,
    stage text,
    cutoff_marks numeric,
    cutoff_percentile numeric,
    total_vacancies integer,
    notes text,
    source text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_eligibility_rules; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_eligibility_rules (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    rule_type text NOT NULL,
    criteria jsonb DEFAULT '{}'::jsonb NOT NULL,
    description text,
    priority integer DEFAULT 100 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_embeddings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_embeddings (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    intelligence_id uuid,
    node_type text NOT NULL,
    node_key text NOT NULL,
    node_label text,
    content text NOT NULL,
    embedding public.vector(768),
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_intelligence; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_intelligence (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    version integer NOT NULL,
    syllabus_version text,
    pattern_version text,
    prompt_version text DEFAULT 'architect/v1'::text NOT NULL,
    source_model text,
    status text DEFAULT 'draft'::text NOT NULL,
    is_latest boolean DEFAULT false NOT NULL,
    confidence_score numeric(4,3),
    basic_details jsonb DEFAULT '{}'::jsonb NOT NULL,
    eligibility jsonb DEFAULT '{}'::jsonb NOT NULL,
    selection_process jsonb DEFAULT '{}'::jsonb NOT NULL,
    exam_pattern jsonb DEFAULT '{}'::jsonb NOT NULL,
    syllabus_graph jsonb DEFAULT '{}'::jsonb NOT NULL,
    topic_metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    pyq_intelligence jsonb DEFAULT '{}'::jsonb NOT NULL,
    knowledge_graph jsonb DEFAULT '{}'::jsonb NOT NULL,
    roadmaps jsonb DEFAULT '{}'::jsonb NOT NULL,
    analytics jsonb DEFAULT '{}'::jsonb NOT NULL,
    ai_recommendations jsonb DEFAULT '{}'::jsonb NOT NULL,
    books jsonb DEFAULT '{}'::jsonb NOT NULL,
    resources jsonb DEFAULT '{}'::jsonb NOT NULL,
    current_affairs jsonb DEFAULT '{}'::jsonb NOT NULL,
    validation_report jsonb DEFAULT '{}'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    generated_at timestamp with time zone DEFAULT now() NOT NULL,
    published_at timestamp with time zone,
    created_by uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_knowledge_graph; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_knowledge_graph (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    intelligence_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    from_node_key text NOT NULL,
    to_node_key text NOT NULL,
    from_node_type text NOT NULL,
    to_node_type text NOT NULL,
    relation_type text NOT NULL,
    weight numeric(4,3) DEFAULT 0.5,
    confidence numeric(4,3) DEFAULT 0.5,
    source text DEFAULT 'ai-derived'::text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_notifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid,
    category text NOT NULL,
    title text NOT NULL,
    summary text,
    body text,
    official_url text,
    important_dates jsonb DEFAULT '[]'::jsonb NOT NULL,
    vacancies_total integer,
    eligibility text,
    event_date timestamp with time zone,
    status text DEFAULT 'draft'::text NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    source text DEFAULT 'admin'::text NOT NULL,
    source_ref text,
    ai_summary text,
    created_by uuid,
    published_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    impact text,
    priority integer DEFAULT 100 NOT NULL,
    deadline timestamp with time zone,
    content_hash text,
    source_provider text,
    source_url text,
    notification_type text,
    application_start timestamp with time zone,
    application_end timestamp with time zone,
    apply_url text,
    raw_payload jsonb,
    version integer DEFAULT 1 NOT NULL,
    last_seen_at timestamp with time zone
);


--
-- Name: exam_roadmap_milestones; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_roadmap_milestones (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    stage text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    title text NOT NULL,
    description text,
    typical_duration_days integer,
    resources jsonb DEFAULT '[]'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exam_subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    name text NOT NULL,
    weightage numeric,
    sort_order integer DEFAULT 0 NOT NULL
);


--
-- Name: exam_topics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_topics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid NOT NULL,
    name text NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL
);


--
-- Name: exam_vacancies; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exam_vacancies (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    year integer NOT NULL,
    category text NOT NULL,
    post_name text,
    vacancy_count integer DEFAULT 0 NOT NULL,
    salary_min numeric,
    salary_max numeric,
    notes text,
    source text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: exams; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.exams (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    short_name text,
    authority text,
    official_url text,
    overview jsonb DEFAULT '{}'::jsonb NOT NULL,
    eligibility jsonb DEFAULT '{}'::jsonb NOT NULL,
    pattern jsonb DEFAULT '{}'::jsonb NOT NULL,
    strategy jsonb DEFAULT '{}'::jsonb NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    featured boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    source text DEFAULT 'official'::text NOT NULL,
    created_by uuid,
    CONSTRAINT exams_source_check CHECK ((source = ANY (ARRAY['official'::text, 'custom'::text])))
);


--
-- Name: flashcards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flashcards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid,
    chapter_id uuid,
    front text NOT NULL,
    back text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: leaderboard_snapshots; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.leaderboard_snapshots (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    scope text NOT NULL,
    scope_value text,
    period text NOT NULL,
    season text,
    snapshot_at timestamp with time zone DEFAULT now() NOT NULL,
    rows jsonb DEFAULT '[]'::jsonb NOT NULL,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: learner_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learner_stats (
    user_id uuid NOT NULL,
    weak_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    strong_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    subject_mastery jsonb DEFAULT '{}'::jsonb NOT NULL,
    revision_health numeric,
    study_consistency numeric,
    preferred_time_of_day text,
    preferred_learning_style text,
    learning_momentum numeric,
    recommended_next_topic text,
    ai_confidence_score numeric,
    events_seen integer DEFAULT 0 NOT NULL,
    last_event_at timestamp with time zone,
    last_computed_at timestamp with time zone DEFAULT now() NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    attention_span numeric,
    learning_velocity numeric,
    knowledge_retention numeric,
    motivation_level numeric,
    burnout_risk numeric,
    exam_readiness numeric,
    recommendation_confidence numeric,
    quiz_performance_trend jsonb DEFAULT '[]'::jsonb NOT NULL,
    confidence_trend jsonb DEFAULT '[]'::jsonb NOT NULL,
    productivity_trend jsonb DEFAULT '[]'::jsonb NOT NULL,
    trends jsonb DEFAULT '{}'::jsonb NOT NULL,
    recommendations jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: learning_assets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_assets (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    asset_type text NOT NULL,
    title text NOT NULL,
    summary text,
    exam text,
    subject text,
    chapter text,
    topic text,
    difficulty text,
    language text DEFAULT 'en'::text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    source text DEFAULT 'ai'::text NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    quality_score numeric DEFAULT 0 NOT NULL,
    usage_count integer DEFAULT 0 NOT NULL,
    bookmark_count integer DEFAULT 0 NOT NULL,
    linked_asset_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    route_to text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: learning_assets_unified; Type: VIEW; Schema: public; Owner: -
--

CREATE VIEW public.learning_assets_unified WITH (security_invoker='true') AS
 SELECT la.id,
    la.user_id,
    la.asset_type,
    la.title,
    la.subject,
    la.topic,
    la.updated_at,
    COALESCE(la.route_to, '/library'::text) AS route_to
   FROM public.learning_assets la
UNION ALL
 SELECT n.id,
    n.user_id,
    'note'::text AS asset_type,
    n.title,
    n.subject,
    n.topic,
    n.updated_at,
    '/ai/notes'::text AS route_to
   FROM public.ai_notes n
UNION ALL
 SELECT d.id,
    d.user_id,
    'flashcards'::text AS asset_type,
    d.title,
    d.subject,
    NULL::text AS topic,
    d.updated_at,
    '/ai/flashcards-studio'::text AS route_to
   FROM public.ai_flashcard_decks d
UNION ALL
 SELECT q.id,
    q.user_id,
    'quiz'::text AS asset_type,
    q.title,
    NULL::text AS subject,
    NULL::text AS topic,
    q.updated_at,
    ('/quiz/'::text || (q.id)::text) AS route_to
   FROM public.ai_generated_quizzes q
UNION ALL
 SELECT s.id,
    s.user_id,
    'raman_session'::text AS asset_type,
    s.title,
    NULL::text AS subject,
    NULL::text AS topic,
    s.updated_at,
    '/ai/nova'::text AS route_to
   FROM public.ai_tutor_sessions s;


--
-- Name: learning_classification_queue; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_classification_queue (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event_id uuid NOT NULL,
    attempt_id uuid,
    status text DEFAULT 'queued'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    last_error text,
    queued_at timestamp with time zone DEFAULT now() NOT NULL,
    processed_at timestamp with time zone
);


--
-- Name: learning_classifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_classifications (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    event_id uuid NOT NULL,
    user_id uuid NOT NULL,
    primary_reason text NOT NULL,
    secondary_reasons text[] DEFAULT '{}'::text[],
    confidence_score numeric,
    ai_explanation text,
    model text,
    classified_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: learning_edges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_edges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    source_id uuid NOT NULL,
    target_id uuid NOT NULL,
    relation_type text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT learning_edges_no_self CHECK ((source_id <> target_id)),
    CONSTRAINT learning_edges_relation_type_check CHECK ((relation_type = ANY (ARRAY['generated_from'::text, 'references'::text, 'tests'::text, 'explains'::text, 'summarizes'::text, 'derived_from'::text, 'related_to'::text, 'appears_in'::text])))
);


--
-- Name: learning_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    event_type text NOT NULL,
    source text,
    subject text,
    topic text,
    score numeric,
    duration_seconds integer,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    session_id uuid,
    subtopic text,
    difficulty text,
    accuracy numeric,
    confidence numeric,
    completion_percentage numeric,
    device_type text,
    chapter text,
    concept_id uuid,
    concept_name text,
    attempt_id uuid,
    question_id uuid,
    outcome text,
    exam text,
    exam_year integer,
    mock_name text,
    question_type text,
    question_source text,
    dedupe_key text
);


--
-- Name: learning_insights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_insights (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    body text,
    metric jsonb DEFAULT '{}'::jsonb NOT NULL,
    source_event_id uuid,
    dismissed_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: learning_objects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_objects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    external_id text,
    title text NOT NULL,
    subject text,
    chapter text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT learning_objects_kind_check CHECK ((kind = ANY (ARRAY['note'::text, 'flashcard'::text, 'flashcard_deck'::text, 'quiz'::text, 'quiz_question'::text, 'quiz_attempt'::text, 'mindmap'::text, 'mindmap_node'::text, 'pdf'::text, 'pdf_section'::text, 'pdf_highlight'::text, 'formula'::text, 'definition'::text, 'example'::text, 'pyq'::text, 'raman_conversation'::text, 'weak_topic'::text, 'concept'::text, 'chapter'::text])))
);


--
-- Name: learning_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.learning_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    ended_at timestamp with time zone,
    duration_seconds integer,
    event_count integer DEFAULT 0 NOT NULL,
    productivity_score numeric,
    focus_score numeric,
    interruption_count integer DEFAULT 0 NOT NULL,
    completion_rate numeric,
    subjects jsonb DEFAULT '[]'::jsonb NOT NULL,
    device_type text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mistakes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mistakes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    quiz_id uuid,
    question_id uuid,
    question_text text NOT NULL,
    correct_answer text,
    user_answer text,
    subject text,
    chapter text,
    concept_id uuid,
    mistake_type text DEFAULT 'unknown'::text NOT NULL,
    difficulty integer DEFAULT 3 NOT NULL,
    frequency integer DEFAULT 1 NOT NULL,
    last_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    next_review_at timestamp with time zone DEFAULT (now() + '1 day'::interval) NOT NULL,
    mastery numeric DEFAULT 0 NOT NULL,
    explanation text,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mock_blueprint_versions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mock_blueprint_versions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    blueprint_id uuid NOT NULL,
    user_id uuid NOT NULL,
    version integer NOT NULL,
    status public.mock_blueprint_status NOT NULL,
    schema jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    raman_insights jsonb DEFAULT '[]'::jsonb NOT NULL,
    validation_score numeric(5,2),
    ai_confidence numeric(5,2),
    change_summary text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: mock_blueprints; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.mock_blueprints (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    exam_id text NOT NULL,
    name text DEFAULT 'Untitled Blueprint'::text NOT NULL,
    goal text,
    status public.mock_blueprint_status DEFAULT 'draft'::public.mock_blueprint_status NOT NULL,
    version integer DEFAULT 1 NOT NULL,
    generation_seed bigint,
    ai_confidence numeric(5,2),
    validation_score numeric(5,2),
    raman_insights jsonb DEFAULT '[]'::jsonb NOT NULL,
    schema jsonb DEFAULT '{}'::jsonb NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    parent_blueprint_id uuid,
    generated_mock_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notification_ingestion_runs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_ingestion_runs (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    source_id uuid,
    source_slug text NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    finished_at timestamp with time zone,
    status text DEFAULT 'running'::text NOT NULL,
    items_seen integer DEFAULT 0 NOT NULL,
    items_new integer DEFAULT 0 NOT NULL,
    items_updated integer DEFAULT 0 NOT NULL,
    error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notification_ingestion_sources; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_ingestion_sources (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    slug text NOT NULL,
    display_name text NOT NULL,
    adapter text NOT NULL,
    base_url text,
    category text,
    enabled boolean DEFAULT true NOT NULL,
    schedule_cron text,
    config jsonb DEFAULT '{}'::jsonb NOT NULL,
    last_run_at timestamp with time zone,
    last_success_at timestamp with time zone,
    last_error text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: notification_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notification_preferences (
    user_id uuid NOT NULL,
    daily_mission boolean DEFAULT true NOT NULL,
    revision_reminders boolean DEFAULT true NOT NULL,
    exam_deadlines boolean DEFAULT true NOT NULL,
    weekly_review boolean DEFAULT true NOT NULL,
    streak_reminders boolean DEFAULT true NOT NULL,
    quiet_hours_start smallint DEFAULT 22 NOT NULL,
    quiet_hours_end smallint DEFAULT 7 NOT NULL,
    channel_email boolean DEFAULT true NOT NULL,
    channel_push boolean DEFAULT true NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT notification_preferences_quiet_hours_end_check CHECK (((quiet_hours_end >= 0) AND (quiet_hours_end <= 23))),
    CONSTRAINT notification_preferences_quiet_hours_start_check CHECK (((quiet_hours_start >= 0) AND (quiet_hours_start <= 23)))
);


--
-- Name: nova_goals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nova_goals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    goal_date date DEFAULT ((now() AT TIME ZONE 'utc'::text))::date NOT NULL,
    title text NOT NULL,
    description text,
    target integer DEFAULT 1 NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: nova_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nova_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT nova_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
);


--
-- Name: nova_recommendations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nova_recommendations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    description text,
    link text,
    subject_id uuid,
    chapter_id uuid,
    quiz_id uuid,
    score numeric,
    priority integer DEFAULT 0 NOT NULL,
    dismissed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT nova_recommendations_kind_check CHECK ((kind = ANY (ARRAY['next_lesson'::text, 'next_quiz'::text, 'weak_topic'::text, 'motivation'::text])))
);


--
-- Name: nova_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.nova_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'Chat with Nova'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pdf_chunks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_chunks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    user_id uuid NOT NULL,
    section_id uuid,
    chunk_index integer NOT NULL,
    page integer NOT NULL,
    page_end integer,
    chapter_title text,
    heading text,
    kind text DEFAULT 'paragraph'::text NOT NULL,
    text text NOT NULL,
    tokens integer,
    embedding public.vector(1536),
    embedding_model text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pdf_documents; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_documents (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    storage_path text NOT NULL,
    file_name text NOT NULL,
    file_size bigint,
    title text,
    subject text,
    author text,
    page_count integer,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    extraction_status text DEFAULT 'pending'::text NOT NULL,
    extraction_source text DEFAULT 'client'::text NOT NULL,
    extracted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    indexed_at timestamp with time zone,
    chunk_count integer DEFAULT 0 NOT NULL
);

ALTER TABLE ONLY public.pdf_documents REPLICA IDENTITY FULL;


--
-- Name: pdf_reading_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_reading_progress (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid NOT NULL,
    current_page integer DEFAULT 1 NOT NULL,
    current_section_id uuid,
    recent_pages integer[] DEFAULT '{}'::integer[] NOT NULL,
    seconds_read integer DEFAULT 0 NOT NULL,
    last_read_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pdf_search_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_search_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid,
    query text NOT NULL,
    result_count integer,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pdf_sections; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_sections (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    document_id uuid NOT NULL,
    user_id uuid NOT NULL,
    parent_id uuid,
    level integer DEFAULT 1 NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    title text NOT NULL,
    page_start integer,
    page_end integer,
    kind text DEFAULT 'heading'::text NOT NULL,
    snippet text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pdf_selection_marks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pdf_selection_marks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    document_id uuid NOT NULL,
    kind text NOT NULL,
    color text,
    page integer NOT NULL,
    selected_text text NOT NULL,
    chapter_title text,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT pdf_selection_marks_kind_check CHECK ((kind = ANY (ARRAY['highlight'::text, 'bookmark'::text])))
);


--
-- Name: profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.profiles (
    id uuid NOT NULL,
    full_name text,
    avatar_url text,
    bio text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    onboarding_completed_at timestamp with time zone,
    onboarding_skipped_at timestamp with time zone,
    onboarding_step smallint DEFAULT 0 NOT NULL,
    learner_profile jsonb DEFAULT '{}'::jsonb NOT NULL,
    institution_name text,
    institution_kind text,
    city text,
    state text
);


--
-- Name: pyq_bookmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_bookmarks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_clusters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_clusters (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    subject_id uuid,
    chapter_id uuid,
    topic_id uuid,
    concept_id uuid,
    centroid public.vector(1536),
    size integer DEFAULT 0 NOT NULL,
    canonical_question_id uuid,
    label text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_concept_weights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_concept_weights (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    concept_id uuid,
    subject_id uuid,
    chapter_id uuid,
    topic_id uuid,
    frequency integer DEFAULT 0 NOT NULL,
    weighted_frequency numeric DEFAULT 0 NOT NULL,
    trend_slope numeric DEFAULT 0 NOT NULL,
    last_seen_year integer,
    difficulty_mean numeric,
    predicted_importance numeric DEFAULT 0 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_embeddings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_embeddings (
    question_id uuid NOT NULL,
    embedding public.vector(1536) NOT NULL,
    model_version text DEFAULT 'openai/text-embedding-3-small'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_flags; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_flags (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    flag_type text DEFAULT 'review'::text NOT NULL,
    reason text,
    resolved_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_papers; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_papers (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    year integer NOT NULL,
    paper_name text,
    shift text,
    paper_date date,
    language text DEFAULT 'en'::text,
    source text,
    source_url text,
    duration_minutes integer,
    total_marks numeric,
    total_questions integer,
    is_official boolean DEFAULT true NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_practice_sessions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_practice_sessions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    exam_id uuid,
    mode public.pyq_session_mode NOT NULL,
    source public.pyq_session_source DEFAULT 'mixed'::public.pyq_session_source NOT NULL,
    status public.pyq_session_status DEFAULT 'in_progress'::public.pyq_session_status NOT NULL,
    is_timed boolean DEFAULT false NOT NULL,
    time_limit_seconds integer,
    filters jsonb DEFAULT '{}'::jsonb NOT NULL,
    question_ids uuid[] DEFAULT '{}'::uuid[] NOT NULL,
    total_questions integer DEFAULT 0 NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    submitted_at timestamp with time zone,
    duration_seconds integer DEFAULT 0,
    answered_count integer DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    wrong_count integer DEFAULT 0 NOT NULL,
    skipped_count integer DEFAULT 0 NOT NULL,
    score numeric DEFAULT 0,
    max_score numeric DEFAULT 0,
    accuracy numeric,
    avg_time_per_question numeric,
    weak_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    strong_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    topic_breakdown jsonb DEFAULT '{}'::jsonb NOT NULL,
    report jsonb DEFAULT '{}'::jsonb NOT NULL,
    confidence_score numeric,
    predicted_readiness numeric,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_question_clusters; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_question_clusters (
    question_id uuid NOT NULL,
    cluster_id uuid NOT NULL,
    similarity numeric DEFAULT 0 NOT NULL
);


--
-- Name: pyq_questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    paper_id uuid,
    exam_id uuid NOT NULL,
    subject text,
    chapter text,
    topic text,
    subject_id uuid,
    chapter_id uuid,
    topic_id uuid,
    concept_id uuid,
    question_type public.pyq_question_type DEFAULT 'mcq_single'::public.pyq_question_type NOT NULL,
    question_number integer,
    stem text NOT NULL,
    stem_html text,
    passage text,
    options jsonb DEFAULT '[]'::jsonb NOT NULL,
    correct_answer jsonb DEFAULT '[]'::jsonb NOT NULL,
    explanation text,
    explanation_html text,
    hints jsonb DEFAULT '[]'::jsonb NOT NULL,
    difficulty public.pyq_difficulty DEFAULT 'medium'::public.pyq_difficulty NOT NULL,
    year integer,
    marks numeric DEFAULT 1,
    negative_marks numeric DEFAULT 0,
    expected_time_seconds integer DEFAULT 90,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    source text,
    is_ai_generated boolean DEFAULT false NOT NULL,
    ai_model text,
    quality_score numeric,
    times_asked integer DEFAULT 1 NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_by uuid
);


--
-- Name: pyq_session_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_session_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    session_id uuid NOT NULL,
    user_id uuid NOT NULL,
    question_id uuid NOT NULL,
    question_index integer NOT NULL,
    user_answer jsonb,
    is_correct boolean,
    is_skipped boolean DEFAULT false NOT NULL,
    is_flagged boolean DEFAULT false NOT NULL,
    time_taken_seconds integer DEFAULT 0,
    confidence text,
    marks_awarded numeric DEFAULT 0,
    answered_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: pyq_yearly_stats; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.pyq_yearly_stats (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    exam_id uuid NOT NULL,
    year integer NOT NULL,
    subject_id uuid,
    chapter_id uuid,
    topic_id uuid,
    count integer DEFAULT 0 NOT NULL,
    avg_difficulty numeric,
    avg_marks numeric,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: quest_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quest_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    quest_id uuid NOT NULL,
    status text DEFAULT 'in_progress'::text NOT NULL,
    current_room_index integer DEFAULT 0 NOT NULL,
    hints_used integer DEFAULT 0 NOT NULL,
    retries integer DEFAULT 0 NOT NULL,
    accuracy_pct numeric(5,2),
    avg_time_ms integer,
    medal text,
    xp_earned integer DEFAULT 0 NOT NULL,
    state jsonb DEFAULT '{}'::jsonb NOT NULL,
    started_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quest_attempts_medal_check CHECK ((medal = ANY (ARRAY['bronze'::text, 'silver'::text, 'gold'::text, 'diamond'::text, 'master'::text, 'legend'::text]))),
    CONSTRAINT quest_attempts_status_check CHECK ((status = ANY (ARRAY['in_progress'::text, 'completed'::text, 'abandoned'::text])))
);


--
-- Name: quest_definitions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quest_definitions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    owner_id uuid NOT NULL,
    title text NOT NULL,
    subtitle text,
    source_kind text NOT NULL,
    source_id text,
    exam text,
    subject text,
    chapter text,
    difficulty text DEFAULT 'balanced'::text NOT NULL,
    estimated_minutes integer DEFAULT 15 NOT NULL,
    concept_keys jsonb DEFAULT '[]'::jsonb NOT NULL,
    blueprint jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT quest_definitions_difficulty_check CHECK ((difficulty = ANY (ARRAY['gentle'::text, 'balanced'::text, 'intense'::text]))),
    CONSTRAINT quest_definitions_source_kind_check CHECK ((source_kind = ANY (ARRAY['chapter'::text, 'document'::text, 'note'::text, 'mock'::text, 'pyq'::text, 'manual'::text])))
);


--
-- Name: quest_room_results; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quest_room_results (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    attempt_id uuid NOT NULL,
    quest_id uuid NOT NULL,
    room_index integer NOT NULL,
    challenge_kind text NOT NULL,
    accuracy_pct numeric(5,2) NOT NULL,
    time_ms integer NOT NULL,
    hints_used integer DEFAULT 0 NOT NULL,
    concept_keys jsonb DEFAULT '[]'::jsonb NOT NULL,
    raw_result jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: questions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.questions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    quiz_id uuid NOT NULL,
    question text NOT NULL,
    options jsonb NOT NULL,
    correct_index integer NOT NULL,
    explanation text,
    sort_order integer DEFAULT 0 NOT NULL
);


--
-- Name: quiz_attempts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quiz_attempts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    quiz_id uuid NOT NULL,
    score numeric DEFAULT 0 NOT NULL,
    correct_count integer DEFAULT 0 NOT NULL,
    total_count integer DEFAULT 0 NOT NULL,
    duration_seconds integer DEFAULT 0 NOT NULL,
    answers jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: quizzes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.quizzes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    subject_id uuid,
    chapter_id uuid,
    title text NOT NULL,
    description text,
    duration_seconds integer DEFAULT 600 NOT NULL,
    negative_marking numeric DEFAULT 0 NOT NULL,
    marks_per_question numeric DEFAULT 1 NOT NULL,
    is_daily boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: raman_analytics_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_analytics_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    conversation_id text,
    surface text,
    event_type text NOT NULL,
    subject text,
    chapter text,
    concept text,
    exam text,
    quality_score numeric(5,2),
    self_review jsonb DEFAULT '{}'::jsonb NOT NULL,
    signals jsonb DEFAULT '{}'::jsonb NOT NULL,
    related_event_id uuid,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: raman_artifacts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_artifacts (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    conversation_id uuid,
    message_id uuid,
    kind text NOT NULL,
    title text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT raman_artifacts_kind_check CHECK ((kind = ANY (ARRAY['note'::text, 'flashcards'::text, 'mindmap'::text, 'infographic'::text, 'quiz'::text, 'summary'::text, 'other'::text])))
);


--
-- Name: raman_conversations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_conversations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text DEFAULT 'New conversation'::text NOT NULL,
    surface text,
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    last_message_at timestamp with time zone
);


--
-- Name: raman_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_messages (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    conversation_id uuid NOT NULL,
    user_id uuid NOT NULL,
    role text NOT NULL,
    content text NOT NULL,
    context jsonb DEFAULT '{}'::jsonb NOT NULL,
    tokens_prompt integer,
    tokens_completion integer,
    model text,
    provider text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT raman_messages_role_check CHECK ((role = ANY (ARRAY['user'::text, 'assistant'::text, 'system'::text])))
);


--
-- Name: raman_priority_scores; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_priority_scores (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    concept_id uuid NOT NULL,
    score numeric DEFAULT 0 NOT NULL,
    factors jsonb DEFAULT '{}'::jsonb NOT NULL,
    confidence numeric DEFAULT 0.5 NOT NULL,
    computed_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: raman_rate_buckets; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_rate_buckets (
    user_id uuid NOT NULL,
    bucket timestamp with time zone NOT NULL,
    count integer DEFAULT 0 NOT NULL
);


--
-- Name: raman_user_memory; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.raman_user_memory (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    content text NOT NULL,
    category text,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: reader_annotations; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reader_annotations (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    note_id uuid NOT NULL,
    highlight_id uuid,
    paragraph_index integer,
    body text DEFAULT ''::text NOT NULL,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    pinned boolean DEFAULT false NOT NULL,
    archived boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: reader_bookmarks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reader_bookmarks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    note_id uuid NOT NULL,
    kind text DEFAULT 'paragraph'::text NOT NULL,
    anchor text,
    paragraph_index integer,
    name text,
    pinned boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reader_bookmarks_kind_check CHECK ((kind = ANY (ARRAY['page'::text, 'paragraph'::text, 'chapter'::text])))
);


--
-- Name: reader_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reader_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    note_id uuid,
    event_type text NOT NULL,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: reader_highlights; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reader_highlights (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    note_id uuid NOT NULL,
    color text DEFAULT 'yellow'::text NOT NULL,
    quote text NOT NULL,
    prefix text,
    suffix text,
    paragraph_index integer,
    label text,
    concept text,
    tags text[] DEFAULT '{}'::text[] NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT reader_highlights_color_check CHECK ((color = ANY (ARRAY['yellow'::text, 'green'::text, 'blue'::text, 'pink'::text, 'purple'::text])))
);


--
-- Name: recovery_tasks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.recovery_tasks (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    bucket text NOT NULL,
    kind text NOT NULL,
    title text NOT NULL,
    description text,
    payload jsonb DEFAULT '{}'::jsonb NOT NULL,
    estimated_minutes integer,
    status text DEFAULT 'pending'::text NOT NULL,
    due_at timestamp with time zone,
    completed_at timestamp with time zone,
    source_profile_version integer,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_attributions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_attributions (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referral_code text NOT NULL,
    visitor_hash text NOT NULL,
    ip_hash text,
    user_agent_hash text,
    source text,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    first_seen_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + '30 days'::interval) NOT NULL,
    converted_user_id uuid,
    converted_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_campaigns; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_campaigns (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    description text,
    active boolean DEFAULT true NOT NULL,
    rules jsonb DEFAULT '{}'::jsonb NOT NULL,
    rewards jsonb DEFAULT '{}'::jsonb NOT NULL,
    starts_at timestamp with time zone,
    ends_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    season_key text,
    theme_tokens jsonb DEFAULT '{}'::jsonb NOT NULL,
    reward_multiplier numeric DEFAULT 1 NOT NULL,
    badge_slug text
);


--
-- Name: referral_codes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_codes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    code text NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid,
    referral_id uuid,
    name text NOT NULL,
    properties jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_fraud_signals; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_fraud_signals (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referral_id uuid NOT NULL,
    score numeric(4,3) DEFAULT 0 NOT NULL,
    signals jsonb DEFAULT '{}'::jsonb NOT NULL,
    reasons text[] DEFAULT '{}'::text[] NOT NULL,
    needs_review boolean DEFAULT false NOT NULL,
    resolved_by uuid,
    resolved_at timestamp with time zone,
    resolution text,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_invites; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_invites (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    inviter_id uuid NOT NULL,
    invited_email text,
    invited_phone text,
    referral_code text NOT NULL,
    signup_user_id uuid,
    invite_status text DEFAULT 'sent'::text NOT NULL,
    channel text,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    completed_at timestamp with time zone
);


--
-- Name: referral_landing_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_landing_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referral_code text NOT NULL,
    event text NOT NULL,
    visitor_hash text,
    ip_hash text,
    utm_source text,
    utm_medium text,
    utm_campaign text,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_progress; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_progress (
    user_id uuid NOT NULL,
    sent integer DEFAULT 0 NOT NULL,
    signed_up integer DEFAULT 0 NOT NULL,
    qualified integer DEFAULT 0 NOT NULL,
    rewarded integer DEFAULT 0 NOT NULL,
    premium_days_earned integer DEFAULT 0 NOT NULL,
    ai_credits_earned integer DEFAULT 0 NOT NULL,
    current_level text DEFAULT 'explorer'::text NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: referral_rewards; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_rewards (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    referral_id uuid,
    user_id uuid NOT NULL,
    reward_type text NOT NULL,
    reward_value jsonb DEFAULT '{}'::jsonb NOT NULL,
    status text DEFAULT 'granted'::text NOT NULL,
    granted_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    meta jsonb DEFAULT '{}'::jsonb NOT NULL
);


--
-- Name: referral_share_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.referral_share_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    referral_code text NOT NULL,
    channel text NOT NULL,
    occurred_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: reward_catalog; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reward_catalog (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    description text,
    type text NOT NULL,
    value jsonb DEFAULT '{}'::jsonb NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: role_audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.role_audit_log (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    actor_id uuid,
    target_id uuid NOT NULL,
    target_email text,
    action text NOT NULL,
    role public.app_role NOT NULL,
    previous_role public.app_role,
    reason text,
    ip text,
    user_agent text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    previous_hash text,
    entry_hash text,
    chain_seq bigint NOT NULL,
    CONSTRAINT role_audit_log_action_check CHECK ((action = ANY (ARRAY['grant'::text, 'revoke'::text, 'invite_create'::text, 'invite_revoke'::text, 'invite_accept'::text, 'session_revoke'::text, 'all_sessions_revoke'::text, 'force_password_reset'::text, 'mfa_enrolled'::text, 'mfa_removed'::text, 'step_up'::text, 'bootstrap'::text])))
);


--
-- Name: role_audit_log_chain_seq_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.role_audit_log_chain_seq_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: role_audit_log_chain_seq_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.role_audit_log_chain_seq_seq OWNED BY public.role_audit_log.chain_seq;


--
-- Name: smart_flashcard_reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.smart_flashcard_reviews (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    flashcard_id uuid NOT NULL,
    ease real DEFAULT 2.5 NOT NULL,
    interval_days integer DEFAULT 1 NOT NULL,
    repetitions integer DEFAULT 0 NOT NULL,
    due_at timestamp with time zone DEFAULT now() NOT NULL,
    last_rating integer,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_ambassador_levels; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_ambassador_levels (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    key text NOT NULL,
    name text NOT NULL,
    min_referrals integer DEFAULT 0 NOT NULL,
    color text,
    icon text,
    perks jsonb DEFAULT '[]'::jsonb NOT NULL,
    unlockables jsonb DEFAULT '[]'::jsonb NOT NULL,
    certificate_eligible boolean DEFAULT false NOT NULL,
    early_access boolean DEFAULT false NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: student_profile; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.student_profile (
    user_id uuid NOT NULL,
    learning_style text,
    weak_subjects jsonb DEFAULT '[]'::jsonb NOT NULL,
    weak_chapters jsonb DEFAULT '[]'::jsonb NOT NULL,
    weak_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    weak_concepts jsonb DEFAULT '[]'::jsonb NOT NULL,
    strong_topics jsonb DEFAULT '[]'::jsonb NOT NULL,
    strong_concepts jsonb DEFAULT '[]'::jsonb NOT NULL,
    mastered_concepts jsonb DEFAULT '[]'::jsonb NOT NULL,
    confidence_trends jsonb DEFAULT '{}'::jsonb NOT NULL,
    speed_trends jsonb DEFAULT '{}'::jsonb NOT NULL,
    pacing_profile jsonb DEFAULT '{}'::jsonb NOT NULL,
    readiness jsonb DEFAULT '{}'::jsonb NOT NULL,
    preferred_difficulty text,
    study_streak_days integer DEFAULT 0 NOT NULL,
    learning_velocity numeric,
    retention_score numeric,
    revision_health numeric,
    exam_readiness numeric,
    profile_version integer DEFAULT 1 NOT NULL,
    events_processed integer DEFAULT 0 NOT NULL,
    last_event_at timestamp with time zone,
    last_updated timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: study_notes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_notes (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    chapter_id uuid,
    subject_id uuid,
    title text NOT NULL,
    content text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: study_plan_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_plan_items (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    plan_id uuid NOT NULL,
    user_id uuid NOT NULL,
    scheduled_date date NOT NULL,
    title text NOT NULL,
    description text,
    item_type text DEFAULT 'study'::text NOT NULL,
    duration_minutes integer DEFAULT 30 NOT NULL,
    completed boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: study_plans; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.study_plans (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    title text NOT NULL,
    goal text,
    start_date date DEFAULT CURRENT_DATE NOT NULL,
    end_date date,
    minutes_per_day integer DEFAULT 30 NOT NULL,
    status text DEFAULT 'active'::text NOT NULL,
    ai_generated boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: subjects; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.subjects (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    category_id uuid NOT NULL,
    slug text NOT NULL,
    name text NOT NULL,
    description text,
    icon text,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_achievements; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_achievements (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    achievement_id uuid NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_badges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_badges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    badge_id uuid NOT NULL,
    earned_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_concept_mastery; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_concept_mastery (
    user_id uuid NOT NULL,
    concept_id uuid NOT NULL,
    mastery numeric DEFAULT 0 NOT NULL,
    status text DEFAULT 'not_started'::text NOT NULL,
    attempts integer DEFAULT 0 NOT NULL,
    correct integer DEFAULT 0 NOT NULL,
    last_practiced_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    recent_accuracy numeric,
    recent_attempts integer DEFAULT 0 NOT NULL,
    avg_time_seconds numeric,
    confidence numeric DEFAULT 0 NOT NULL,
    CONSTRAINT user_concept_mastery_mastery_check CHECK (((mastery >= (0)::numeric) AND (mastery <= (1)::numeric))),
    CONSTRAINT user_concept_mastery_status_check CHECK ((status = ANY (ARRAY['not_started'::text, 'learning'::text, 'practicing'::text, 'improving'::text, 'good'::text, 'mastered'::text, 'needs_revision'::text, 'weak'::text])))
);


--
-- Name: user_daily_ai_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_daily_ai_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    challenge_date date NOT NULL,
    challenge_type text NOT NULL,
    title text NOT NULL,
    description text,
    target_value integer DEFAULT 1 NOT NULL,
    xp_reward integer DEFAULT 20 NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    metadata jsonb DEFAULT '{}'::jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_daily_challenges; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_daily_challenges (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    challenge_id uuid NOT NULL,
    progress integer DEFAULT 0 NOT NULL,
    completed_at timestamp with time zone,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_exam_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_exam_history (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    kind text NOT NULL,
    previous_id uuid,
    changed_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT user_exam_history_kind_check CHECK ((kind = ANY (ARRAY['primary_set'::text, 'secondary_added'::text, 'removed'::text])))
);


--
-- Name: user_exam_secondary; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_exam_secondary (
    user_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    added_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_exam_selection; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_exam_selection (
    user_id uuid NOT NULL,
    exam_id uuid NOT NULL,
    selected_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    target_year integer,
    target_date date,
    daily_hours numeric(4,1),
    preferred_language text,
    current_phase text,
    preparation_level text,
    learning_style text,
    strategy_key text,
    current_subject_id uuid,
    current_chapter_id uuid,
    current_topic_id uuid
);


--
-- Name: user_kv_store; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_kv_store (
    user_id uuid NOT NULL,
    namespace text NOT NULL,
    key text NOT NULL,
    value jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_roles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_roles (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    role public.app_role NOT NULL
);


--
-- Name: user_streaks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_streaks (
    user_id uuid NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_active_date date,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: user_xp; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_xp (
    user_id uuid NOT NULL,
    total_xp integer DEFAULT 0 NOT NULL,
    level integer DEFAULT 1 NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: worker_metrics; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.worker_metrics (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    worker_name text NOT NULL,
    job_id uuid,
    outcome text NOT NULL,
    failure_category text,
    queue_wait_ms integer,
    execution_ms integer,
    heartbeat_count integer,
    retry_count integer,
    meta jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: xp_events; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.xp_events (
    id uuid DEFAULT gen_random_uuid() NOT NULL,
    user_id uuid NOT NULL,
    amount integer NOT NULL,
    reason text NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: role_audit_log chain_seq; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_audit_log ALTER COLUMN chain_seq SET DEFAULT nextval('public.role_audit_log_chain_seq_seq'::regclass);


--
-- Name: achievements achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_pkey PRIMARY KEY (id);


--
-- Name: achievements achievements_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.achievements
    ADD CONSTRAINT achievements_slug_key UNIQUE (slug);


--
-- Name: admin_feature_flags admin_feature_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_feature_flags
    ADD CONSTRAINT admin_feature_flags_pkey PRIMARY KEY (key);


--
-- Name: admin_impersonation_sessions admin_impersonation_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_impersonation_sessions
    ADD CONSTRAINT admin_impersonation_sessions_pkey PRIMARY KEY (id);


--
-- Name: admin_invitations admin_invitations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invitations
    ADD CONSTRAINT admin_invitations_pkey PRIMARY KEY (id);


--
-- Name: admin_invitations admin_invitations_token_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invitations
    ADD CONSTRAINT admin_invitations_token_key UNIQUE (token);


--
-- Name: admin_known_devices admin_known_devices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_known_devices
    ADD CONSTRAINT admin_known_devices_pkey PRIMARY KEY (id);


--
-- Name: admin_known_devices admin_known_devices_user_id_fingerprint_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_known_devices
    ADD CONSTRAINT admin_known_devices_user_id_fingerprint_hash_key UNIQUE (user_id, fingerprint_hash);


--
-- Name: admin_mfa_status admin_mfa_status_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_mfa_status
    ADD CONSTRAINT admin_mfa_status_pkey PRIMARY KEY (user_id);


--
-- Name: admin_notifications admin_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notifications
    ADD CONSTRAINT admin_notifications_pkey PRIMARY KEY (id);


--
-- Name: admin_security_events admin_security_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_security_events
    ADD CONSTRAINT admin_security_events_pkey PRIMARY KEY (id);


--
-- Name: admin_session_revocations admin_session_revocations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_session_revocations
    ADD CONSTRAINT admin_session_revocations_pkey PRIMARY KEY (id);


--
-- Name: admin_step_up_verifications admin_step_up_verifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_step_up_verifications
    ADD CONSTRAINT admin_step_up_verifications_pkey PRIMARY KEY (id);


--
-- Name: agent_job_events agent_job_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_job_events
    ADD CONSTRAINT agent_job_events_pkey PRIMARY KEY (id);


--
-- Name: agent_jobs agent_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_jobs
    ADD CONSTRAINT agent_jobs_pkey PRIMARY KEY (id);


--
-- Name: ai_flashcard_decks ai_flashcard_decks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_decks
    ADD CONSTRAINT ai_flashcard_decks_pkey PRIMARY KEY (id);


--
-- Name: ai_flashcard_folders ai_flashcard_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_folders
    ADD CONSTRAINT ai_flashcard_folders_pkey PRIMARY KEY (id);


--
-- Name: ai_flashcard_reviews ai_flashcard_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_reviews
    ADD CONSTRAINT ai_flashcard_reviews_pkey PRIMARY KEY (id);


--
-- Name: ai_flashcard_reviews ai_flashcard_reviews_user_id_card_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_reviews
    ADD CONSTRAINT ai_flashcard_reviews_user_id_card_id_key UNIQUE (user_id, card_id);


--
-- Name: ai_flashcards ai_flashcards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcards
    ADD CONSTRAINT ai_flashcards_pkey PRIMARY KEY (id);


--
-- Name: ai_generated_quizzes ai_generated_quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_quizzes
    ADD CONSTRAINT ai_generated_quizzes_pkey PRIMARY KEY (id);


--
-- Name: ai_note_folders ai_note_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_note_folders
    ADD CONSTRAINT ai_note_folders_pkey PRIMARY KEY (id);


--
-- Name: ai_notes ai_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_notes
    ADD CONSTRAINT ai_notes_pkey PRIMARY KEY (id);


--
-- Name: ai_quiz_attempts ai_quiz_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_attempts
    ADD CONSTRAINT ai_quiz_attempts_pkey PRIMARY KEY (id);


--
-- Name: ai_quiz_folders ai_quiz_folders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_folders
    ADD CONSTRAINT ai_quiz_folders_pkey PRIMARY KEY (id);


--
-- Name: ai_quiz_generations ai_quiz_generations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_generations
    ADD CONSTRAINT ai_quiz_generations_pkey PRIMARY KEY (id);


--
-- Name: ai_response_ratings ai_response_ratings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_response_ratings
    ADD CONSTRAINT ai_response_ratings_pkey PRIMARY KEY (id);


--
-- Name: ai_tutor_messages ai_tutor_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_messages
    ADD CONSTRAINT ai_tutor_messages_pkey PRIMARY KEY (id);


--
-- Name: ai_tutor_sessions ai_tutor_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_sessions
    ADD CONSTRAINT ai_tutor_sessions_pkey PRIMARY KEY (id);


--
-- Name: answer_confidence answer_confidence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_confidence
    ADD CONSTRAINT answer_confidence_pkey PRIMARY KEY (id);


--
-- Name: badges badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_pkey PRIMARY KEY (id);


--
-- Name: badges badges_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.badges
    ADD CONSTRAINT badges_slug_key UNIQUE (slug);


--
-- Name: beta_experiment_assignments beta_experiment_assignments_experiment_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiment_assignments
    ADD CONSTRAINT beta_experiment_assignments_experiment_id_user_id_key UNIQUE (experiment_id, user_id);


--
-- Name: beta_experiment_assignments beta_experiment_assignments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiment_assignments
    ADD CONSTRAINT beta_experiment_assignments_pkey PRIMARY KEY (id);


--
-- Name: beta_experiments beta_experiments_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiments
    ADD CONSTRAINT beta_experiments_key_key UNIQUE (key);


--
-- Name: beta_experiments beta_experiments_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiments
    ADD CONSTRAINT beta_experiments_pkey PRIMARY KEY (id);


--
-- Name: beta_feedback beta_feedback_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_feedback
    ADD CONSTRAINT beta_feedback_pkey PRIMARY KEY (id);


--
-- Name: beta_invite_redemptions beta_invite_redemptions_invite_id_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invite_redemptions
    ADD CONSTRAINT beta_invite_redemptions_invite_id_user_id_key UNIQUE (invite_id, user_id);


--
-- Name: beta_invite_redemptions beta_invite_redemptions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invite_redemptions
    ADD CONSTRAINT beta_invite_redemptions_pkey PRIMARY KEY (id);


--
-- Name: beta_invites beta_invites_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invites
    ADD CONSTRAINT beta_invites_code_key UNIQUE (code);


--
-- Name: beta_invites beta_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invites
    ADD CONSTRAINT beta_invites_pkey PRIMARY KEY (id);


--
-- Name: beta_referrals beta_referrals_code_referee_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_referrals
    ADD CONSTRAINT beta_referrals_code_referee_id_key UNIQUE (code, referee_id);


--
-- Name: beta_referrals beta_referrals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_referrals
    ADD CONSTRAINT beta_referrals_pkey PRIMARY KEY (id);


--
-- Name: beta_releases beta_releases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_releases
    ADD CONSTRAINT beta_releases_pkey PRIMARY KEY (id);


--
-- Name: beta_remote_config beta_remote_config_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_remote_config
    ADD CONSTRAINT beta_remote_config_key_key UNIQUE (key);


--
-- Name: beta_remote_config beta_remote_config_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_remote_config
    ADD CONSTRAINT beta_remote_config_pkey PRIMARY KEY (id);


--
-- Name: beta_waitlist beta_waitlist_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_waitlist
    ADD CONSTRAINT beta_waitlist_email_key UNIQUE (email);


--
-- Name: beta_waitlist beta_waitlist_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_waitlist
    ADD CONSTRAINT beta_waitlist_pkey PRIMARY KEY (id);


--
-- Name: bookmarks bookmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_pkey PRIMARY KEY (id);


--
-- Name: bookmarks bookmarks_user_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_user_id_question_id_key UNIQUE (user_id, question_id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: categories categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_slug_key UNIQUE (slug);


--
-- Name: celebration_events celebration_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.celebration_events
    ADD CONSTRAINT celebration_events_pkey PRIMARY KEY (id);


--
-- Name: certificates certificates_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_pkey PRIMARY KEY (id);


--
-- Name: certificates certificates_serial_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_serial_key UNIQUE (serial);


--
-- Name: chapters chapters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_pkey PRIMARY KEY (id);


--
-- Name: chapters chapters_subject_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_subject_id_slug_key UNIQUE (subject_id, slug);


--
-- Name: communities communities_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communities
    ADD CONSTRAINT communities_pkey PRIMARY KEY (id);


--
-- Name: communities communities_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.communities
    ADD CONSTRAINT communities_slug_key UNIQUE (slug);


--
-- Name: community_memberships community_memberships_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_memberships
    ADD CONSTRAINT community_memberships_pkey PRIMARY KEY (id);


--
-- Name: community_memberships community_memberships_user_id_community_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_memberships
    ADD CONSTRAINT community_memberships_user_id_community_id_key UNIQUE (user_id, community_id);


--
-- Name: concept_edges concept_edges_from_concept_to_concept_relation_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_edges
    ADD CONSTRAINT concept_edges_from_concept_to_concept_relation_key UNIQUE (from_concept, to_concept, relation);


--
-- Name: concept_edges concept_edges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_edges
    ADD CONSTRAINT concept_edges_pkey PRIMARY KEY (id);


--
-- Name: concept_exam_weights concept_exam_weights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_exam_weights
    ADD CONSTRAINT concept_exam_weights_pkey PRIMARY KEY (concept_id, exam_slug);


--
-- Name: concept_memory concept_memory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_memory
    ADD CONSTRAINT concept_memory_pkey PRIMARY KEY (id);


--
-- Name: concepts concepts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concepts
    ADD CONSTRAINT concepts_pkey PRIMARY KEY (id);


--
-- Name: concepts concepts_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concepts
    ADD CONSTRAINT concepts_slug_key UNIQUE (slug);


--
-- Name: content_documents content_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_documents
    ADD CONSTRAINT content_documents_pkey PRIMARY KEY (id);


--
-- Name: content_extracted_items content_extracted_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_extracted_items
    ADD CONSTRAINT content_extracted_items_pkey PRIMARY KEY (id);


--
-- Name: content_ingestion_jobs content_ingestion_jobs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_ingestion_jobs
    ADD CONSTRAINT content_ingestion_jobs_pkey PRIMARY KEY (id);


--
-- Name: content_review_events content_review_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_review_events
    ADD CONSTRAINT content_review_events_pkey PRIMARY KEY (id);


--
-- Name: content_sources content_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_sources
    ADD CONSTRAINT content_sources_pkey PRIMARY KEY (id);


--
-- Name: content_sources content_sources_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_sources
    ADD CONSTRAINT content_sources_slug_key UNIQUE (slug);


--
-- Name: daily_challenges daily_challenges_challenge_date_title_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_challenges
    ADD CONSTRAINT daily_challenges_challenge_date_title_key UNIQUE (challenge_date, title);


--
-- Name: daily_challenges daily_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_challenges
    ADD CONSTRAINT daily_challenges_pkey PRIMARY KEY (id);


--
-- Name: daily_missions daily_missions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_missions
    ADD CONSTRAINT daily_missions_pkey PRIMARY KEY (id);


--
-- Name: daily_missions daily_missions_user_id_mission_date_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_missions
    ADD CONSTRAINT daily_missions_user_id_mission_date_key UNIQUE (user_id, mission_date);


--
-- Name: document_concepts document_concepts_knowledge_id_concept_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_concepts
    ADD CONSTRAINT document_concepts_knowledge_id_concept_key_key UNIQUE (knowledge_id, concept_key);


--
-- Name: document_concepts document_concepts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_concepts
    ADD CONSTRAINT document_concepts_pkey PRIMARY KEY (id);


--
-- Name: document_knowledge document_knowledge_document_id_agent_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_knowledge
    ADD CONSTRAINT document_knowledge_document_id_agent_version_key UNIQUE (document_id, agent_version);


--
-- Name: document_knowledge document_knowledge_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_knowledge
    ADD CONSTRAINT document_knowledge_pkey PRIMARY KEY (id);


--
-- Name: document_questions document_questions_knowledge_id_question_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_questions
    ADD CONSTRAINT document_questions_knowledge_id_question_key_key UNIQUE (knowledge_id, question_key);


--
-- Name: document_questions document_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_questions
    ADD CONSTRAINT document_questions_pkey PRIMARY KEY (id);


--
-- Name: exam_architect_runs exam_architect_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_architect_runs
    ADD CONSTRAINT exam_architect_runs_pkey PRIMARY KEY (id);


--
-- Name: exam_bookmarks exam_bookmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_bookmarks
    ADD CONSTRAINT exam_bookmarks_pkey PRIMARY KEY (id);


--
-- Name: exam_bookmarks exam_bookmarks_user_id_exam_id_item_type_item_ref_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_bookmarks
    ADD CONSTRAINT exam_bookmarks_user_id_exam_id_item_type_item_ref_key UNIQUE (user_id, exam_id, item_type, item_ref);


--
-- Name: exam_categories exam_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_categories
    ADD CONSTRAINT exam_categories_pkey PRIMARY KEY (id);


--
-- Name: exam_categories exam_categories_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_categories
    ADD CONSTRAINT exam_categories_slug_key UNIQUE (slug);


--
-- Name: exam_chapters exam_chapters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_chapters
    ADD CONSTRAINT exam_chapters_pkey PRIMARY KEY (id);


--
-- Name: exam_cutoffs exam_cutoffs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_cutoffs
    ADD CONSTRAINT exam_cutoffs_pkey PRIMARY KEY (id);


--
-- Name: exam_eligibility_rules exam_eligibility_rules_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_eligibility_rules
    ADD CONSTRAINT exam_eligibility_rules_pkey PRIMARY KEY (id);


--
-- Name: exam_embeddings exam_embeddings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_embeddings
    ADD CONSTRAINT exam_embeddings_pkey PRIMARY KEY (id);


--
-- Name: exam_intelligence exam_intelligence_exam_id_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_intelligence
    ADD CONSTRAINT exam_intelligence_exam_id_version_key UNIQUE (exam_id, version);


--
-- Name: exam_intelligence exam_intelligence_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_intelligence
    ADD CONSTRAINT exam_intelligence_pkey PRIMARY KEY (id);


--
-- Name: exam_knowledge_graph exam_knowledge_graph_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_knowledge_graph
    ADD CONSTRAINT exam_knowledge_graph_pkey PRIMARY KEY (id);


--
-- Name: exam_notifications exam_notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_notifications
    ADD CONSTRAINT exam_notifications_pkey PRIMARY KEY (id);


--
-- Name: exam_roadmap_milestones exam_roadmap_milestones_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_roadmap_milestones
    ADD CONSTRAINT exam_roadmap_milestones_pkey PRIMARY KEY (id);


--
-- Name: exam_subjects exam_subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_pkey PRIMARY KEY (id);


--
-- Name: exam_topics exam_topics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_topics
    ADD CONSTRAINT exam_topics_pkey PRIMARY KEY (id);


--
-- Name: exam_vacancies exam_vacancies_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_vacancies
    ADD CONSTRAINT exam_vacancies_pkey PRIMARY KEY (id);


--
-- Name: exams exams_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_pkey PRIMARY KEY (id);


--
-- Name: exams exams_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_slug_key UNIQUE (slug);


--
-- Name: flashcards flashcards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flashcards
    ADD CONSTRAINT flashcards_pkey PRIMARY KEY (id);


--
-- Name: leaderboard_snapshots leaderboard_snapshots_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.leaderboard_snapshots
    ADD CONSTRAINT leaderboard_snapshots_pkey PRIMARY KEY (id);


--
-- Name: learner_stats learner_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learner_stats
    ADD CONSTRAINT learner_stats_pkey PRIMARY KEY (user_id);


--
-- Name: learning_assets learning_assets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_assets
    ADD CONSTRAINT learning_assets_pkey PRIMARY KEY (id);


--
-- Name: learning_classification_queue learning_classification_queue_event_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_classification_queue
    ADD CONSTRAINT learning_classification_queue_event_id_key UNIQUE (event_id);


--
-- Name: learning_classification_queue learning_classification_queue_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_classification_queue
    ADD CONSTRAINT learning_classification_queue_pkey PRIMARY KEY (id);


--
-- Name: learning_classifications learning_classifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_classifications
    ADD CONSTRAINT learning_classifications_pkey PRIMARY KEY (id);


--
-- Name: learning_edges learning_edges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_edges
    ADD CONSTRAINT learning_edges_pkey PRIMARY KEY (id);


--
-- Name: learning_events learning_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_events
    ADD CONSTRAINT learning_events_pkey PRIMARY KEY (id);


--
-- Name: learning_insights learning_insights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_insights
    ADD CONSTRAINT learning_insights_pkey PRIMARY KEY (id);


--
-- Name: learning_objects learning_objects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_objects
    ADD CONSTRAINT learning_objects_pkey PRIMARY KEY (id);


--
-- Name: learning_sessions learning_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sessions
    ADD CONSTRAINT learning_sessions_pkey PRIMARY KEY (id);


--
-- Name: mistakes mistakes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mistakes
    ADD CONSTRAINT mistakes_pkey PRIMARY KEY (id);


--
-- Name: mistakes mistakes_user_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mistakes
    ADD CONSTRAINT mistakes_user_id_question_id_key UNIQUE (user_id, question_id);


--
-- Name: mock_blueprint_versions mock_blueprint_versions_blueprint_id_version_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprint_versions
    ADD CONSTRAINT mock_blueprint_versions_blueprint_id_version_key UNIQUE (blueprint_id, version);


--
-- Name: mock_blueprint_versions mock_blueprint_versions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprint_versions
    ADD CONSTRAINT mock_blueprint_versions_pkey PRIMARY KEY (id);


--
-- Name: mock_blueprints mock_blueprints_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprints
    ADD CONSTRAINT mock_blueprints_pkey PRIMARY KEY (id);


--
-- Name: notification_ingestion_runs notification_ingestion_runs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_ingestion_runs
    ADD CONSTRAINT notification_ingestion_runs_pkey PRIMARY KEY (id);


--
-- Name: notification_ingestion_sources notification_ingestion_sources_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_ingestion_sources
    ADD CONSTRAINT notification_ingestion_sources_pkey PRIMARY KEY (id);


--
-- Name: notification_ingestion_sources notification_ingestion_sources_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_ingestion_sources
    ADD CONSTRAINT notification_ingestion_sources_slug_key UNIQUE (slug);


--
-- Name: notification_preferences notification_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_pkey PRIMARY KEY (user_id);


--
-- Name: nova_goals nova_goals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_goals
    ADD CONSTRAINT nova_goals_pkey PRIMARY KEY (id);


--
-- Name: nova_messages nova_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_messages
    ADD CONSTRAINT nova_messages_pkey PRIMARY KEY (id);


--
-- Name: nova_recommendations nova_recommendations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_recommendations
    ADD CONSTRAINT nova_recommendations_pkey PRIMARY KEY (id);


--
-- Name: nova_sessions nova_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_sessions
    ADD CONSTRAINT nova_sessions_pkey PRIMARY KEY (id);


--
-- Name: pdf_chunks pdf_chunks_document_id_chunk_index_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_chunks
    ADD CONSTRAINT pdf_chunks_document_id_chunk_index_key UNIQUE (document_id, chunk_index);


--
-- Name: pdf_chunks pdf_chunks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_chunks
    ADD CONSTRAINT pdf_chunks_pkey PRIMARY KEY (id);


--
-- Name: pdf_documents pdf_documents_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_documents
    ADD CONSTRAINT pdf_documents_pkey PRIMARY KEY (id);


--
-- Name: pdf_documents pdf_documents_user_id_storage_path_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_documents
    ADD CONSTRAINT pdf_documents_user_id_storage_path_key UNIQUE (user_id, storage_path);


--
-- Name: pdf_reading_progress pdf_reading_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_reading_progress
    ADD CONSTRAINT pdf_reading_progress_pkey PRIMARY KEY (id);


--
-- Name: pdf_reading_progress pdf_reading_progress_user_id_document_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_reading_progress
    ADD CONSTRAINT pdf_reading_progress_user_id_document_id_key UNIQUE (user_id, document_id);


--
-- Name: pdf_search_history pdf_search_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_search_history
    ADD CONSTRAINT pdf_search_history_pkey PRIMARY KEY (id);


--
-- Name: pdf_sections pdf_sections_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_sections
    ADD CONSTRAINT pdf_sections_pkey PRIMARY KEY (id);


--
-- Name: pdf_selection_marks pdf_selection_marks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_selection_marks
    ADD CONSTRAINT pdf_selection_marks_pkey PRIMARY KEY (id);


--
-- Name: profiles profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_pkey PRIMARY KEY (id);


--
-- Name: pyq_bookmarks pyq_bookmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_bookmarks
    ADD CONSTRAINT pyq_bookmarks_pkey PRIMARY KEY (id);


--
-- Name: pyq_bookmarks pyq_bookmarks_user_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_bookmarks
    ADD CONSTRAINT pyq_bookmarks_user_id_question_id_key UNIQUE (user_id, question_id);


--
-- Name: pyq_clusters pyq_clusters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_pkey PRIMARY KEY (id);


--
-- Name: pyq_concept_weights pyq_concept_weights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_pkey PRIMARY KEY (id);


--
-- Name: pyq_embeddings pyq_embeddings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_embeddings
    ADD CONSTRAINT pyq_embeddings_pkey PRIMARY KEY (question_id);


--
-- Name: pyq_flags pyq_flags_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_flags
    ADD CONSTRAINT pyq_flags_pkey PRIMARY KEY (id);


--
-- Name: pyq_flags pyq_flags_user_id_question_id_flag_type_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_flags
    ADD CONSTRAINT pyq_flags_user_id_question_id_flag_type_key UNIQUE (user_id, question_id, flag_type);


--
-- Name: pyq_papers pyq_papers_exam_id_year_paper_name_shift_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_papers
    ADD CONSTRAINT pyq_papers_exam_id_year_paper_name_shift_key UNIQUE (exam_id, year, paper_name, shift);


--
-- Name: pyq_papers pyq_papers_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_papers
    ADD CONSTRAINT pyq_papers_pkey PRIMARY KEY (id);


--
-- Name: pyq_practice_sessions pyq_practice_sessions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_practice_sessions
    ADD CONSTRAINT pyq_practice_sessions_pkey PRIMARY KEY (id);


--
-- Name: pyq_question_clusters pyq_question_clusters_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_question_clusters
    ADD CONSTRAINT pyq_question_clusters_pkey PRIMARY KEY (question_id, cluster_id);


--
-- Name: pyq_questions pyq_questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_pkey PRIMARY KEY (id);


--
-- Name: pyq_session_attempts pyq_session_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_session_attempts
    ADD CONSTRAINT pyq_session_attempts_pkey PRIMARY KEY (id);


--
-- Name: pyq_session_attempts pyq_session_attempts_session_id_question_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_session_attempts
    ADD CONSTRAINT pyq_session_attempts_session_id_question_id_key UNIQUE (session_id, question_id);


--
-- Name: pyq_yearly_stats pyq_yearly_stats_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_yearly_stats
    ADD CONSTRAINT pyq_yearly_stats_pkey PRIMARY KEY (id);


--
-- Name: quest_attempts quest_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_attempts
    ADD CONSTRAINT quest_attempts_pkey PRIMARY KEY (id);


--
-- Name: quest_definitions quest_definitions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_definitions
    ADD CONSTRAINT quest_definitions_pkey PRIMARY KEY (id);


--
-- Name: quest_room_results quest_room_results_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_room_results
    ADD CONSTRAINT quest_room_results_pkey PRIMARY KEY (id);


--
-- Name: questions questions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_pkey PRIMARY KEY (id);


--
-- Name: quiz_attempts quiz_attempts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_pkey PRIMARY KEY (id);


--
-- Name: quizzes quizzes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_pkey PRIMARY KEY (id);


--
-- Name: raman_analytics_events raman_analytics_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_analytics_events
    ADD CONSTRAINT raman_analytics_events_pkey PRIMARY KEY (id);


--
-- Name: raman_artifacts raman_artifacts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_artifacts
    ADD CONSTRAINT raman_artifacts_pkey PRIMARY KEY (id);


--
-- Name: raman_conversations raman_conversations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_conversations
    ADD CONSTRAINT raman_conversations_pkey PRIMARY KEY (id);


--
-- Name: raman_messages raman_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_messages
    ADD CONSTRAINT raman_messages_pkey PRIMARY KEY (id);


--
-- Name: raman_priority_scores raman_priority_scores_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_priority_scores
    ADD CONSTRAINT raman_priority_scores_pkey PRIMARY KEY (id);


--
-- Name: raman_priority_scores raman_priority_scores_user_id_concept_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_priority_scores
    ADD CONSTRAINT raman_priority_scores_user_id_concept_id_key UNIQUE (user_id, concept_id);


--
-- Name: raman_rate_buckets raman_rate_buckets_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_rate_buckets
    ADD CONSTRAINT raman_rate_buckets_pkey PRIMARY KEY (user_id, bucket);


--
-- Name: raman_user_memory raman_user_memory_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_user_memory
    ADD CONSTRAINT raman_user_memory_pkey PRIMARY KEY (id);


--
-- Name: reader_annotations reader_annotations_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_annotations
    ADD CONSTRAINT reader_annotations_pkey PRIMARY KEY (id);


--
-- Name: reader_bookmarks reader_bookmarks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_bookmarks
    ADD CONSTRAINT reader_bookmarks_pkey PRIMARY KEY (id);


--
-- Name: reader_events reader_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_events
    ADD CONSTRAINT reader_events_pkey PRIMARY KEY (id);


--
-- Name: reader_highlights reader_highlights_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_highlights
    ADD CONSTRAINT reader_highlights_pkey PRIMARY KEY (id);


--
-- Name: recovery_tasks recovery_tasks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.recovery_tasks
    ADD CONSTRAINT recovery_tasks_pkey PRIMARY KEY (id);


--
-- Name: referral_attributions referral_attributions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_attributions
    ADD CONSTRAINT referral_attributions_pkey PRIMARY KEY (id);


--
-- Name: referral_campaigns referral_campaigns_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_campaigns
    ADD CONSTRAINT referral_campaigns_key_key UNIQUE (key);


--
-- Name: referral_campaigns referral_campaigns_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_campaigns
    ADD CONSTRAINT referral_campaigns_pkey PRIMARY KEY (id);


--
-- Name: referral_codes referral_codes_code_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_code_key UNIQUE (code);


--
-- Name: referral_codes referral_codes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_pkey PRIMARY KEY (id);


--
-- Name: referral_codes referral_codes_user_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_user_id_key UNIQUE (user_id);


--
-- Name: referral_events referral_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_events
    ADD CONSTRAINT referral_events_pkey PRIMARY KEY (id);


--
-- Name: referral_fraud_signals referral_fraud_signals_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_fraud_signals
    ADD CONSTRAINT referral_fraud_signals_pkey PRIMARY KEY (id);


--
-- Name: referral_invites referral_invites_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_invites
    ADD CONSTRAINT referral_invites_pkey PRIMARY KEY (id);


--
-- Name: referral_landing_events referral_landing_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_landing_events
    ADD CONSTRAINT referral_landing_events_pkey PRIMARY KEY (id);


--
-- Name: referral_progress referral_progress_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_progress
    ADD CONSTRAINT referral_progress_pkey PRIMARY KEY (user_id);


--
-- Name: referral_rewards referral_rewards_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_rewards
    ADD CONSTRAINT referral_rewards_pkey PRIMARY KEY (id);


--
-- Name: referral_share_events referral_share_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_share_events
    ADD CONSTRAINT referral_share_events_pkey PRIMARY KEY (id);


--
-- Name: reward_catalog reward_catalog_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reward_catalog
    ADD CONSTRAINT reward_catalog_key_key UNIQUE (key);


--
-- Name: reward_catalog reward_catalog_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reward_catalog
    ADD CONSTRAINT reward_catalog_pkey PRIMARY KEY (id);


--
-- Name: role_audit_log role_audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_audit_log
    ADD CONSTRAINT role_audit_log_pkey PRIMARY KEY (id);


--
-- Name: smart_flashcard_reviews smart_flashcard_reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smart_flashcard_reviews
    ADD CONSTRAINT smart_flashcard_reviews_pkey PRIMARY KEY (id);


--
-- Name: smart_flashcard_reviews smart_flashcard_reviews_user_id_flashcard_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smart_flashcard_reviews
    ADD CONSTRAINT smart_flashcard_reviews_user_id_flashcard_id_key UNIQUE (user_id, flashcard_id);


--
-- Name: student_ambassador_levels student_ambassador_levels_key_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_ambassador_levels
    ADD CONSTRAINT student_ambassador_levels_key_key UNIQUE (key);


--
-- Name: student_ambassador_levels student_ambassador_levels_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_ambassador_levels
    ADD CONSTRAINT student_ambassador_levels_pkey PRIMARY KEY (id);


--
-- Name: student_profile student_profile_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.student_profile
    ADD CONSTRAINT student_profile_pkey PRIMARY KEY (user_id);


--
-- Name: study_notes study_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_notes
    ADD CONSTRAINT study_notes_pkey PRIMARY KEY (id);


--
-- Name: study_plan_items study_plan_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plan_items
    ADD CONSTRAINT study_plan_items_pkey PRIMARY KEY (id);


--
-- Name: study_plans study_plans_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_pkey PRIMARY KEY (id);


--
-- Name: subjects subjects_category_id_slug_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_category_id_slug_key UNIQUE (category_id, slug);


--
-- Name: subjects subjects_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_pkey PRIMARY KEY (id);


--
-- Name: user_achievements user_achievements_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT user_achievements_pkey PRIMARY KEY (id);


--
-- Name: user_achievements user_achievements_user_id_achievement_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT user_achievements_user_id_achievement_id_key UNIQUE (user_id, achievement_id);


--
-- Name: user_badges user_badges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_pkey PRIMARY KEY (id);


--
-- Name: user_badges user_badges_user_id_badge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_id_badge_id_key UNIQUE (user_id, badge_id);


--
-- Name: user_concept_mastery user_concept_mastery_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_concept_mastery
    ADD CONSTRAINT user_concept_mastery_pkey PRIMARY KEY (user_id, concept_id);


--
-- Name: user_daily_ai_challenges user_daily_ai_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_ai_challenges
    ADD CONSTRAINT user_daily_ai_challenges_pkey PRIMARY KEY (id);


--
-- Name: user_daily_challenges user_daily_challenges_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_challenges
    ADD CONSTRAINT user_daily_challenges_pkey PRIMARY KEY (id);


--
-- Name: user_daily_challenges user_daily_challenges_user_id_challenge_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_challenges
    ADD CONSTRAINT user_daily_challenges_user_id_challenge_id_key UNIQUE (user_id, challenge_id);


--
-- Name: user_exam_history user_exam_history_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_history
    ADD CONSTRAINT user_exam_history_pkey PRIMARY KEY (id);


--
-- Name: user_exam_secondary user_exam_secondary_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_secondary
    ADD CONSTRAINT user_exam_secondary_pkey PRIMARY KEY (user_id, exam_id);


--
-- Name: user_exam_selection user_exam_selection_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_pkey PRIMARY KEY (user_id);


--
-- Name: user_kv_store user_kv_store_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_kv_store
    ADD CONSTRAINT user_kv_store_pkey PRIMARY KEY (user_id, namespace, key);


--
-- Name: user_roles user_roles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_pkey PRIMARY KEY (id);


--
-- Name: user_roles user_roles_user_id_role_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_role_key UNIQUE (user_id, role);


--
-- Name: user_streaks user_streaks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streaks
    ADD CONSTRAINT user_streaks_pkey PRIMARY KEY (user_id);


--
-- Name: user_xp user_xp_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_xp
    ADD CONSTRAINT user_xp_pkey PRIMARY KEY (user_id);


--
-- Name: worker_metrics worker_metrics_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.worker_metrics
    ADD CONSTRAINT worker_metrics_pkey PRIMARY KEY (id);


--
-- Name: xp_events xp_events_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_events
    ADD CONSTRAINT xp_events_pkey PRIMARY KEY (id);


--
-- Name: admin_impersonation_actor_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_impersonation_actor_idx ON public.admin_impersonation_sessions USING btree (actor_id, started_at DESC);


--
-- Name: admin_invitations_email_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_invitations_email_idx ON public.admin_invitations USING btree (lower(email));


--
-- Name: admin_invitations_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_invitations_status_idx ON public.admin_invitations USING btree (status);


--
-- Name: admin_security_events_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_security_events_created_idx ON public.admin_security_events USING btree (created_at DESC);


--
-- Name: admin_security_events_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_security_events_type_idx ON public.admin_security_events USING btree (event_type, created_at DESC);


--
-- Name: agent_job_events_job_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_job_events_job_idx ON public.agent_job_events USING btree (job_id, created_at DESC);


--
-- Name: agent_jobs_lease_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_jobs_lease_idx ON public.agent_jobs USING btree (status, scheduled_for) WHERE (status = ANY (ARRAY['queued'::text, 'running'::text]));


--
-- Name: agent_jobs_user_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX agent_jobs_user_status_idx ON public.agent_jobs USING btree (user_id, status, created_at DESC);


--
-- Name: ai_flashcard_reviews_next_review_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_flashcard_reviews_next_review_idx ON public.ai_flashcard_reviews USING btree (user_id, next_review_at);


--
-- Name: ai_flashcards_source_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_flashcards_source_idx ON public.ai_flashcards USING btree (user_id, source_type, source_id);


--
-- Name: ai_notes_folder_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_notes_folder_idx ON public.ai_notes USING btree (folder_id);


--
-- Name: ai_notes_tags_gin_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_notes_tags_gin_idx ON public.ai_notes USING gin (tags);


--
-- Name: ai_notes_user_favorited_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_notes_user_favorited_idx ON public.ai_notes USING btree (user_id, favorited);


--
-- Name: ai_notes_user_last_opened_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_notes_user_last_opened_idx ON public.ai_notes USING btree (user_id, last_opened_at DESC NULLS LAST);


--
-- Name: ai_notes_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_notes_user_updated_idx ON public.ai_notes USING btree (user_id, updated_at DESC);


--
-- Name: ai_response_ratings_surface_ref_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_response_ratings_surface_ref_idx ON public.ai_response_ratings USING btree (surface, ref_id);


--
-- Name: ai_response_ratings_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ai_response_ratings_user_idx ON public.ai_response_ratings USING btree (user_id, created_at DESC);


--
-- Name: answer_confidence_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX answer_confidence_user_idx ON public.answer_confidence USING btree (user_id, created_at DESC);


--
-- Name: architect_runs_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX architect_runs_exam_idx ON public.exam_architect_runs USING btree (exam_id);


--
-- Name: architect_runs_started_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX architect_runs_started_idx ON public.exam_architect_runs USING btree (started_at DESC);


--
-- Name: architect_runs_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX architect_runs_status_idx ON public.exam_architect_runs USING btree (status);


--
-- Name: beta_feedback_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX beta_feedback_status_idx ON public.beta_feedback USING btree (status, created_at DESC);


--
-- Name: beta_feedback_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX beta_feedback_user_idx ON public.beta_feedback USING btree (user_id, created_at DESC);


--
-- Name: beta_referrals_code_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX beta_referrals_code_idx ON public.beta_referrals USING btree (code);


--
-- Name: beta_referrals_referrer_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX beta_referrals_referrer_idx ON public.beta_referrals USING btree (referrer_id);


--
-- Name: concept_edges_from_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX concept_edges_from_idx ON public.concept_edges USING btree (from_concept);


--
-- Name: concept_edges_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX concept_edges_to_idx ON public.concept_edges USING btree (to_concept);


--
-- Name: concept_memory_next_review_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX concept_memory_next_review_idx ON public.concept_memory USING btree (user_id, next_review_at);


--
-- Name: concept_memory_unique_concept; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX concept_memory_unique_concept ON public.concept_memory USING btree (user_id, concept_id);


--
-- Name: concepts_chapter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX concepts_chapter_idx ON public.concepts USING btree (chapter);


--
-- Name: concepts_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX concepts_subject_idx ON public.concepts USING btree (subject);


--
-- Name: content_documents_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_documents_exam_idx ON public.content_documents USING btree (exam);


--
-- Name: content_documents_review_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_documents_review_status_idx ON public.content_documents USING btree (review_status);


--
-- Name: content_documents_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_documents_status_idx ON public.content_documents USING btree (status);


--
-- Name: content_documents_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_documents_subject_idx ON public.content_documents USING btree (subject);


--
-- Name: content_documents_uploaded_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_documents_uploaded_idx ON public.content_documents USING btree (uploaded_by);


--
-- Name: content_ingestion_jobs_heartbeat_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_ingestion_jobs_heartbeat_idx ON public.content_ingestion_jobs USING btree (last_heartbeat) WHERE (status = ANY (ARRAY['leased'::text, 'running'::text, 'retrying'::text]));


--
-- Name: content_review_events_document_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX content_review_events_document_idx ON public.content_review_events USING btree (document_id, created_at DESC);


--
-- Name: ekg_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ekg_exam_idx ON public.exam_knowledge_graph USING btree (exam_id);


--
-- Name: ekg_from_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ekg_from_idx ON public.exam_knowledge_graph USING btree (from_node_key);


--
-- Name: ekg_intel_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ekg_intel_idx ON public.exam_knowledge_graph USING btree (intelligence_id);


--
-- Name: ekg_relation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ekg_relation_idx ON public.exam_knowledge_graph USING btree (relation_type);


--
-- Name: ekg_to_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ekg_to_idx ON public.exam_knowledge_graph USING btree (to_node_key);


--
-- Name: exam_chapters_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_chapters_subject_idx ON public.exam_chapters USING btree (subject_id);


--
-- Name: exam_embeddings_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_embeddings_exam_idx ON public.exam_embeddings USING btree (exam_id);


--
-- Name: exam_embeddings_intel_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_embeddings_intel_idx ON public.exam_embeddings USING btree (intelligence_id);


--
-- Name: exam_embeddings_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_embeddings_type_idx ON public.exam_embeddings USING btree (node_type);


--
-- Name: exam_intelligence_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_intelligence_exam_idx ON public.exam_intelligence USING btree (exam_id);


--
-- Name: exam_intelligence_latest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_intelligence_latest_idx ON public.exam_intelligence USING btree (exam_id) WHERE (is_latest = true);


--
-- Name: exam_intelligence_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_intelligence_status_idx ON public.exam_intelligence USING btree (status);


--
-- Name: exam_notifications_content_hash_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX exam_notifications_content_hash_key ON public.exam_notifications USING btree (content_hash) WHERE (content_hash IS NOT NULL);


--
-- Name: exam_subjects_exam_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_subjects_exam_idx ON public.exam_subjects USING btree (exam_id);


--
-- Name: exam_topics_chapter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exam_topics_chapter_idx ON public.exam_topics USING btree (chapter_id);


--
-- Name: exams_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX exams_category_idx ON public.exams USING btree (category_id);


--
-- Name: extracted_document_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX extracted_document_idx ON public.content_extracted_items USING btree (document_id, ordinal);


--
-- Name: extracted_embedding_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX extracted_embedding_idx ON public.content_extracted_items USING hnsw (embedding public.vector_cosine_ops);


--
-- Name: extracted_kind_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX extracted_kind_idx ON public.content_extracted_items USING btree (kind);


--
-- Name: extracted_parent_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX extracted_parent_idx ON public.content_extracted_items USING btree (parent_id);


--
-- Name: idx_admin_notif_email_pending; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_notif_email_pending ON public.admin_notifications USING btree (email_status, created_at) WHERE (email_status = 'pending'::text);


--
-- Name: idx_admin_notif_user_unread; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_admin_notif_user_unread ON public.admin_notifications USING btree (user_id, created_at DESC) WHERE (read_at IS NULL);


--
-- Name: idx_ai_quiz_gen_quiz; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_quiz_gen_quiz ON public.ai_quiz_generations USING btree (generated_quiz_id);


--
-- Name: idx_ai_quiz_gen_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_quiz_gen_user ON public.ai_quiz_generations USING btree (user_id, created_at DESC);


--
-- Name: idx_ai_tutor_messages_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_tutor_messages_session ON public.ai_tutor_messages USING btree (session_id, created_at);


--
-- Name: idx_ai_tutor_messages_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_tutor_messages_user ON public.ai_tutor_messages USING btree (user_id, created_at DESC);


--
-- Name: idx_ai_tutor_sessions_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_tutor_sessions_subject ON public.ai_tutor_sessions USING btree (subject_id);


--
-- Name: idx_ai_tutor_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ai_tutor_sessions_user ON public.ai_tutor_sessions USING btree (user_id, created_at DESC);


--
-- Name: idx_aifc_deck; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aifc_deck ON public.ai_flashcards USING btree (deck_id);


--
-- Name: idx_aifcd_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aifcd_user ON public.ai_flashcard_decks USING btree (user_id);


--
-- Name: idx_aifcr_deck; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aifcr_deck ON public.ai_flashcard_reviews USING btree (deck_id);


--
-- Name: idx_aifcr_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_aifcr_user ON public.ai_flashcard_reviews USING btree (user_id);


--
-- Name: idx_bp_versions_blueprint; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_bp_versions_blueprint ON public.mock_blueprint_versions USING btree (blueprint_id, version DESC);


--
-- Name: idx_celeb_user_unseen; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_celeb_user_unseen ON public.celebration_events USING btree (user_id) WHERE (seen_at IS NULL);


--
-- Name: idx_certificates_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_certificates_category ON public.certificates USING btree (category_id);


--
-- Name: idx_certificates_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_certificates_user ON public.certificates USING btree (user_id);


--
-- Name: idx_cm_community; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cm_community ON public.community_memberships USING btree (community_id);


--
-- Name: idx_cm_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_cm_user ON public.community_memberships USING btree (user_id);


--
-- Name: idx_communities_kind; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_communities_kind ON public.communities USING btree (kind);


--
-- Name: idx_document_concepts_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_concepts_document ON public.document_concepts USING btree (document_id);


--
-- Name: idx_document_concepts_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_concepts_subject ON public.document_concepts USING btree (subject);


--
-- Name: idx_document_concepts_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_concepts_user ON public.document_concepts USING btree (user_id);


--
-- Name: idx_document_knowledge_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_knowledge_document ON public.document_knowledge USING btree (document_id);


--
-- Name: idx_document_knowledge_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_knowledge_status ON public.document_knowledge USING btree (status);


--
-- Name: idx_document_knowledge_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_knowledge_user ON public.document_knowledge USING btree (user_id);


--
-- Name: idx_document_questions_document; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_questions_document ON public.document_questions USING btree (document_id);


--
-- Name: idx_document_questions_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_questions_exam ON public.document_questions USING btree (exam);


--
-- Name: idx_document_questions_pyq; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_questions_pyq ON public.document_questions USING btree (is_pyq);


--
-- Name: idx_document_questions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_document_questions_user ON public.document_questions USING btree (user_id);


--
-- Name: idx_exam_bookmarks_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_bookmarks_user ON public.exam_bookmarks USING btree (user_id, exam_id);


--
-- Name: idx_exam_cutoffs_exam_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_cutoffs_exam_year ON public.exam_cutoffs USING btree (exam_id, year DESC);


--
-- Name: idx_exam_eligibility_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_eligibility_exam ON public.exam_eligibility_rules USING btree (exam_id, priority);


--
-- Name: idx_exam_notifications_app_window; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_notifications_app_window ON public.exam_notifications USING btree (application_start, application_end);


--
-- Name: idx_exam_notifications_event_date; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_notifications_event_date ON public.exam_notifications USING btree (event_date);


--
-- Name: idx_exam_notifications_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_notifications_exam ON public.exam_notifications USING btree (exam_id);


--
-- Name: idx_exam_notifications_provider; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_notifications_provider ON public.exam_notifications USING btree (source_provider);


--
-- Name: idx_exam_notifications_status_published; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_notifications_status_published ON public.exam_notifications USING btree (status, published_at DESC);


--
-- Name: idx_exam_roadmap_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_roadmap_exam ON public.exam_roadmap_milestones USING btree (exam_id, sort_order);


--
-- Name: idx_exam_vacancies_exam_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_exam_vacancies_exam_year ON public.exam_vacancies USING btree (exam_id, year DESC);


--
-- Name: idx_extracted_pyq_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_extracted_pyq_status ON public.content_extracted_items USING btree (promotion_status) WHERE (kind = 'pyq'::text);


--
-- Name: idx_flashcards_chapter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_flashcards_chapter ON public.flashcards USING btree (chapter_id);


--
-- Name: idx_flashcards_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_flashcards_subject ON public.flashcards USING btree (subject_id);


--
-- Name: idx_ingestion_runs_source_started; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ingestion_runs_source_started ON public.notification_ingestion_runs USING btree (source_slug, started_at DESC);


--
-- Name: idx_mock_blueprints_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mock_blueprints_exam ON public.mock_blueprints USING btree (user_id, exam_id);


--
-- Name: idx_mock_blueprints_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mock_blueprints_status ON public.mock_blueprints USING btree (user_id, status);


--
-- Name: idx_mock_blueprints_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_mock_blueprints_user ON public.mock_blueprints USING btree (user_id, updated_at DESC);


--
-- Name: idx_nova_recs_chapter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nova_recs_chapter ON public.nova_recommendations USING btree (chapter_id);


--
-- Name: idx_nova_recs_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nova_recs_subject ON public.nova_recommendations USING btree (subject_id);


--
-- Name: idx_nova_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_nova_sessions_user ON public.nova_sessions USING btree (user_id, created_at DESC);


--
-- Name: idx_pyq_attempts_session; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_attempts_session ON public.pyq_session_attempts USING btree (session_id, question_index);


--
-- Name: idx_pyq_attempts_user_q; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_attempts_user_q ON public.pyq_session_attempts USING btree (user_id, question_id);


--
-- Name: idx_pyq_bookmarks_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_bookmarks_user ON public.pyq_bookmarks USING btree (user_id, created_at DESC);


--
-- Name: idx_pyq_clusters_concept; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_clusters_concept ON public.pyq_clusters USING btree (concept_id);


--
-- Name: idx_pyq_clusters_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_clusters_exam ON public.pyq_clusters USING btree (exam_id);


--
-- Name: idx_pyq_cw_exam_importance; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_cw_exam_importance ON public.pyq_concept_weights USING btree (exam_id, predicted_importance DESC);


--
-- Name: idx_pyq_embeddings_hnsw; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_embeddings_hnsw ON public.pyq_embeddings USING hnsw (embedding public.vector_cosine_ops);


--
-- Name: idx_pyq_flags_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_flags_user ON public.pyq_flags USING btree (user_id, created_at DESC);


--
-- Name: idx_pyq_papers_exam_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_papers_exam_year ON public.pyq_papers USING btree (exam_id, year DESC);


--
-- Name: idx_pyq_q_ai; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_ai ON public.pyq_questions USING btree (is_ai_generated);


--
-- Name: idx_pyq_q_difficulty; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_difficulty ON public.pyq_questions USING btree (difficulty);


--
-- Name: idx_pyq_q_exam; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_exam ON public.pyq_questions USING btree (exam_id);


--
-- Name: idx_pyq_q_exam_chapter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_exam_chapter ON public.pyq_questions USING btree (exam_id, chapter);


--
-- Name: idx_pyq_q_exam_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_exam_subject ON public.pyq_questions USING btree (exam_id, subject);


--
-- Name: idx_pyq_q_exam_topic; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_exam_topic ON public.pyq_questions USING btree (exam_id, topic);


--
-- Name: idx_pyq_q_exam_year; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_exam_year ON public.pyq_questions USING btree (exam_id, year DESC);


--
-- Name: idx_pyq_q_stem_fts; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_stem_fts ON public.pyq_questions USING gin (to_tsvector('english'::regconfig, stem));


--
-- Name: idx_pyq_q_tags; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_q_tags ON public.pyq_questions USING gin (tags);


--
-- Name: idx_pyq_qc_cluster; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_qc_cluster ON public.pyq_question_clusters USING btree (cluster_id);


--
-- Name: idx_pyq_sessions_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_sessions_status ON public.pyq_practice_sessions USING btree (user_id, status);


--
-- Name: idx_pyq_sessions_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_pyq_sessions_user ON public.pyq_practice_sessions USING btree (user_id, created_at DESC);


--
-- Name: idx_questions_quiz_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_questions_quiz_order ON public.questions USING btree (quiz_id, sort_order);


--
-- Name: idx_quiz_attempts_quiz; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quiz_attempts_quiz ON public.quiz_attempts USING btree (quiz_id);


--
-- Name: idx_quiz_attempts_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quiz_attempts_user_time ON public.quiz_attempts USING btree (user_id, created_at DESC);


--
-- Name: idx_quizzes_chapter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quizzes_chapter ON public.quizzes USING btree (chapter_id);


--
-- Name: idx_quizzes_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_quizzes_subject ON public.quizzes USING btree (subject_id);


--
-- Name: idx_ref_attr_code; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ref_attr_code ON public.referral_attributions USING btree (referral_code);


--
-- Name: idx_ref_attr_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ref_attr_user ON public.referral_attributions USING btree (converted_user_id);


--
-- Name: idx_ref_attr_visitor; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ref_attr_visitor ON public.referral_attributions USING btree (visitor_hash);


--
-- Name: idx_ref_land_code_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ref_land_code_time ON public.referral_landing_events USING btree (referral_code, created_at DESC);


--
-- Name: idx_ref_share_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_ref_share_user_time ON public.referral_share_events USING btree (user_id, occurred_at DESC);


--
-- Name: idx_step_up_user_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_step_up_user_active ON public.admin_step_up_verifications USING btree (user_id, expires_at DESC) WHERE (consumed_at IS NULL);


--
-- Name: idx_study_notes_chapter; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_notes_chapter ON public.study_notes USING btree (chapter_id);


--
-- Name: idx_study_notes_subject; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_notes_subject ON public.study_notes USING btree (subject_id);


--
-- Name: idx_study_plan_items_plan; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_plan_items_plan ON public.study_plan_items USING btree (plan_id);


--
-- Name: idx_study_plan_items_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_plan_items_user ON public.study_plan_items USING btree (user_id);


--
-- Name: idx_study_plans_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_study_plans_user ON public.study_plans USING btree (user_id, created_at DESC);


--
-- Name: idx_xp_events_created; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_events_created ON public.xp_events USING btree (created_at DESC);


--
-- Name: idx_xp_events_user_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_xp_events_user_time ON public.xp_events USING btree (user_id, created_at DESC);


--
-- Name: jobs_document_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jobs_document_idx ON public.content_ingestion_jobs USING btree (document_id);


--
-- Name: jobs_leased_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jobs_leased_idx ON public.content_ingestion_jobs USING btree (leased_at) WHERE (status = 'leased'::text);


--
-- Name: jobs_ready_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jobs_ready_idx ON public.content_ingestion_jobs USING btree (status, priority, scheduled_at) WHERE (status = 'queued'::text);


--
-- Name: lcq_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX lcq_status_idx ON public.learning_classification_queue USING btree (status, queued_at);


--
-- Name: leaderboard_snap_scope_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX leaderboard_snap_scope_idx ON public.leaderboard_snapshots USING btree (scope, period, season, snapshot_at DESC);


--
-- Name: learning_assets_topic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_assets_topic_idx ON public.learning_assets USING btree (user_id, topic);


--
-- Name: learning_assets_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_assets_type_idx ON public.learning_assets USING btree (user_id, asset_type);


--
-- Name: learning_assets_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_assets_user_updated_idx ON public.learning_assets USING btree (user_id, updated_at DESC);


--
-- Name: learning_classifications_event_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_classifications_event_idx ON public.learning_classifications USING btree (event_id);


--
-- Name: learning_classifications_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_classifications_user_idx ON public.learning_classifications USING btree (user_id, classified_at DESC);


--
-- Name: learning_edges_source_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_edges_source_idx ON public.learning_edges USING btree (user_id, source_id, relation_type);


--
-- Name: learning_edges_target_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_edges_target_idx ON public.learning_edges USING btree (user_id, target_id, relation_type);


--
-- Name: learning_edges_unique_triple; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX learning_edges_unique_triple ON public.learning_edges USING btree (user_id, source_id, target_id, relation_type);


--
-- Name: learning_events_attempt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_attempt_idx ON public.learning_events USING btree (attempt_id);


--
-- Name: learning_events_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_session_idx ON public.learning_events USING btree (session_id) WHERE (session_id IS NOT NULL);


--
-- Name: learning_events_user_dedupe_uidx; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX learning_events_user_dedupe_uidx ON public.learning_events USING btree (user_id, dedupe_key) WHERE (dedupe_key IS NOT NULL);


--
-- Name: learning_events_user_occurred_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_occurred_idx ON public.learning_events USING btree (user_id, occurred_at DESC);


--
-- Name: learning_events_user_outcome_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_outcome_idx ON public.learning_events USING btree (user_id, outcome);


--
-- Name: learning_events_user_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_subject_idx ON public.learning_events USING btree (user_id, subject);


--
-- Name: learning_events_user_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_time_idx ON public.learning_events USING btree (user_id, occurred_at DESC);


--
-- Name: learning_events_user_topic_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_topic_idx ON public.learning_events USING btree (user_id, subject, topic);


--
-- Name: learning_events_user_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_events_user_type_idx ON public.learning_events USING btree (user_id, event_type);


--
-- Name: learning_insights_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_insights_user_created_idx ON public.learning_insights USING btree (user_id, created_at DESC);


--
-- Name: learning_objects_user_chapter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_objects_user_chapter_idx ON public.learning_objects USING btree (user_id, chapter);


--
-- Name: learning_objects_user_kind_external_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX learning_objects_user_kind_external_key ON public.learning_objects USING btree (user_id, kind, external_id) WHERE (external_id IS NOT NULL);


--
-- Name: learning_objects_user_kind_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_objects_user_kind_idx ON public.learning_objects USING btree (user_id, kind);


--
-- Name: learning_objects_user_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_objects_user_subject_idx ON public.learning_objects USING btree (user_id, subject);


--
-- Name: learning_sessions_user_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX learning_sessions_user_time_idx ON public.learning_sessions USING btree (user_id, started_at DESC);


--
-- Name: mistakes_user_next_review_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mistakes_user_next_review_idx ON public.mistakes USING btree (user_id, next_review_at);


--
-- Name: mistakes_user_subject_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX mistakes_user_subject_idx ON public.mistakes USING btree (user_id, subject);


--
-- Name: nova_goals_user_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX nova_goals_user_date_idx ON public.nova_goals USING btree (user_id, goal_date DESC);


--
-- Name: nova_messages_session_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX nova_messages_session_idx ON public.nova_messages USING btree (session_id, created_at);


--
-- Name: nova_recs_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX nova_recs_user_idx ON public.nova_recommendations USING btree (user_id, kind, priority DESC);


--
-- Name: pdf_chunks_doc_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_chunks_doc_idx ON public.pdf_chunks USING btree (document_id, chunk_index);


--
-- Name: pdf_chunks_embedding_hnsw; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_chunks_embedding_hnsw ON public.pdf_chunks USING hnsw (embedding public.vector_cosine_ops);


--
-- Name: pdf_chunks_kind_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_chunks_kind_idx ON public.pdf_chunks USING btree (document_id, kind);


--
-- Name: pdf_chunks_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_chunks_user_idx ON public.pdf_chunks USING btree (user_id);


--
-- Name: pdf_documents_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_documents_user_idx ON public.pdf_documents USING btree (user_id);


--
-- Name: pdf_search_history_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_search_history_user_idx ON public.pdf_search_history USING btree (user_id, document_id, created_at DESC);


--
-- Name: pdf_sections_doc_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_sections_doc_idx ON public.pdf_sections USING btree (document_id, sort_order);


--
-- Name: pdf_sections_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_sections_user_idx ON public.pdf_sections USING btree (user_id);


--
-- Name: pdf_selection_marks_user_doc_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX pdf_selection_marks_user_doc_idx ON public.pdf_selection_marks USING btree (user_id, document_id, page);


--
-- Name: profiles_onboarding_state_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX profiles_onboarding_state_idx ON public.profiles USING btree (id) WHERE ((onboarding_completed_at IS NULL) AND (onboarding_skipped_at IS NULL));


--
-- Name: quest_attempts_quest_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_attempts_quest_idx ON public.quest_attempts USING btree (quest_id);


--
-- Name: quest_attempts_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_attempts_user_idx ON public.quest_attempts USING btree (user_id);


--
-- Name: quest_definitions_owner_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_definitions_owner_idx ON public.quest_definitions USING btree (owner_id);


--
-- Name: quest_definitions_source_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_definitions_source_idx ON public.quest_definitions USING btree (source_kind, source_id);


--
-- Name: quest_room_results_attempt_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_room_results_attempt_idx ON public.quest_room_results USING btree (attempt_id);


--
-- Name: quest_room_results_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX quest_room_results_user_idx ON public.quest_room_results USING btree (user_id);


--
-- Name: raman_analytics_events_conversation_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_analytics_events_conversation_idx ON public.raman_analytics_events USING btree (conversation_id) WHERE (conversation_id IS NOT NULL);


--
-- Name: raman_analytics_events_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_analytics_events_type_idx ON public.raman_analytics_events USING btree (event_type);


--
-- Name: raman_analytics_events_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_analytics_events_user_created_idx ON public.raman_analytics_events USING btree (user_id, created_at DESC);


--
-- Name: raman_artifacts_conv_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_artifacts_conv_idx ON public.raman_artifacts USING btree (conversation_id);


--
-- Name: raman_artifacts_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_artifacts_user_idx ON public.raman_artifacts USING btree (user_id, updated_at DESC);


--
-- Name: raman_conversations_user_updated_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_conversations_user_updated_idx ON public.raman_conversations USING btree (user_id, updated_at DESC);


--
-- Name: raman_messages_conv_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_messages_conv_idx ON public.raman_messages USING btree (conversation_id, created_at);


--
-- Name: raman_messages_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_messages_user_idx ON public.raman_messages USING btree (user_id, created_at DESC);


--
-- Name: raman_priority_scores_user_score_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_priority_scores_user_score_idx ON public.raman_priority_scores USING btree (user_id, score DESC);


--
-- Name: raman_user_memory_user_pinned_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX raman_user_memory_user_pinned_idx ON public.raman_user_memory USING btree (user_id, pinned DESC, updated_at DESC);


--
-- Name: reader_annotations_user_note_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reader_annotations_user_note_idx ON public.reader_annotations USING btree (user_id, note_id, created_at DESC);


--
-- Name: reader_bookmarks_user_note_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reader_bookmarks_user_note_idx ON public.reader_bookmarks USING btree (user_id, note_id, pinned DESC, created_at DESC);


--
-- Name: reader_events_note_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reader_events_note_created_idx ON public.reader_events USING btree (note_id, created_at DESC);


--
-- Name: reader_events_user_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reader_events_user_created_idx ON public.reader_events USING btree (user_id, created_at DESC);


--
-- Name: reader_highlights_user_note_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reader_highlights_user_note_idx ON public.reader_highlights USING btree (user_id, note_id, created_at DESC);


--
-- Name: recovery_tasks_user_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX recovery_tasks_user_status_idx ON public.recovery_tasks USING btree (user_id, status, bucket);


--
-- Name: referral_events_name_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_events_name_idx ON public.referral_events USING btree (name);


--
-- Name: referral_events_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_events_user_idx ON public.referral_events USING btree (user_id);


--
-- Name: referral_fraud_referral_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_fraud_referral_idx ON public.referral_fraud_signals USING btree (referral_id);


--
-- Name: referral_invites_code_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_invites_code_idx ON public.referral_invites USING btree (referral_code);


--
-- Name: referral_invites_inviter_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_invites_inviter_idx ON public.referral_invites USING btree (inviter_id);


--
-- Name: referral_invites_signup_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_invites_signup_idx ON public.referral_invites USING btree (signup_user_id);


--
-- Name: referral_rewards_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX referral_rewards_user_idx ON public.referral_rewards USING btree (user_id);


--
-- Name: ucm_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ucm_status_idx ON public.user_concept_mastery USING btree (user_id, status);


--
-- Name: ucm_user_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX ucm_user_idx ON public.user_concept_mastery USING btree (user_id);


--
-- Name: uq_extracted_pyq_link; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_extracted_pyq_link ON public.content_extracted_items USING btree (pyq_question_id) WHERE (pyq_question_id IS NOT NULL);


--
-- Name: uq_pyq_cw_exam_concept; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_pyq_cw_exam_concept ON public.pyq_concept_weights USING btree (exam_id, COALESCE(concept_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(topic_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid));


--
-- Name: uq_pyq_ys_exam_year_topic; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX uq_pyq_ys_exam_year_topic ON public.pyq_yearly_stats USING btree (exam_id, year, COALESCE(subject_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(chapter_id, '00000000-0000-0000-0000-000000000000'::uuid), COALESCE(topic_id, '00000000-0000-0000-0000-000000000000'::uuid));


--
-- Name: user_daily_ai_challenges_user_date_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_daily_ai_challenges_user_date_idx ON public.user_daily_ai_challenges USING btree (user_id, challenge_date DESC);


--
-- Name: user_exam_history_user_time_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_exam_history_user_time_idx ON public.user_exam_history USING btree (user_id, changed_at DESC);


--
-- Name: user_kv_store_ns_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_kv_store_ns_idx ON public.user_kv_store USING btree (user_id, namespace);


--
-- Name: worker_metrics_worker_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX worker_metrics_worker_created_idx ON public.worker_metrics USING btree (worker_name, created_at DESC);


--
-- Name: agent_jobs agent_jobs_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER agent_jobs_touch BEFORE UPDATE ON public.agent_jobs FOR EACH ROW EXECUTE FUNCTION public.agent_jobs_touch_updated_at();


--
-- Name: ai_note_folders ai_note_folders_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ai_note_folders_touch BEFORE UPDATE ON public.ai_note_folders FOR EACH ROW EXECUTE FUNCTION public.tg_ai_notes_touch();


--
-- Name: ai_notes ai_notes_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER ai_notes_touch BEFORE UPDATE ON public.ai_notes FOR EACH ROW EXECUTE FUNCTION public.tg_ai_notes_touch();


--
-- Name: exam_architect_runs architect_runs_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER architect_runs_touch BEFORE UPDATE ON public.exam_architect_runs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: beta_feedback beta_feedback_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER beta_feedback_touch BEFORE UPDATE ON public.beta_feedback FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: beta_waitlist beta_waitlist_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER beta_waitlist_updated_at BEFORE UPDATE ON public.beta_waitlist FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: concept_memory concept_memory_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER concept_memory_set_updated_at BEFORE UPDATE ON public.concept_memory FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: concepts concepts_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER concepts_touch BEFORE UPDATE ON public.concepts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: content_documents content_documents_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER content_documents_touch BEFORE UPDATE ON public.content_documents FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: content_extracted_items content_extracted_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER content_extracted_touch BEFORE UPDATE ON public.content_extracted_items FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: content_ingestion_jobs content_jobs_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER content_jobs_touch BEFORE UPDATE ON public.content_ingestion_jobs FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: content_sources content_sources_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER content_sources_touch BEFORE UPDATE ON public.content_sources FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: exam_intelligence exam_intelligence_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER exam_intelligence_touch BEFORE UPDATE ON public.exam_intelligence FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: exam_notifications exam_notifications_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER exam_notifications_updated_at BEFORE UPDATE ON public.exam_notifications FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: exams exams_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER exams_touch_updated_at BEFORE UPDATE ON public.exams FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: learning_assets learning_assets_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER learning_assets_touch BEFORE UPDATE ON public.learning_assets FOR EACH ROW EXECUTE FUNCTION public.tg_learning_assets_touch();


--
-- Name: learning_objects learning_objects_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER learning_objects_set_updated_at BEFORE UPDATE ON public.learning_objects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: mistakes mistakes_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER mistakes_touch BEFORE UPDATE ON public.mistakes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: notification_ingestion_sources notification_ingestion_sources_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notification_ingestion_sources_updated_at BEFORE UPDATE ON public.notification_ingestion_sources FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: notification_preferences notification_preferences_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER notification_preferences_touch BEFORE UPDATE ON public.notification_preferences FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: nova_goals nova_goals_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER nova_goals_touch BEFORE UPDATE ON public.nova_goals FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: nova_recommendations nova_recs_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER nova_recs_touch BEFORE UPDATE ON public.nova_recommendations FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: nova_sessions nova_sessions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER nova_sessions_touch BEFORE UPDATE ON public.nova_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pdf_documents pdf_documents_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pdf_documents_touch BEFORE UPDATE ON public.pdf_documents FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pdf_reading_progress pdf_reading_progress_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pdf_reading_progress_touch BEFORE UPDATE ON public.pdf_reading_progress FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_practice_sessions pyq_session_intelligence_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER pyq_session_intelligence_trg AFTER UPDATE ON public.pyq_practice_sessions FOR EACH ROW EXECUTE FUNCTION public.tg_pyq_session_intelligence();


--
-- Name: quest_attempts quest_attempts_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quest_attempts_touch BEFORE UPDATE ON public.quest_attempts FOR EACH ROW EXECUTE FUNCTION public.quest_touch_updated_at();


--
-- Name: quest_definitions quest_definitions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quest_definitions_touch BEFORE UPDATE ON public.quest_definitions FOR EACH ROW EXECUTE FUNCTION public.quest_touch_updated_at();


--
-- Name: quiz_attempts quiz_attempts_capture_mistakes; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER quiz_attempts_capture_mistakes AFTER INSERT ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.on_quiz_attempt_capture_mistakes();


--
-- Name: raman_messages raman_messages_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER raman_messages_touch AFTER INSERT ON public.raman_messages FOR EACH ROW EXECUTE FUNCTION public.raman_touch_conversation();


--
-- Name: raman_user_memory raman_user_memory_set_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER raman_user_memory_set_updated_at BEFORE UPDATE ON public.raman_user_memory FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: reader_annotations reader_annotations_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER reader_annotations_updated_at BEFORE UPDATE ON public.reader_annotations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: reader_bookmarks reader_bookmarks_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER reader_bookmarks_updated_at BEFORE UPDATE ON public.reader_bookmarks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: reader_highlights reader_highlights_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER reader_highlights_updated_at BEFORE UPDATE ON public.reader_highlights FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: recovery_tasks recovery_tasks_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER recovery_tasks_touch BEFORE UPDATE ON public.recovery_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: role_audit_log role_audit_log_no_update; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER role_audit_log_no_update BEFORE DELETE OR UPDATE ON public.role_audit_log FOR EACH ROW EXECUTE FUNCTION public.role_audit_log_readonly();


--
-- Name: role_audit_log role_audit_log_seal_trg; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER role_audit_log_seal_trg BEFORE INSERT ON public.role_audit_log FOR EACH ROW EXECUTE FUNCTION public.role_audit_log_seal();


--
-- Name: ai_generated_quizzes trg_ai_generated_quizzes_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ai_generated_quizzes_touch BEFORE UPDATE ON public.ai_generated_quizzes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_quiz_attempts trg_ai_quiz_attempts_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ai_quiz_attempts_touch BEFORE UPDATE ON public.ai_quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_quiz_folders trg_ai_quiz_folders_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_ai_quiz_folders_touch BEFORE UPDATE ON public.ai_quiz_folders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_flashcards trg_aifc_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aifc_touch BEFORE UPDATE ON public.ai_flashcards FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_flashcard_decks trg_aifcd_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aifcd_touch BEFORE UPDATE ON public.ai_flashcard_decks FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_flashcard_folders trg_aifcf_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aifcf_touch BEFORE UPDATE ON public.ai_flashcard_folders FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: ai_flashcard_reviews trg_aifcr_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_aifcr_touch BEFORE UPDATE ON public.ai_flashcard_reviews FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: daily_missions trg_daily_missions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_daily_missions_updated_at BEFORE UPDATE ON public.daily_missions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: document_knowledge trg_document_knowledge_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_document_knowledge_updated BEFORE UPDATE ON public.document_knowledge FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();


--
-- Name: exam_bookmarks trg_exam_bookmarks_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_bookmarks_updated BEFORE UPDATE ON public.exam_bookmarks FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_cutoffs trg_exam_cutoffs_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_cutoffs_updated BEFORE UPDATE ON public.exam_cutoffs FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_eligibility_rules trg_exam_eligibility_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_eligibility_updated BEFORE UPDATE ON public.exam_eligibility_rules FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_roadmap_milestones trg_exam_roadmap_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_roadmap_updated BEFORE UPDATE ON public.exam_roadmap_milestones FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: exam_vacancies trg_exam_vacancies_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_exam_vacancies_updated BEFORE UPDATE ON public.exam_vacancies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: content_extracted_items trg_extracted_pyq_status; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_extracted_pyq_status BEFORE INSERT ON public.content_extracted_items FOR EACH ROW EXECUTE FUNCTION public.tg_extracted_pyq_default_status();


--
-- Name: learner_stats trg_learner_stats_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_learner_stats_updated_at BEFORE UPDATE ON public.learner_stats FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: learning_sessions trg_learning_sessions_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_learning_sessions_updated_at BEFORE UPDATE ON public.learning_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: student_ambassador_levels trg_levels_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_levels_touch BEFORE UPDATE ON public.student_ambassador_levels FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: mock_blueprints trg_mock_blueprints_snapshot; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_mock_blueprints_snapshot AFTER UPDATE ON public.mock_blueprints FOR EACH ROW EXECUTE FUNCTION public.snapshot_mock_blueprint_version();


--
-- Name: mock_blueprints trg_mock_blueprints_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_mock_blueprints_updated_at BEFORE UPDATE ON public.mock_blueprints FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();


--
-- Name: study_notes trg_notes_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_notes_updated BEFORE UPDATE ON public.study_notes FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: learning_events trg_on_learning_event; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_on_learning_event AFTER INSERT ON public.learning_events FOR EACH ROW EXECUTE FUNCTION public.on_learning_event();


--
-- Name: pyq_clusters trg_pyq_clusters_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_clusters_updated BEFORE UPDATE ON public.pyq_clusters FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_concept_weights trg_pyq_cw_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_cw_updated BEFORE UPDATE ON public.pyq_concept_weights FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_embeddings trg_pyq_embeddings_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_embeddings_updated BEFORE UPDATE ON public.pyq_embeddings FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_papers trg_pyq_papers_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_papers_touch BEFORE UPDATE ON public.pyq_papers FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_questions trg_pyq_questions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_questions_touch BEFORE UPDATE ON public.pyq_questions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_practice_sessions trg_pyq_sessions_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_sessions_touch BEFORE UPDATE ON public.pyq_practice_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: pyq_yearly_stats trg_pyq_ys_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_pyq_ys_updated BEFORE UPDATE ON public.pyq_yearly_stats FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: quiz_attempts trg_quiz_attempt_gamify; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_quiz_attempt_gamify AFTER INSERT ON public.quiz_attempts FOR EACH ROW EXECUTE FUNCTION public.on_quiz_attempt_gamify();


--
-- Name: referral_campaigns trg_referral_campaigns_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_referral_campaigns_touch BEFORE UPDATE ON public.referral_campaigns FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: referral_codes trg_referral_codes_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_referral_codes_touch BEFORE UPDATE ON public.referral_codes FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: referral_invites trg_referral_invites_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_referral_invites_touch BEFORE UPDATE ON public.referral_invites FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: referral_progress trg_referral_progress_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_referral_progress_touch BEFORE UPDATE ON public.referral_progress FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: reward_catalog trg_reward_catalog_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_reward_catalog_touch BEFORE UPDATE ON public.reward_catalog FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();


--
-- Name: smart_flashcard_reviews trg_sfr_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sfr_updated BEFORE UPDATE ON public.smart_flashcard_reviews FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: study_plans trg_study_plans_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_study_plans_updated BEFORE UPDATE ON public.study_plans FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: profiles trg_sync_profile_communities; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_sync_profile_communities AFTER INSERT OR UPDATE OF institution_name, institution_kind, city, state ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.sync_profile_communities();


--
-- Name: ai_tutor_sessions trg_tutor_sessions_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_tutor_sessions_updated BEFORE UPDATE ON public.ai_tutor_sessions FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_daily_challenges trg_udc_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_udc_updated BEFORE UPDATE ON public.user_daily_challenges FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_achievements trg_user_achievements_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_user_achievements_updated BEFORE UPDATE ON public.user_achievements FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_daily_ai_challenges trg_user_daily_ai_challenges_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_user_daily_ai_challenges_updated_at BEFORE UPDATE ON public.user_daily_ai_challenges FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_xp trg_user_xp_updated; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER trg_user_xp_updated BEFORE UPDATE ON public.user_xp FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_exam_selection user_exam_selection_touch_updated_at; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_exam_selection_touch_updated_at BEFORE UPDATE ON public.user_exam_selection FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();


--
-- Name: user_kv_store user_kv_store_touch; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_kv_store_touch BEFORE UPDATE ON public.user_kv_store FOR EACH ROW EXECUTE FUNCTION public.user_kv_store_touch();


--
-- Name: user_roles user_roles_super_admin_floor; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER user_roles_super_admin_floor BEFORE DELETE ON public.user_roles FOR EACH ROW EXECUTE FUNCTION public.prevent_last_super_admin_removal();


--
-- Name: admin_feature_flags admin_feature_flags_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_feature_flags
    ADD CONSTRAINT admin_feature_flags_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: admin_impersonation_sessions admin_impersonation_sessions_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_impersonation_sessions
    ADD CONSTRAINT admin_impersonation_sessions_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: admin_impersonation_sessions admin_impersonation_sessions_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_impersonation_sessions
    ADD CONSTRAINT admin_impersonation_sessions_target_id_fkey FOREIGN KEY (target_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: admin_invitations admin_invitations_accepted_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invitations
    ADD CONSTRAINT admin_invitations_accepted_by_fkey FOREIGN KEY (accepted_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: admin_invitations admin_invitations_invited_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_invitations
    ADD CONSTRAINT admin_invitations_invited_by_fkey FOREIGN KEY (invited_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: admin_known_devices admin_known_devices_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_known_devices
    ADD CONSTRAINT admin_known_devices_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: admin_mfa_status admin_mfa_status_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_mfa_status
    ADD CONSTRAINT admin_mfa_status_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: admin_notifications admin_notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_notifications
    ADD CONSTRAINT admin_notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: admin_security_events admin_security_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_security_events
    ADD CONSTRAINT admin_security_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: admin_session_revocations admin_session_revocations_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_session_revocations
    ADD CONSTRAINT admin_session_revocations_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id);


--
-- Name: admin_session_revocations admin_session_revocations_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_session_revocations
    ADD CONSTRAINT admin_session_revocations_target_id_fkey FOREIGN KEY (target_id) REFERENCES auth.users(id);


--
-- Name: admin_step_up_verifications admin_step_up_verifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_step_up_verifications
    ADD CONSTRAINT admin_step_up_verifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: agent_job_events agent_job_events_job_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_job_events
    ADD CONSTRAINT agent_job_events_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.agent_jobs(id) ON DELETE CASCADE;


--
-- Name: agent_job_events agent_job_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_job_events
    ADD CONSTRAINT agent_job_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: agent_jobs agent_jobs_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.agent_jobs
    ADD CONSTRAINT agent_jobs_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_flashcard_decks ai_flashcard_decks_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_decks
    ADD CONSTRAINT ai_flashcard_decks_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.ai_flashcard_folders(id) ON DELETE SET NULL;


--
-- Name: ai_flashcard_decks ai_flashcard_decks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_decks
    ADD CONSTRAINT ai_flashcard_decks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_flashcard_folders ai_flashcard_folders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_folders
    ADD CONSTRAINT ai_flashcard_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_flashcard_reviews ai_flashcard_reviews_card_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_reviews
    ADD CONSTRAINT ai_flashcard_reviews_card_id_fkey FOREIGN KEY (card_id) REFERENCES public.ai_flashcards(id) ON DELETE CASCADE;


--
-- Name: ai_flashcard_reviews ai_flashcard_reviews_deck_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_reviews
    ADD CONSTRAINT ai_flashcard_reviews_deck_id_fkey FOREIGN KEY (deck_id) REFERENCES public.ai_flashcard_decks(id) ON DELETE CASCADE;


--
-- Name: ai_flashcard_reviews ai_flashcard_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcard_reviews
    ADD CONSTRAINT ai_flashcard_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_flashcards ai_flashcards_deck_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcards
    ADD CONSTRAINT ai_flashcards_deck_id_fkey FOREIGN KEY (deck_id) REFERENCES public.ai_flashcard_decks(id) ON DELETE CASCADE;


--
-- Name: ai_flashcards ai_flashcards_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_flashcards
    ADD CONSTRAINT ai_flashcards_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_generated_quizzes ai_generated_quizzes_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_quizzes
    ADD CONSTRAINT ai_generated_quizzes_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.ai_quiz_folders(id) ON DELETE SET NULL;


--
-- Name: ai_generated_quizzes ai_generated_quizzes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_generated_quizzes
    ADD CONSTRAINT ai_generated_quizzes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_note_folders ai_note_folders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_note_folders
    ADD CONSTRAINT ai_note_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_notes ai_notes_folder_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_notes
    ADD CONSTRAINT ai_notes_folder_id_fkey FOREIGN KEY (folder_id) REFERENCES public.ai_note_folders(id) ON DELETE SET NULL;


--
-- Name: ai_notes ai_notes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_notes
    ADD CONSTRAINT ai_notes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_quiz_attempts ai_quiz_attempts_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_attempts
    ADD CONSTRAINT ai_quiz_attempts_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.ai_generated_quizzes(id) ON DELETE CASCADE;


--
-- Name: ai_quiz_attempts ai_quiz_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_attempts
    ADD CONSTRAINT ai_quiz_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_quiz_folders ai_quiz_folders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_folders
    ADD CONSTRAINT ai_quiz_folders_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_quiz_generations ai_quiz_generations_generated_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_generations
    ADD CONSTRAINT ai_quiz_generations_generated_quiz_id_fkey FOREIGN KEY (generated_quiz_id) REFERENCES public.quizzes(id) ON DELETE SET NULL;


--
-- Name: ai_quiz_generations ai_quiz_generations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_quiz_generations
    ADD CONSTRAINT ai_quiz_generations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_response_ratings ai_response_ratings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_response_ratings
    ADD CONSTRAINT ai_response_ratings_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_tutor_messages ai_tutor_messages_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_messages
    ADD CONSTRAINT ai_tutor_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.ai_tutor_sessions(id) ON DELETE CASCADE;


--
-- Name: ai_tutor_messages ai_tutor_messages_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_messages
    ADD CONSTRAINT ai_tutor_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: ai_tutor_sessions ai_tutor_sessions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_sessions
    ADD CONSTRAINT ai_tutor_sessions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;


--
-- Name: ai_tutor_sessions ai_tutor_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.ai_tutor_sessions
    ADD CONSTRAINT ai_tutor_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: answer_confidence answer_confidence_attempt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_confidence
    ADD CONSTRAINT answer_confidence_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.quiz_attempts(id) ON DELETE CASCADE;


--
-- Name: answer_confidence answer_confidence_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.answer_confidence
    ADD CONSTRAINT answer_confidence_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: beta_experiment_assignments beta_experiment_assignments_experiment_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiment_assignments
    ADD CONSTRAINT beta_experiment_assignments_experiment_id_fkey FOREIGN KEY (experiment_id) REFERENCES public.beta_experiments(id) ON DELETE CASCADE;


--
-- Name: beta_experiment_assignments beta_experiment_assignments_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_experiment_assignments
    ADD CONSTRAINT beta_experiment_assignments_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: beta_feedback beta_feedback_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_feedback
    ADD CONSTRAINT beta_feedback_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: beta_invite_redemptions beta_invite_redemptions_invite_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invite_redemptions
    ADD CONSTRAINT beta_invite_redemptions_invite_id_fkey FOREIGN KEY (invite_id) REFERENCES public.beta_invites(id) ON DELETE CASCADE;


--
-- Name: beta_invite_redemptions beta_invite_redemptions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invite_redemptions
    ADD CONSTRAINT beta_invite_redemptions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: beta_invites beta_invites_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_invites
    ADD CONSTRAINT beta_invites_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: beta_referrals beta_referrals_referee_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_referrals
    ADD CONSTRAINT beta_referrals_referee_id_fkey FOREIGN KEY (referee_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: beta_referrals beta_referrals_referrer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_referrals
    ADD CONSTRAINT beta_referrals_referrer_id_fkey FOREIGN KEY (referrer_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: beta_remote_config beta_remote_config_updated_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_remote_config
    ADD CONSTRAINT beta_remote_config_updated_by_fkey FOREIGN KEY (updated_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: beta_waitlist beta_waitlist_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.beta_waitlist
    ADD CONSTRAINT beta_waitlist_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: bookmarks bookmarks_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.questions(id) ON DELETE CASCADE;


--
-- Name: bookmarks bookmarks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.bookmarks
    ADD CONSTRAINT bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: celebration_events celebration_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.celebration_events
    ADD CONSTRAINT celebration_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: certificates certificates_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE SET NULL;


--
-- Name: certificates certificates_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.certificates
    ADD CONSTRAINT certificates_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: chapters chapters_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.chapters
    ADD CONSTRAINT chapters_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: community_memberships community_memberships_community_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_memberships
    ADD CONSTRAINT community_memberships_community_id_fkey FOREIGN KEY (community_id) REFERENCES public.communities(id) ON DELETE CASCADE;


--
-- Name: community_memberships community_memberships_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.community_memberships
    ADD CONSTRAINT community_memberships_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: concept_edges concept_edges_from_concept_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_edges
    ADD CONSTRAINT concept_edges_from_concept_fkey FOREIGN KEY (from_concept) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: concept_edges concept_edges_to_concept_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_edges
    ADD CONSTRAINT concept_edges_to_concept_fkey FOREIGN KEY (to_concept) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: concept_exam_weights concept_exam_weights_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_exam_weights
    ADD CONSTRAINT concept_exam_weights_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: concept_memory concept_memory_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_memory
    ADD CONSTRAINT concept_memory_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.learning_objects(id) ON DELETE CASCADE;


--
-- Name: concept_memory concept_memory_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.concept_memory
    ADD CONSTRAINT concept_memory_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: content_documents content_documents_parent_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_documents
    ADD CONSTRAINT content_documents_parent_document_id_fkey FOREIGN KEY (parent_document_id) REFERENCES public.content_documents(id) ON DELETE SET NULL;


--
-- Name: content_documents content_documents_reviewed_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_documents
    ADD CONSTRAINT content_documents_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: content_documents content_documents_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_documents
    ADD CONSTRAINT content_documents_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.content_sources(id) ON DELETE SET NULL;


--
-- Name: content_documents content_documents_uploaded_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_documents
    ADD CONSTRAINT content_documents_uploaded_by_fkey FOREIGN KEY (uploaded_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: content_extracted_items content_extracted_items_approved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_extracted_items
    ADD CONSTRAINT content_extracted_items_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: content_extracted_items content_extracted_items_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_extracted_items
    ADD CONSTRAINT content_extracted_items_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.content_documents(id) ON DELETE CASCADE;


--
-- Name: content_extracted_items content_extracted_items_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_extracted_items
    ADD CONSTRAINT content_extracted_items_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.content_extracted_items(id) ON DELETE CASCADE;


--
-- Name: content_extracted_items content_extracted_items_pyq_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_extracted_items
    ADD CONSTRAINT content_extracted_items_pyq_question_id_fkey FOREIGN KEY (pyq_question_id) REFERENCES public.pyq_questions(id) ON DELETE SET NULL;


--
-- Name: content_ingestion_jobs content_ingestion_jobs_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_ingestion_jobs
    ADD CONSTRAINT content_ingestion_jobs_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.content_documents(id) ON DELETE CASCADE;


--
-- Name: content_review_events content_review_events_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_review_events
    ADD CONSTRAINT content_review_events_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: content_review_events content_review_events_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.content_review_events
    ADD CONSTRAINT content_review_events_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.content_documents(id) ON DELETE CASCADE;


--
-- Name: daily_missions daily_missions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.daily_missions
    ADD CONSTRAINT daily_missions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: document_concepts document_concepts_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_concepts
    ADD CONSTRAINT document_concepts_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: document_concepts document_concepts_knowledge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_concepts
    ADD CONSTRAINT document_concepts_knowledge_id_fkey FOREIGN KEY (knowledge_id) REFERENCES public.document_knowledge(id) ON DELETE CASCADE;


--
-- Name: document_concepts document_concepts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_concepts
    ADD CONSTRAINT document_concepts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: document_knowledge document_knowledge_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_knowledge
    ADD CONSTRAINT document_knowledge_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: document_knowledge document_knowledge_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_knowledge
    ADD CONSTRAINT document_knowledge_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: document_questions document_questions_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_questions
    ADD CONSTRAINT document_questions_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: document_questions document_questions_knowledge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_questions
    ADD CONSTRAINT document_questions_knowledge_id_fkey FOREIGN KEY (knowledge_id) REFERENCES public.document_knowledge(id) ON DELETE CASCADE;


--
-- Name: document_questions document_questions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.document_questions
    ADD CONSTRAINT document_questions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: exam_architect_runs exam_architect_runs_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_architect_runs
    ADD CONSTRAINT exam_architect_runs_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_architect_runs exam_architect_runs_intelligence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_architect_runs
    ADD CONSTRAINT exam_architect_runs_intelligence_id_fkey FOREIGN KEY (intelligence_id) REFERENCES public.exam_intelligence(id) ON DELETE SET NULL;


--
-- Name: exam_architect_runs exam_architect_runs_triggered_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_architect_runs
    ADD CONSTRAINT exam_architect_runs_triggered_by_fkey FOREIGN KEY (triggered_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: exam_bookmarks exam_bookmarks_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_bookmarks
    ADD CONSTRAINT exam_bookmarks_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_bookmarks exam_bookmarks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_bookmarks
    ADD CONSTRAINT exam_bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: exam_chapters exam_chapters_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_chapters
    ADD CONSTRAINT exam_chapters_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.exam_subjects(id) ON DELETE CASCADE;


--
-- Name: exam_cutoffs exam_cutoffs_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_cutoffs
    ADD CONSTRAINT exam_cutoffs_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_eligibility_rules exam_eligibility_rules_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_eligibility_rules
    ADD CONSTRAINT exam_eligibility_rules_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_embeddings exam_embeddings_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_embeddings
    ADD CONSTRAINT exam_embeddings_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_embeddings exam_embeddings_intelligence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_embeddings
    ADD CONSTRAINT exam_embeddings_intelligence_id_fkey FOREIGN KEY (intelligence_id) REFERENCES public.exam_intelligence(id) ON DELETE CASCADE;


--
-- Name: exam_intelligence exam_intelligence_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_intelligence
    ADD CONSTRAINT exam_intelligence_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: exam_intelligence exam_intelligence_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_intelligence
    ADD CONSTRAINT exam_intelligence_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_knowledge_graph exam_knowledge_graph_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_knowledge_graph
    ADD CONSTRAINT exam_knowledge_graph_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_knowledge_graph exam_knowledge_graph_intelligence_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_knowledge_graph
    ADD CONSTRAINT exam_knowledge_graph_intelligence_id_fkey FOREIGN KEY (intelligence_id) REFERENCES public.exam_intelligence(id) ON DELETE CASCADE;


--
-- Name: exam_notifications exam_notifications_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_notifications
    ADD CONSTRAINT exam_notifications_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: exam_notifications exam_notifications_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_notifications
    ADD CONSTRAINT exam_notifications_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_roadmap_milestones exam_roadmap_milestones_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_roadmap_milestones
    ADD CONSTRAINT exam_roadmap_milestones_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_subjects exam_subjects_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_subjects
    ADD CONSTRAINT exam_subjects_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exam_topics exam_topics_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_topics
    ADD CONSTRAINT exam_topics_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.exam_chapters(id) ON DELETE CASCADE;


--
-- Name: exam_vacancies exam_vacancies_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exam_vacancies
    ADD CONSTRAINT exam_vacancies_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: exams exams_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.exam_categories(id) ON DELETE CASCADE;


--
-- Name: exams exams_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.exams
    ADD CONSTRAINT exams_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: flashcards flashcards_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flashcards
    ADD CONSTRAINT flashcards_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE CASCADE;


--
-- Name: flashcards flashcards_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flashcards
    ADD CONSTRAINT flashcards_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: learner_stats learner_stats_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learner_stats
    ADD CONSTRAINT learner_stats_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: learning_assets learning_assets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_assets
    ADD CONSTRAINT learning_assets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: learning_classification_queue learning_classification_queue_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_classification_queue
    ADD CONSTRAINT learning_classification_queue_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.learning_events(id) ON DELETE CASCADE;


--
-- Name: learning_classifications learning_classifications_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_classifications
    ADD CONSTRAINT learning_classifications_event_id_fkey FOREIGN KEY (event_id) REFERENCES public.learning_events(id) ON DELETE CASCADE;


--
-- Name: learning_edges learning_edges_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_edges
    ADD CONSTRAINT learning_edges_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.learning_objects(id) ON DELETE CASCADE;


--
-- Name: learning_edges learning_edges_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_edges
    ADD CONSTRAINT learning_edges_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.learning_objects(id) ON DELETE CASCADE;


--
-- Name: learning_edges learning_edges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_edges
    ADD CONSTRAINT learning_edges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: learning_events learning_events_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_events
    ADD CONSTRAINT learning_events_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.learning_sessions(id) ON DELETE SET NULL;


--
-- Name: learning_events learning_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_events
    ADD CONSTRAINT learning_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: learning_insights learning_insights_source_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_insights
    ADD CONSTRAINT learning_insights_source_event_id_fkey FOREIGN KEY (source_event_id) REFERENCES public.learning_events(id) ON DELETE SET NULL;


--
-- Name: learning_objects learning_objects_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_objects
    ADD CONSTRAINT learning_objects_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: learning_sessions learning_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.learning_sessions
    ADD CONSTRAINT learning_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mistakes mistakes_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mistakes
    ADD CONSTRAINT mistakes_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE SET NULL;


--
-- Name: mistakes mistakes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mistakes
    ADD CONSTRAINT mistakes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mock_blueprint_versions mock_blueprint_versions_blueprint_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprint_versions
    ADD CONSTRAINT mock_blueprint_versions_blueprint_id_fkey FOREIGN KEY (blueprint_id) REFERENCES public.mock_blueprints(id) ON DELETE CASCADE;


--
-- Name: mock_blueprint_versions mock_blueprint_versions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprint_versions
    ADD CONSTRAINT mock_blueprint_versions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: mock_blueprints mock_blueprints_parent_blueprint_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprints
    ADD CONSTRAINT mock_blueprints_parent_blueprint_id_fkey FOREIGN KEY (parent_blueprint_id) REFERENCES public.mock_blueprints(id) ON DELETE SET NULL;


--
-- Name: mock_blueprints mock_blueprints_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.mock_blueprints
    ADD CONSTRAINT mock_blueprints_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: notification_ingestion_runs notification_ingestion_runs_source_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_ingestion_runs
    ADD CONSTRAINT notification_ingestion_runs_source_id_fkey FOREIGN KEY (source_id) REFERENCES public.notification_ingestion_sources(id) ON DELETE CASCADE;


--
-- Name: notification_preferences notification_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notification_preferences
    ADD CONSTRAINT notification_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: nova_goals nova_goals_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_goals
    ADD CONSTRAINT nova_goals_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: nova_messages nova_messages_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_messages
    ADD CONSTRAINT nova_messages_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.nova_sessions(id) ON DELETE CASCADE;


--
-- Name: nova_messages nova_messages_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_messages
    ADD CONSTRAINT nova_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: nova_recommendations nova_recommendations_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_recommendations
    ADD CONSTRAINT nova_recommendations_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE SET NULL;


--
-- Name: nova_recommendations nova_recommendations_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_recommendations
    ADD CONSTRAINT nova_recommendations_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE SET NULL;


--
-- Name: nova_recommendations nova_recommendations_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_recommendations
    ADD CONSTRAINT nova_recommendations_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;


--
-- Name: nova_recommendations nova_recommendations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_recommendations
    ADD CONSTRAINT nova_recommendations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: nova_sessions nova_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.nova_sessions
    ADD CONSTRAINT nova_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_chunks pdf_chunks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_chunks
    ADD CONSTRAINT pdf_chunks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: pdf_chunks pdf_chunks_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_chunks
    ADD CONSTRAINT pdf_chunks_section_id_fkey FOREIGN KEY (section_id) REFERENCES public.pdf_sections(id) ON DELETE SET NULL;


--
-- Name: pdf_chunks pdf_chunks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_chunks
    ADD CONSTRAINT pdf_chunks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_documents pdf_documents_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_documents
    ADD CONSTRAINT pdf_documents_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_reading_progress pdf_reading_progress_current_section_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_reading_progress
    ADD CONSTRAINT pdf_reading_progress_current_section_id_fkey FOREIGN KEY (current_section_id) REFERENCES public.pdf_sections(id) ON DELETE SET NULL;


--
-- Name: pdf_reading_progress pdf_reading_progress_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_reading_progress
    ADD CONSTRAINT pdf_reading_progress_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: pdf_reading_progress pdf_reading_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_reading_progress
    ADD CONSTRAINT pdf_reading_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_search_history pdf_search_history_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_search_history
    ADD CONSTRAINT pdf_search_history_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: pdf_search_history pdf_search_history_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_search_history
    ADD CONSTRAINT pdf_search_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_sections pdf_sections_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_sections
    ADD CONSTRAINT pdf_sections_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: pdf_sections pdf_sections_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_sections
    ADD CONSTRAINT pdf_sections_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.pdf_sections(id) ON DELETE CASCADE;


--
-- Name: pdf_sections pdf_sections_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_sections
    ADD CONSTRAINT pdf_sections_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pdf_selection_marks pdf_selection_marks_document_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_selection_marks
    ADD CONSTRAINT pdf_selection_marks_document_id_fkey FOREIGN KEY (document_id) REFERENCES public.pdf_documents(id) ON DELETE CASCADE;


--
-- Name: pdf_selection_marks pdf_selection_marks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pdf_selection_marks
    ADD CONSTRAINT pdf_selection_marks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: profiles profiles_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.profiles
    ADD CONSTRAINT profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pyq_bookmarks pyq_bookmarks_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_bookmarks
    ADD CONSTRAINT pyq_bookmarks_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.pyq_questions(id) ON DELETE CASCADE;


--
-- Name: pyq_bookmarks pyq_bookmarks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_bookmarks
    ADD CONSTRAINT pyq_bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pyq_clusters pyq_clusters_canonical_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_canonical_question_id_fkey FOREIGN KEY (canonical_question_id) REFERENCES public.pyq_questions(id) ON DELETE SET NULL;


--
-- Name: pyq_clusters pyq_clusters_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.exam_chapters(id) ON DELETE SET NULL;


--
-- Name: pyq_clusters pyq_clusters_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE SET NULL;


--
-- Name: pyq_clusters pyq_clusters_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: pyq_clusters pyq_clusters_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.exam_subjects(id) ON DELETE SET NULL;


--
-- Name: pyq_clusters pyq_clusters_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_clusters
    ADD CONSTRAINT pyq_clusters_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.exam_topics(id) ON DELETE SET NULL;


--
-- Name: pyq_concept_weights pyq_concept_weights_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.exam_chapters(id) ON DELETE SET NULL;


--
-- Name: pyq_concept_weights pyq_concept_weights_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: pyq_concept_weights pyq_concept_weights_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: pyq_concept_weights pyq_concept_weights_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.exam_subjects(id) ON DELETE SET NULL;


--
-- Name: pyq_concept_weights pyq_concept_weights_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_concept_weights
    ADD CONSTRAINT pyq_concept_weights_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.exam_topics(id) ON DELETE SET NULL;


--
-- Name: pyq_embeddings pyq_embeddings_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_embeddings
    ADD CONSTRAINT pyq_embeddings_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.pyq_questions(id) ON DELETE CASCADE;


--
-- Name: pyq_flags pyq_flags_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_flags
    ADD CONSTRAINT pyq_flags_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.pyq_questions(id) ON DELETE CASCADE;


--
-- Name: pyq_flags pyq_flags_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_flags
    ADD CONSTRAINT pyq_flags_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pyq_papers pyq_papers_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_papers
    ADD CONSTRAINT pyq_papers_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: pyq_practice_sessions pyq_practice_sessions_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_practice_sessions
    ADD CONSTRAINT pyq_practice_sessions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE SET NULL;


--
-- Name: pyq_practice_sessions pyq_practice_sessions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_practice_sessions
    ADD CONSTRAINT pyq_practice_sessions_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pyq_question_clusters pyq_question_clusters_cluster_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_question_clusters
    ADD CONSTRAINT pyq_question_clusters_cluster_id_fkey FOREIGN KEY (cluster_id) REFERENCES public.pyq_clusters(id) ON DELETE CASCADE;


--
-- Name: pyq_question_clusters pyq_question_clusters_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_question_clusters
    ADD CONSTRAINT pyq_question_clusters_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.pyq_questions(id) ON DELETE CASCADE;


--
-- Name: pyq_questions pyq_questions_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.exam_chapters(id) ON DELETE SET NULL;


--
-- Name: pyq_questions pyq_questions_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE SET NULL;


--
-- Name: pyq_questions pyq_questions_created_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_created_by_fkey FOREIGN KEY (created_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: pyq_questions pyq_questions_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: pyq_questions pyq_questions_paper_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_paper_id_fkey FOREIGN KEY (paper_id) REFERENCES public.pyq_papers(id) ON DELETE SET NULL;


--
-- Name: pyq_questions pyq_questions_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.exam_subjects(id) ON DELETE SET NULL;


--
-- Name: pyq_questions pyq_questions_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_questions
    ADD CONSTRAINT pyq_questions_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.exam_topics(id) ON DELETE SET NULL;


--
-- Name: pyq_session_attempts pyq_session_attempts_question_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_session_attempts
    ADD CONSTRAINT pyq_session_attempts_question_id_fkey FOREIGN KEY (question_id) REFERENCES public.pyq_questions(id) ON DELETE CASCADE;


--
-- Name: pyq_session_attempts pyq_session_attempts_session_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_session_attempts
    ADD CONSTRAINT pyq_session_attempts_session_id_fkey FOREIGN KEY (session_id) REFERENCES public.pyq_practice_sessions(id) ON DELETE CASCADE;


--
-- Name: pyq_session_attempts pyq_session_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_session_attempts
    ADD CONSTRAINT pyq_session_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: pyq_yearly_stats pyq_yearly_stats_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_yearly_stats
    ADD CONSTRAINT pyq_yearly_stats_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.exam_chapters(id) ON DELETE SET NULL;


--
-- Name: pyq_yearly_stats pyq_yearly_stats_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_yearly_stats
    ADD CONSTRAINT pyq_yearly_stats_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: pyq_yearly_stats pyq_yearly_stats_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_yearly_stats
    ADD CONSTRAINT pyq_yearly_stats_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.exam_subjects(id) ON DELETE SET NULL;


--
-- Name: pyq_yearly_stats pyq_yearly_stats_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.pyq_yearly_stats
    ADD CONSTRAINT pyq_yearly_stats_topic_id_fkey FOREIGN KEY (topic_id) REFERENCES public.exam_topics(id) ON DELETE SET NULL;


--
-- Name: quest_attempts quest_attempts_quest_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_attempts
    ADD CONSTRAINT quest_attempts_quest_id_fkey FOREIGN KEY (quest_id) REFERENCES public.quest_definitions(id) ON DELETE CASCADE;


--
-- Name: quest_attempts quest_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_attempts
    ADD CONSTRAINT quest_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: quest_definitions quest_definitions_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_definitions
    ADD CONSTRAINT quest_definitions_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: quest_room_results quest_room_results_attempt_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_room_results
    ADD CONSTRAINT quest_room_results_attempt_id_fkey FOREIGN KEY (attempt_id) REFERENCES public.quest_attempts(id) ON DELETE CASCADE;


--
-- Name: quest_room_results quest_room_results_quest_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_room_results
    ADD CONSTRAINT quest_room_results_quest_id_fkey FOREIGN KEY (quest_id) REFERENCES public.quest_definitions(id) ON DELETE CASCADE;


--
-- Name: quest_room_results quest_room_results_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quest_room_results
    ADD CONSTRAINT quest_room_results_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: questions questions_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.questions
    ADD CONSTRAINT questions_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE CASCADE;


--
-- Name: quiz_attempts quiz_attempts_quiz_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_quiz_id_fkey FOREIGN KEY (quiz_id) REFERENCES public.quizzes(id) ON DELETE CASCADE;


--
-- Name: quiz_attempts quiz_attempts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quiz_attempts
    ADD CONSTRAINT quiz_attempts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: quizzes quizzes_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE SET NULL;


--
-- Name: quizzes quizzes_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.quizzes
    ADD CONSTRAINT quizzes_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE SET NULL;


--
-- Name: raman_analytics_events raman_analytics_events_related_event_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_analytics_events
    ADD CONSTRAINT raman_analytics_events_related_event_id_fkey FOREIGN KEY (related_event_id) REFERENCES public.raman_analytics_events(id) ON DELETE SET NULL;


--
-- Name: raman_analytics_events raman_analytics_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_analytics_events
    ADD CONSTRAINT raman_analytics_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_artifacts raman_artifacts_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_artifacts
    ADD CONSTRAINT raman_artifacts_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.raman_conversations(id) ON DELETE SET NULL;


--
-- Name: raman_artifacts raman_artifacts_message_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_artifacts
    ADD CONSTRAINT raman_artifacts_message_id_fkey FOREIGN KEY (message_id) REFERENCES public.raman_messages(id) ON DELETE SET NULL;


--
-- Name: raman_artifacts raman_artifacts_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_artifacts
    ADD CONSTRAINT raman_artifacts_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_conversations raman_conversations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_conversations
    ADD CONSTRAINT raman_conversations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_messages raman_messages_conversation_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_messages
    ADD CONSTRAINT raman_messages_conversation_id_fkey FOREIGN KEY (conversation_id) REFERENCES public.raman_conversations(id) ON DELETE CASCADE;


--
-- Name: raman_messages raman_messages_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_messages
    ADD CONSTRAINT raman_messages_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_priority_scores raman_priority_scores_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_priority_scores
    ADD CONSTRAINT raman_priority_scores_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: raman_priority_scores raman_priority_scores_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_priority_scores
    ADD CONSTRAINT raman_priority_scores_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_rate_buckets raman_rate_buckets_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_rate_buckets
    ADD CONSTRAINT raman_rate_buckets_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: raman_user_memory raman_user_memory_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.raman_user_memory
    ADD CONSTRAINT raman_user_memory_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reader_annotations reader_annotations_highlight_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_annotations
    ADD CONSTRAINT reader_annotations_highlight_id_fkey FOREIGN KEY (highlight_id) REFERENCES public.reader_highlights(id) ON DELETE CASCADE;


--
-- Name: reader_annotations reader_annotations_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_annotations
    ADD CONSTRAINT reader_annotations_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.ai_notes(id) ON DELETE CASCADE;


--
-- Name: reader_annotations reader_annotations_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_annotations
    ADD CONSTRAINT reader_annotations_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reader_bookmarks reader_bookmarks_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_bookmarks
    ADD CONSTRAINT reader_bookmarks_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.ai_notes(id) ON DELETE CASCADE;


--
-- Name: reader_bookmarks reader_bookmarks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_bookmarks
    ADD CONSTRAINT reader_bookmarks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reader_events reader_events_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_events
    ADD CONSTRAINT reader_events_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.ai_notes(id) ON DELETE CASCADE;


--
-- Name: reader_events reader_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_events
    ADD CONSTRAINT reader_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: reader_highlights reader_highlights_note_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_highlights
    ADD CONSTRAINT reader_highlights_note_id_fkey FOREIGN KEY (note_id) REFERENCES public.ai_notes(id) ON DELETE CASCADE;


--
-- Name: reader_highlights reader_highlights_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reader_highlights
    ADD CONSTRAINT reader_highlights_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: referral_attributions referral_attributions_converted_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_attributions
    ADD CONSTRAINT referral_attributions_converted_user_id_fkey FOREIGN KEY (converted_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: referral_codes referral_codes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_codes
    ADD CONSTRAINT referral_codes_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: referral_events referral_events_referral_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_events
    ADD CONSTRAINT referral_events_referral_id_fkey FOREIGN KEY (referral_id) REFERENCES public.referral_invites(id) ON DELETE SET NULL;


--
-- Name: referral_events referral_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_events
    ADD CONSTRAINT referral_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: referral_fraud_signals referral_fraud_signals_referral_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_fraud_signals
    ADD CONSTRAINT referral_fraud_signals_referral_id_fkey FOREIGN KEY (referral_id) REFERENCES public.referral_invites(id) ON DELETE CASCADE;


--
-- Name: referral_fraud_signals referral_fraud_signals_resolved_by_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_fraud_signals
    ADD CONSTRAINT referral_fraud_signals_resolved_by_fkey FOREIGN KEY (resolved_by) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: referral_invites referral_invites_inviter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_invites
    ADD CONSTRAINT referral_invites_inviter_id_fkey FOREIGN KEY (inviter_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: referral_invites referral_invites_signup_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_invites
    ADD CONSTRAINT referral_invites_signup_user_id_fkey FOREIGN KEY (signup_user_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: referral_progress referral_progress_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_progress
    ADD CONSTRAINT referral_progress_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: referral_rewards referral_rewards_referral_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_rewards
    ADD CONSTRAINT referral_rewards_referral_id_fkey FOREIGN KEY (referral_id) REFERENCES public.referral_invites(id) ON DELETE SET NULL;


--
-- Name: referral_rewards referral_rewards_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_rewards
    ADD CONSTRAINT referral_rewards_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: referral_share_events referral_share_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.referral_share_events
    ADD CONSTRAINT referral_share_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: role_audit_log role_audit_log_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.role_audit_log
    ADD CONSTRAINT role_audit_log_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES auth.users(id) ON DELETE SET NULL;


--
-- Name: smart_flashcard_reviews smart_flashcard_reviews_flashcard_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smart_flashcard_reviews
    ADD CONSTRAINT smart_flashcard_reviews_flashcard_id_fkey FOREIGN KEY (flashcard_id) REFERENCES public.flashcards(id) ON DELETE CASCADE;


--
-- Name: smart_flashcard_reviews smart_flashcard_reviews_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.smart_flashcard_reviews
    ADD CONSTRAINT smart_flashcard_reviews_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: study_notes study_notes_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_notes
    ADD CONSTRAINT study_notes_chapter_id_fkey FOREIGN KEY (chapter_id) REFERENCES public.chapters(id) ON DELETE CASCADE;


--
-- Name: study_notes study_notes_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_notes
    ADD CONSTRAINT study_notes_subject_id_fkey FOREIGN KEY (subject_id) REFERENCES public.subjects(id) ON DELETE CASCADE;


--
-- Name: study_plan_items study_plan_items_plan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plan_items
    ADD CONSTRAINT study_plan_items_plan_id_fkey FOREIGN KEY (plan_id) REFERENCES public.study_plans(id) ON DELETE CASCADE;


--
-- Name: study_plan_items study_plan_items_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plan_items
    ADD CONSTRAINT study_plan_items_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: study_plans study_plans_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.study_plans
    ADD CONSTRAINT study_plans_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: subjects subjects_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.subjects
    ADD CONSTRAINT subjects_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON DELETE CASCADE;


--
-- Name: user_achievements user_achievements_achievement_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT user_achievements_achievement_id_fkey FOREIGN KEY (achievement_id) REFERENCES public.achievements(id) ON DELETE CASCADE;


--
-- Name: user_achievements user_achievements_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_achievements
    ADD CONSTRAINT user_achievements_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_badges user_badges_badge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_badge_id_fkey FOREIGN KEY (badge_id) REFERENCES public.badges(id) ON DELETE CASCADE;


--
-- Name: user_badges user_badges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_badges
    ADD CONSTRAINT user_badges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_concept_mastery user_concept_mastery_concept_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_concept_mastery
    ADD CONSTRAINT user_concept_mastery_concept_id_fkey FOREIGN KEY (concept_id) REFERENCES public.concepts(id) ON DELETE CASCADE;


--
-- Name: user_concept_mastery user_concept_mastery_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_concept_mastery
    ADD CONSTRAINT user_concept_mastery_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_daily_ai_challenges user_daily_ai_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_ai_challenges
    ADD CONSTRAINT user_daily_ai_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_daily_challenges user_daily_challenges_challenge_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_challenges
    ADD CONSTRAINT user_daily_challenges_challenge_id_fkey FOREIGN KEY (challenge_id) REFERENCES public.daily_challenges(id) ON DELETE CASCADE;


--
-- Name: user_daily_challenges user_daily_challenges_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_daily_challenges
    ADD CONSTRAINT user_daily_challenges_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_exam_history user_exam_history_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_history
    ADD CONSTRAINT user_exam_history_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: user_exam_history user_exam_history_previous_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_history
    ADD CONSTRAINT user_exam_history_previous_id_fkey FOREIGN KEY (previous_id) REFERENCES public.exams(id) ON DELETE SET NULL;


--
-- Name: user_exam_history user_exam_history_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_history
    ADD CONSTRAINT user_exam_history_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_exam_secondary user_exam_secondary_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_secondary
    ADD CONSTRAINT user_exam_secondary_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: user_exam_secondary user_exam_secondary_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_secondary
    ADD CONSTRAINT user_exam_secondary_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_exam_selection user_exam_selection_current_chapter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_current_chapter_id_fkey FOREIGN KEY (current_chapter_id) REFERENCES public.exam_chapters(id) ON DELETE SET NULL;


--
-- Name: user_exam_selection user_exam_selection_current_subject_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_current_subject_id_fkey FOREIGN KEY (current_subject_id) REFERENCES public.exam_subjects(id) ON DELETE SET NULL;


--
-- Name: user_exam_selection user_exam_selection_current_topic_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_current_topic_id_fkey FOREIGN KEY (current_topic_id) REFERENCES public.exam_topics(id) ON DELETE SET NULL;


--
-- Name: user_exam_selection user_exam_selection_exam_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_exam_id_fkey FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE CASCADE;


--
-- Name: user_exam_selection user_exam_selection_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_exam_selection
    ADD CONSTRAINT user_exam_selection_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_kv_store user_kv_store_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_kv_store
    ADD CONSTRAINT user_kv_store_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_roles user_roles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_roles
    ADD CONSTRAINT user_roles_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_streaks user_streaks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_streaks
    ADD CONSTRAINT user_streaks_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: user_xp user_xp_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_xp
    ADD CONSTRAINT user_xp_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: xp_events xp_events_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.xp_events
    ADD CONSTRAINT xp_events_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;


--
-- Name: content_review_events Admins can insert review events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can insert review events" ON public.content_review_events FOR INSERT TO authenticated WITH CHECK ((public.has_role(auth.uid(), 'admin'::public.app_role) AND (actor_id = auth.uid())));


--
-- Name: beta_feedback Admins can update feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can update feedback" ON public.beta_feedback FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_feedback Admins can view all feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all feedback" ON public.beta_feedback FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: ai_response_ratings Admins can view all ratings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view all ratings" ON public.ai_response_ratings FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: content_review_events Admins can view review events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins can view review events" ON public.content_review_events FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: achievements Admins manage achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage achievements" ON public.achievements TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_architect_runs Admins manage architect runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage architect runs" ON public.exam_architect_runs TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_experiment_assignments Admins manage assignments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage assignments" ON public.beta_experiment_assignments TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: badges Admins manage badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage badges" ON public.badges TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_cutoffs Admins manage cutoffs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage cutoffs" ON public.exam_cutoffs USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: daily_challenges Admins manage daily challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage daily challenges" ON public.daily_challenges TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: content_documents Admins manage documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage documents" ON public.content_documents TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_eligibility_rules Admins manage eligibility rules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage eligibility rules" ON public.exam_eligibility_rules USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_embeddings Admins manage exam embeddings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage exam embeddings" ON public.exam_embeddings TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_intelligence Admins manage exam intelligence; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage exam intelligence" ON public.exam_intelligence TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_knowledge_graph Admins manage exam knowledge graph; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage exam knowledge graph" ON public.exam_knowledge_graph TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_experiments Admins manage experiments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage experiments" ON public.beta_experiments TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: content_extracted_items Admins manage extracted items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage extracted items" ON public.content_extracted_items TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_invites Admins manage invites; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage invites" ON public.beta_invites TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: content_ingestion_jobs Admins manage jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage jobs" ON public.content_ingestion_jobs TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_referrals Admins manage referrals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage referrals" ON public.beta_referrals TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_releases Admins manage releases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage releases" ON public.beta_releases TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_remote_config Admins manage remote config; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage remote config" ON public.beta_remote_config TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_roadmap_milestones Admins manage roadmap milestones; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage roadmap milestones" ON public.exam_roadmap_milestones USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: content_sources Admins manage source catalog; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage source catalog" ON public.content_sources TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_vacancies Admins manage vacancies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage vacancies" ON public.exam_vacancies USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_waitlist Admins manage waitlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins manage waitlist" ON public.beta_waitlist TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: beta_invite_redemptions Admins see all redemptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins see all redemptions" ON public.beta_invite_redemptions TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_architect_runs Admins view architect runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Admins view architect runs" ON public.exam_architect_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: achievements Anyone authed reads achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone authed reads achievements" ON public.achievements FOR SELECT TO authenticated USING (true);


--
-- Name: badges Anyone authed reads badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone authed reads badges" ON public.badges FOR SELECT TO authenticated USING (true);


--
-- Name: daily_challenges Anyone authed reads daily challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone authed reads daily challenges" ON public.daily_challenges FOR SELECT TO authenticated USING (true);


--
-- Name: beta_waitlist Anyone can join waitlist; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can join waitlist" ON public.beta_waitlist FOR INSERT TO authenticated, anon WITH CHECK (((name IS NOT NULL) AND ((length(btrim(name)) >= 1) AND (length(btrim(name)) <= 200)) AND (email IS NOT NULL) AND ((length(email) >= 3) AND (length(email) <= 320)) AND (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'::text) AND (priority = 0) AND (status = 'waiting'::public.beta_waitlist_status) AND ("position" IS NULL) AND ((user_id IS NULL) OR (user_id = auth.uid()))));


--
-- Name: exam_cutoffs Anyone can view cutoffs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view cutoffs" ON public.exam_cutoffs FOR SELECT USING (true);


--
-- Name: exam_eligibility_rules Anyone can view eligibility rules; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view eligibility rules" ON public.exam_eligibility_rules FOR SELECT USING (true);


--
-- Name: exam_roadmap_milestones Anyone can view roadmap milestones; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view roadmap milestones" ON public.exam_roadmap_milestones FOR SELECT USING (true);


--
-- Name: exam_vacancies Anyone can view vacancies; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Anyone can view vacancies" ON public.exam_vacancies FOR SELECT USING (true);


--
-- Name: content_extracted_items Authenticated read published approved items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated read published approved items" ON public.content_extracted_items FOR SELECT TO authenticated USING (((approved = true) AND (EXISTS ( SELECT 1
   FROM public.content_documents d
  WHERE ((d.id = content_extracted_items.document_id) AND (d.review_status = 'published'::text) AND (d.status = 'ready'::text))))));


--
-- Name: content_documents Authenticated read published documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Authenticated read published documents" ON public.content_documents FOR SELECT TO authenticated USING (((review_status = 'published'::text) AND (status = 'ready'::text)));


--
-- Name: exam_categories Exam categories are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam categories are public" ON public.exam_categories FOR SELECT USING (true);


--
-- Name: exam_chapters Exam chapters are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam chapters are public" ON public.exam_chapters FOR SELECT USING (true);


--
-- Name: exam_embeddings Exam embeddings readable by authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam embeddings readable by authenticated" ON public.exam_embeddings FOR SELECT TO authenticated USING (true);


--
-- Name: exam_knowledge_graph Exam knowledge graph is public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam knowledge graph is public" ON public.exam_knowledge_graph FOR SELECT USING (true);


--
-- Name: exam_subjects Exam subjects are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam subjects are public" ON public.exam_subjects FOR SELECT USING (true);


--
-- Name: exam_topics Exam topics are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Exam topics are public" ON public.exam_topics FOR SELECT USING (true);


--
-- Name: exams Official exams are public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Official exams are public" ON public.exams FOR SELECT USING ((source = 'official'::text));


--
-- Name: pyq_papers Only admins can modify PYQ papers; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can modify PYQ papers" ON public.pyq_papers TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: pyq_questions Only admins can modify PYQ questions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Only admins can modify PYQ questions" ON public.pyq_questions TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: pyq_papers PYQ papers are viewable by everyone; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "PYQ papers are viewable by everyone" ON public.pyq_papers FOR SELECT USING (true);


--
-- Name: pyq_questions PYQ questions are viewable by everyone; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "PYQ questions are viewable by everyone" ON public.pyq_questions FOR SELECT USING (true);


--
-- Name: exam_intelligence Published exam intelligence is public; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Published exam intelligence is public" ON public.exam_intelligence FOR SELECT USING (((status = 'published'::text) OR (status = 'superseded'::text) OR (status = 'rolled_back'::text)));


--
-- Name: beta_experiments Signed-in users can list experiments; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Signed-in users can list experiments" ON public.beta_experiments FOR SELECT TO authenticated USING (true);


--
-- Name: beta_invites Signed-in users can look up an invite; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Signed-in users can look up an invite" ON public.beta_invites FOR SELECT TO authenticated USING (true);


--
-- Name: beta_releases Signed-in users read releases; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Signed-in users read releases" ON public.beta_releases FOR SELECT TO authenticated USING (true);


--
-- Name: beta_remote_config Signed-in users read remote config; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Signed-in users read remote config" ON public.beta_remote_config FOR SELECT TO authenticated USING (true);


--
-- Name: content_sources Signed-in users read source catalog; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Signed-in users read source catalog" ON public.content_sources FOR SELECT TO authenticated USING (true);


--
-- Name: user_exam_secondary Users add own secondary exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users add own secondary exams" ON public.user_exam_secondary FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_exam_history Users append own exam history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users append own exam history" ON public.user_exam_history FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: agent_jobs Users can create their own agent jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can create their own agent jobs" ON public.agent_jobs FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: agent_jobs Users can delete their own agent jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can delete their own agent jobs" ON public.agent_jobs FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: ai_response_ratings Users can manage their own ratings; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can manage their own ratings" ON public.ai_response_ratings TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: beta_feedback Users can submit their own feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can submit their own feedback" ON public.beta_feedback FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) OR (user_id IS NULL)));


--
-- Name: agent_jobs Users can update their own agent jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can update their own agent jobs" ON public.agent_jobs FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: agent_job_events Users can view their own agent job events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own agent job events" ON public.agent_job_events FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: agent_jobs Users can view their own agent jobs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own agent jobs" ON public.agent_jobs FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: beta_feedback Users can view their own feedback; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users can view their own feedback" ON public.beta_feedback FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exams Users create custom exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users create custom exams" ON public.exams FOR INSERT TO authenticated WITH CHECK (((source = 'custom'::text) AND (created_by = auth.uid())));


--
-- Name: quest_attempts Users create own quest attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users create own quest attempts" ON public.quest_attempts FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: quest_definitions Users create own quests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users create own quests" ON public.quest_definitions FOR INSERT WITH CHECK ((auth.uid() = owner_id));


--
-- Name: mock_blueprint_versions Users delete own blueprint versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own blueprint versions" ON public.mock_blueprint_versions FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: exams Users delete own custom exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own custom exams" ON public.exams FOR DELETE TO authenticated USING (((source = 'custom'::text) AND (created_by = auth.uid())));


--
-- Name: user_exam_selection Users delete own exam selection; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own exam selection" ON public.user_exam_selection FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: quest_attempts Users delete own quest attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own quest attempts" ON public.quest_attempts FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: quest_definitions Users delete own quests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users delete own quests" ON public.quest_definitions FOR DELETE USING ((auth.uid() = owner_id));


--
-- Name: beta_experiment_assignments Users insert own assignment; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own assignment" ON public.beta_experiment_assignments FOR INSERT TO authenticated WITH CHECK ((user_id = auth.uid()));


--
-- Name: mock_blueprint_versions Users insert own blueprint versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own blueprint versions" ON public.mock_blueprint_versions FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: certificates Users insert own certificates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own certificates" ON public.certificates FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: quest_room_results Users insert own quest room results; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own quest room results" ON public.quest_room_results FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: beta_referrals Users insert own referrals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert own referrals" ON public.beta_referrals FOR INSERT TO authenticated WITH CHECK ((referrer_id = auth.uid()));


--
-- Name: raman_analytics_events Users insert their own raman analytics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users insert their own raman analytics" ON public.raman_analytics_events FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: pyq_session_attempts Users manage own PYQ attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own PYQ attempts" ON public.pyq_session_attempts TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pyq_bookmarks Users manage own PYQ bookmarks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own PYQ bookmarks" ON public.pyq_bookmarks TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pyq_flags Users manage own PYQ flags; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own PYQ flags" ON public.pyq_flags TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pyq_practice_sessions Users manage own PYQ sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own PYQ sessions" ON public.pyq_practice_sessions TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: mock_blueprints Users manage own blueprints; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own blueprints" ON public.mock_blueprints USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: exam_bookmarks Users manage own bookmarks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own bookmarks" ON public.exam_bookmarks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_daily_challenges Users manage own daily challenges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own daily challenges" ON public.user_daily_challenges TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: study_plan_items Users manage own plan items; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own plan items" ON public.study_plan_items TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: study_plans Users manage own plans; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own plans" ON public.study_plans TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_quiz_generations Users manage own quiz gens; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own quiz gens" ON public.ai_quiz_generations TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: smart_flashcard_reviews Users manage own reviews; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own reviews" ON public.smart_flashcard_reviews TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_tutor_messages Users manage own tutor messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own tutor messages" ON public.ai_tutor_messages TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_tutor_sessions Users manage own tutor sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage own tutor sessions" ON public.ai_tutor_sessions TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_assets Users manage their own learning assets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own learning assets" ON public.learning_assets USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: notification_preferences Users manage their own notification preferences; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own notification preferences" ON public.notification_preferences TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_chunks Users manage their own pdf chunks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own pdf chunks" ON public.pdf_chunks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_documents Users manage their own pdf documents; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own pdf documents" ON public.pdf_documents USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_reading_progress Users manage their own pdf reading progress; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own pdf reading progress" ON public.pdf_reading_progress USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_search_history Users manage their own pdf search history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own pdf search history" ON public.pdf_search_history USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_sections Users manage their own pdf sections; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own pdf sections" ON public.pdf_sections USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_user_memory Users manage their own raman memory; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own raman memory" ON public.raman_user_memory TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: pdf_selection_marks Users manage their own selection marks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users manage their own selection marks" ON public.pdf_selection_marks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_xp Users read all xp for leaderboard; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read all xp for leaderboard" ON public.user_xp FOR SELECT TO authenticated USING (true);


--
-- Name: user_achievements Users read own achievements; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own achievements" ON public.user_achievements FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_badges Users read own badges; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own badges" ON public.user_badges FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: mock_blueprint_versions Users read own blueprint versions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own blueprint versions" ON public.mock_blueprint_versions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: certificates Users read own certificates; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own certificates" ON public.certificates FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exams Users read own custom exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own custom exams" ON public.exams FOR SELECT TO authenticated USING (((source = 'custom'::text) AND (created_by = auth.uid())));


--
-- Name: user_exam_history Users read own exam history; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own exam history" ON public.user_exam_history FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_exam_selection Users read own exam selection; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own exam selection" ON public.user_exam_selection FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: quest_attempts Users read own quest attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own quest attempts" ON public.quest_attempts FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: quest_room_results Users read own quest room results; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own quest room results" ON public.quest_room_results FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: quest_definitions Users read own quests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own quests" ON public.quest_definitions FOR SELECT USING ((auth.uid() = owner_id));


--
-- Name: user_exam_secondary Users read own secondary exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own secondary exams" ON public.user_exam_secondary FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: xp_events Users read own xp events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read own xp events" ON public.xp_events FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: raman_analytics_events Users read their own raman analytics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users read their own raman analytics" ON public.raman_analytics_events FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_exam_secondary Users remove own secondary exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users remove own secondary exams" ON public.user_exam_secondary FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: beta_experiment_assignments Users see own assignment; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users see own assignment" ON public.beta_experiment_assignments FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: beta_invite_redemptions Users see own redemptions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users see own redemptions" ON public.beta_invite_redemptions FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: beta_referrals Users see own referrals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users see own referrals" ON public.beta_referrals FOR SELECT TO authenticated USING (((referrer_id = auth.uid()) OR (referee_id = auth.uid())));


--
-- Name: beta_waitlist Users see own waitlist row; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users see own waitlist row" ON public.beta_waitlist FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: exams Users update own custom exams; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own custom exams" ON public.exams FOR UPDATE TO authenticated USING (((source = 'custom'::text) AND (created_by = auth.uid()))) WITH CHECK (((source = 'custom'::text) AND (created_by = auth.uid())));


--
-- Name: user_exam_selection Users update own exam selection; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own exam selection" ON public.user_exam_selection FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: quest_attempts Users update own quest attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own quest attempts" ON public.quest_attempts FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: quest_room_results Users update own quest room results; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own quest room results" ON public.quest_room_results FOR UPDATE USING ((auth.uid() = user_id));


--
-- Name: quest_definitions Users update own quests; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users update own quests" ON public.quest_definitions FOR UPDATE USING ((auth.uid() = owner_id));


--
-- Name: user_exam_selection Users write own exam selection; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "Users write own exam selection" ON public.user_exam_selection FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_mfa_status admin can read all mfa status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin can read all mfa status" ON public.admin_mfa_status FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: admin_session_revocations admin can read revocations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin can read revocations" ON public.admin_session_revocations FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: referral_fraud_signals admin fraud read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin fraud read" ON public.referral_fraud_signals FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: referral_fraud_signals admin fraud update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admin fraud update" ON public.referral_fraud_signals FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: admin_feature_flags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_feature_flags ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_impersonation_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_impersonation_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_invitations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_invitations admin_invitations_read_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY admin_invitations_read_admin ON public.admin_invitations FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: admin_known_devices; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_known_devices ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_mfa_status; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_mfa_status ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_security_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_security_events ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_session_revocations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_session_revocations ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_step_up_verifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.admin_step_up_verifications ENABLE ROW LEVEL SECURITY;

--
-- Name: worker_metrics admins can read worker metrics; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins can read worker metrics" ON public.worker_metrics FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_notifications admins delete notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins delete notifications" ON public.exam_notifications FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_notifications admins insert notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins insert notifications" ON public.exam_notifications FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: notification_ingestion_sources admins manage ingestion sources; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins manage ingestion sources" ON public.notification_ingestion_sources TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_notifications admins read all notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins read all notifications" ON public.exam_notifications FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: notification_ingestion_runs admins read ingestion runs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins read ingestion runs" ON public.notification_ingestion_runs FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: exam_notifications admins update notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "admins update notifications" ON public.exam_notifications FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: agent_job_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.agent_job_events ENABLE ROW LEVEL SECURITY;

--
-- Name: agent_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.agent_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_flashcard_decks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_flashcard_decks ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_flashcard_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_flashcard_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_flashcard_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_flashcard_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_flashcards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_flashcards ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_generated_quizzes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_generated_quizzes ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_note_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_note_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_quiz_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_quiz_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_quiz_folders; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_quiz_folders ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_quiz_generations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_quiz_generations ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_response_ratings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_response_ratings ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_tutor_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_tutor_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: ai_tutor_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.ai_tutor_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: answer_confidence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.answer_confidence ENABLE ROW LEVEL SECURITY;

--
-- Name: quiz_attempts attempts_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY attempts_select_admin ON public.quiz_attempts FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: quiz_attempts attempts_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY attempts_select_own ON public.quiz_attempts FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: role_audit_log audit_read_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY audit_read_admin ON public.role_audit_log FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.badges ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_experiment_assignments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_experiment_assignments ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_experiments; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_experiments ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_feedback; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_feedback ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_invite_redemptions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_invite_redemptions ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_referrals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_referrals ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_releases; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_releases ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_remote_config; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_remote_config ENABLE ROW LEVEL SECURITY;

--
-- Name: beta_waitlist; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.beta_waitlist ENABLE ROW LEVEL SECURITY;

--
-- Name: bookmarks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;

--
-- Name: bookmarks bookmarks_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY bookmarks_own ON public.bookmarks TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_campaigns campaigns admin write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "campaigns admin write" ON public.referral_campaigns TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: referral_campaigns campaigns read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "campaigns read" ON public.referral_campaigns FOR SELECT TO authenticated USING (true);


--
-- Name: categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

--
-- Name: categories categories_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY categories_admin_write ON public.categories TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: categories categories_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY categories_public_read ON public.categories FOR SELECT TO authenticated, anon USING (true);


--
-- Name: celebration_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.celebration_events ENABLE ROW LEVEL SECURITY;

--
-- Name: certificates; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;

--
-- Name: chapters; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.chapters ENABLE ROW LEVEL SECURITY;

--
-- Name: chapters chapters_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY chapters_admin_write ON public.chapters TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: chapters chapters_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY chapters_public_read ON public.chapters FOR SELECT TO authenticated, anon USING (true);


--
-- Name: communities; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

--
-- Name: community_memberships; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;

--
-- Name: concept_edges concept edges readable to authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "concept edges readable to authenticated" ON public.concept_edges FOR SELECT TO authenticated USING (true);


--
-- Name: concept_edges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.concept_edges ENABLE ROW LEVEL SECURITY;

--
-- Name: concept_exam_weights; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.concept_exam_weights ENABLE ROW LEVEL SECURITY;

--
-- Name: concept_exam_weights concept_exam_weights readable to authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "concept_exam_weights readable to authenticated" ON public.concept_exam_weights FOR SELECT TO authenticated USING (true);


--
-- Name: concept_memory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.concept_memory ENABLE ROW LEVEL SECURITY;

--
-- Name: concepts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.concepts ENABLE ROW LEVEL SECURITY;

--
-- Name: concepts concepts readable to authenticated; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "concepts readable to authenticated" ON public.concepts FOR SELECT TO authenticated USING (true);


--
-- Name: content_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: content_extracted_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_extracted_items ENABLE ROW LEVEL SECURITY;

--
-- Name: content_ingestion_jobs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_ingestion_jobs ENABLE ROW LEVEL SECURITY;

--
-- Name: content_review_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_review_events ENABLE ROW LEVEL SECURITY;

--
-- Name: content_sources; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.content_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: daily_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.daily_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: daily_missions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.daily_missions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_concept_mastery delete own mastery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "delete own mastery" ON public.user_concept_mastery FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_concepts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.document_concepts ENABLE ROW LEVEL SECURITY;

--
-- Name: document_knowledge; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.document_knowledge ENABLE ROW LEVEL SECURITY;

--
-- Name: document_questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.document_questions ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_architect_runs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_architect_runs ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_bookmarks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_bookmarks ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_categories; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_categories ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_chapters; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_chapters ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_cutoffs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_cutoffs ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_eligibility_rules; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_eligibility_rules ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_embeddings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_embeddings ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_intelligence; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_intelligence ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_knowledge_graph; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_knowledge_graph ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_notifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_notifications ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_roadmap_milestones; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_roadmap_milestones ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_subjects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_subjects ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_topics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_topics ENABLE ROW LEVEL SECURITY;

--
-- Name: exam_vacancies; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exam_vacancies ENABLE ROW LEVEL SECURITY;

--
-- Name: exams; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_feature_flags feature_flags_read_auth; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY feature_flags_read_auth ON public.admin_feature_flags FOR SELECT TO authenticated USING (true);


--
-- Name: flashcards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.flashcards ENABLE ROW LEVEL SECURITY;

--
-- Name: flashcards flashcards_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY flashcards_admin_write ON public.flashcards TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: flashcards flashcards_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY flashcards_public_read ON public.flashcards FOR SELECT TO authenticated, anon USING (true);


--
-- Name: admin_impersonation_sessions impersonation_read_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY impersonation_read_admin ON public.admin_impersonation_sessions FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: user_concept_mastery insert own mastery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "insert own mastery" ON public.user_concept_mastery FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_kv_store kv_owner_all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY kv_owner_all ON public.user_kv_store TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: leaderboard_snapshots leaderboard read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "leaderboard read" ON public.leaderboard_snapshots FOR SELECT TO authenticated USING (true);


--
-- Name: leaderboard_snapshots; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.leaderboard_snapshots ENABLE ROW LEVEL SECURITY;

--
-- Name: learner_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learner_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_assets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_assets ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_classification_queue; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_classification_queue ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_classifications; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_classifications ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_edges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_edges ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_events ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_insights; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_insights ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_objects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_objects ENABLE ROW LEVEL SECURITY;

--
-- Name: learning_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.learning_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: student_ambassador_levels levels admin write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "levels admin write" ON public.student_ambassador_levels TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: student_ambassador_levels levels read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "levels read" ON public.student_ambassador_levels FOR SELECT TO authenticated USING (true);


--
-- Name: mistakes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mistakes ENABLE ROW LEVEL SECURITY;

--
-- Name: mock_blueprint_versions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mock_blueprint_versions ENABLE ROW LEVEL SECURITY;

--
-- Name: mock_blueprints; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.mock_blueprints ENABLE ROW LEVEL SECURITY;

--
-- Name: study_notes notes_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notes_admin_write ON public.study_notes TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: study_notes notes_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY notes_public_read ON public.study_notes FOR SELECT TO authenticated, anon USING (true);


--
-- Name: notification_ingestion_runs; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notification_ingestion_runs ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_ingestion_sources; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notification_ingestion_sources ENABLE ROW LEVEL SECURITY;

--
-- Name: notification_preferences; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

--
-- Name: nova_goals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nova_goals ENABLE ROW LEVEL SECURITY;

--
-- Name: nova_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nova_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: nova_recommendations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nova_recommendations ENABLE ROW LEVEL SECURITY;

--
-- Name: nova_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.nova_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: user_daily_ai_challenges own ai challenges delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ai challenges delete" ON public.user_daily_ai_challenges FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: user_daily_ai_challenges own ai challenges insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ai challenges insert" ON public.user_daily_ai_challenges FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: user_daily_ai_challenges own ai challenges select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ai challenges select" ON public.user_daily_ai_challenges FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: user_daily_ai_challenges own ai challenges update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ai challenges update" ON public.user_daily_ai_challenges FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_quiz_attempts own ai quiz attempts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own ai quiz attempts" ON public.ai_quiz_attempts USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_artifacts own artifacts; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own artifacts" ON public.raman_artifacts TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_flashcards own cards; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own cards" ON public.ai_flashcards USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: celebration_events own celebrations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own celebrations" ON public.celebration_events FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: celebration_events own celebrations update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own celebrations update" ON public.celebration_events FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: learning_classifications own classifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own classifications" ON public.learning_classifications USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: concept_memory own concept_memory — delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own concept_memory — delete" ON public.concept_memory FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: concept_memory own concept_memory — insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own concept_memory — insert" ON public.concept_memory FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: concept_memory own concept_memory — select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own concept_memory — select" ON public.concept_memory FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: concept_memory own concept_memory — update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own concept_memory — update" ON public.concept_memory FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: answer_confidence own confidence; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own confidence" ON public.answer_confidence USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_conversations own conversations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own conversations" ON public.raman_conversations TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_flashcard_decks own decks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own decks" ON public.ai_flashcard_decks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: admin_known_devices own devices; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own devices" ON public.admin_known_devices FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: document_concepts own document_concepts - delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_concepts - delete" ON public.document_concepts FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_concepts own document_concepts - insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_concepts - insert" ON public.document_concepts FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: document_concepts own document_concepts - select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_concepts - select" ON public.document_concepts FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_concepts own document_concepts - update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_concepts - update" ON public.document_concepts FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: document_knowledge own document_knowledge - delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_knowledge - delete" ON public.document_knowledge FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_knowledge own document_knowledge - insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_knowledge - insert" ON public.document_knowledge FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: document_knowledge own document_knowledge - select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_knowledge - select" ON public.document_knowledge FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_knowledge own document_knowledge - update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_knowledge - update" ON public.document_knowledge FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: document_questions own document_questions - delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_questions - delete" ON public.document_questions FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_questions own document_questions - insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_questions - insert" ON public.document_questions FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: document_questions own document_questions - select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_questions - select" ON public.document_questions FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: document_questions own document_questions - update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own document_questions - update" ON public.document_questions FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_events own events insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own events insert" ON public.referral_events FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) OR (user_id IS NULL)));


--
-- Name: referral_events own events read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own events read" ON public.referral_events FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: ai_flashcard_folders own folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own folders" ON public.ai_flashcard_folders USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_note_folders own folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own folders" ON public.ai_note_folders TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_generated_quizzes own generated quizzes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own generated quizzes" ON public.ai_generated_quizzes USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_insights own insights; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own insights" ON public.learning_insights USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_invites own invites insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own invites insert" ON public.referral_invites FOR INSERT TO authenticated WITH CHECK (((auth.uid() = inviter_id) OR (auth.uid() = signup_user_id)));


--
-- Name: referral_invites own invites read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own invites read" ON public.referral_invites FOR SELECT TO authenticated USING (((auth.uid() = inviter_id) OR (auth.uid() = signup_user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: referral_invites own invites update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own invites update" ON public.referral_invites FOR UPDATE TO authenticated USING (((auth.uid() = inviter_id) OR public.has_role(auth.uid(), 'admin'::public.app_role))) WITH CHECK (((auth.uid() = inviter_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: learner_stats own learner stats select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learner stats select" ON public.learner_stats FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: learner_stats own learner stats update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learner stats update" ON public.learner_stats FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: learner_stats own learner stats upsert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learner stats upsert" ON public.learner_stats FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_events own learning events delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning events delete" ON public.learning_events FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: learning_events own learning events insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning events insert" ON public.learning_events FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_events own learning events select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning events select" ON public.learning_events FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: learning_events own learning events update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning events update" ON public.learning_events FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_edges own learning_edges — delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_edges — delete" ON public.learning_edges FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: learning_edges own learning_edges — insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_edges — insert" ON public.learning_edges FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_edges own learning_edges — select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_edges — select" ON public.learning_edges FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: learning_edges own learning_edges — update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_edges — update" ON public.learning_edges FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_objects own learning_objects — delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_objects — delete" ON public.learning_objects FOR DELETE TO authenticated USING ((auth.uid() = user_id));


--
-- Name: learning_objects own learning_objects — insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_objects — insert" ON public.learning_objects FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_objects own learning_objects — select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_objects — select" ON public.learning_objects FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: learning_objects own learning_objects — update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own learning_objects — update" ON public.learning_objects FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_messages own messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own messages" ON public.raman_messages TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: admin_mfa_status own mfa status; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own mfa status" ON public.admin_mfa_status FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: daily_missions own missions delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own missions delete" ON public.daily_missions FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: daily_missions own missions insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own missions insert" ON public.daily_missions FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: daily_missions own missions select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own missions select" ON public.daily_missions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: daily_missions own missions update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own missions update" ON public.daily_missions FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: mistakes own mistakes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own mistakes" ON public.mistakes USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_notes own notes; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own notes" ON public.ai_notes TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: admin_notifications own notifications mark read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own notifications mark read" ON public.admin_notifications FOR UPDATE TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: admin_notifications own notifications read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own notifications read" ON public.admin_notifications FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: nova_goals own nova goals; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own nova goals" ON public.nova_goals USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: nova_messages own nova messages; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own nova messages" ON public.nova_messages USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: nova_recommendations own nova recs; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own nova recs" ON public.nova_recommendations USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: nova_sessions own nova sessions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own nova sessions" ON public.nova_sessions USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: student_profile own profile; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own profile" ON public.student_profile USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_progress own progress read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own progress read" ON public.referral_progress FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: referral_progress own progress update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own progress update" ON public.referral_progress FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_progress own progress upsert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own progress upsert" ON public.referral_progress FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_classification_queue own queue; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own queue" ON public.learning_classification_queue USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_quiz_folders own quiz folders; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own quiz folders" ON public.ai_quiz_folders USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_rate_buckets own rate buckets; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own rate buckets" ON public.raman_rate_buckets TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: reader_annotations own reader_annotations; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reader_annotations" ON public.reader_annotations USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: reader_bookmarks own reader_bookmarks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reader_bookmarks" ON public.reader_bookmarks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: reader_events own reader_events insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reader_events insert" ON public.reader_events FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: reader_events own reader_events select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reader_events select" ON public.reader_events FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: reader_highlights own reader_highlights; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reader_highlights" ON public.reader_highlights USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: recovery_tasks own recovery tasks; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own recovery tasks" ON public.recovery_tasks USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_codes own referral code read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own referral code read" ON public.referral_codes FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: referral_codes own referral code update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own referral code update" ON public.referral_codes FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_codes own referral code write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own referral code write" ON public.referral_codes FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));


--
-- Name: ai_flashcard_reviews own reviews; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own reviews" ON public.ai_flashcard_reviews USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_rewards own rewards read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own rewards read" ON public.referral_rewards FOR SELECT TO authenticated USING (((auth.uid() = user_id) OR public.has_role(auth.uid(), 'admin'::public.app_role)));


--
-- Name: learning_sessions own sessions delete; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own sessions delete" ON public.learning_sessions FOR DELETE USING ((auth.uid() = user_id));


--
-- Name: learning_sessions own sessions insert; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own sessions insert" ON public.learning_sessions FOR INSERT WITH CHECK ((auth.uid() = user_id));


--
-- Name: learning_sessions own sessions select; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own sessions select" ON public.learning_sessions FOR SELECT USING ((auth.uid() = user_id));


--
-- Name: learning_sessions own sessions update; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own sessions update" ON public.learning_sessions FOR UPDATE USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_share_events own share events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own share events" ON public.referral_share_events TO authenticated USING ((user_id = auth.uid())) WITH CHECK ((user_id = auth.uid()));


--
-- Name: admin_step_up_verifications own step-up rows; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "own step-up rows" ON public.admin_step_up_verifications FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: referral_landing_events owners see own landing events; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "owners see own landing events" ON public.referral_landing_events FOR SELECT TO authenticated USING ((EXISTS ( SELECT 1
   FROM public.referral_codes rc
  WHERE ((rc.code = referral_landing_events.referral_code) AND (rc.user_id = auth.uid())))));


--
-- Name: pdf_chunks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_chunks ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_documents; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_documents ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_reading_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_reading_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_search_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_search_history ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_sections; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_sections ENABLE ROW LEVEL SECURITY;

--
-- Name: pdf_selection_marks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pdf_selection_marks ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

--
-- Name: profiles profiles_insert_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_insert_own ON public.profiles FOR INSERT TO authenticated WITH CHECK ((auth.uid() = id));


--
-- Name: profiles profiles_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select_admin ON public.profiles FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: profiles profiles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_select_own ON public.profiles FOR SELECT TO authenticated USING ((auth.uid() = id));


--
-- Name: profiles profiles_update_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE TO authenticated USING ((auth.uid() = id)) WITH CHECK ((auth.uid() = id));


--
-- Name: communities public read communities; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "public read communities" ON public.communities FOR SELECT TO authenticated, anon USING (true);


--
-- Name: pyq_bookmarks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_bookmarks ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_clusters; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_clusters ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_clusters pyq_clusters read all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pyq_clusters read all" ON public.pyq_clusters FOR SELECT TO authenticated USING (true);


--
-- Name: pyq_concept_weights; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_concept_weights ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_concept_weights pyq_concept_weights read all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pyq_concept_weights read all" ON public.pyq_concept_weights FOR SELECT TO authenticated USING (true);


--
-- Name: pyq_embeddings; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_embeddings ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_flags; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_flags ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_papers; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_papers ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_practice_sessions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_practice_sessions ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_question_clusters; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_question_clusters ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_question_clusters pyq_question_clusters read all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pyq_question_clusters read all" ON public.pyq_question_clusters FOR SELECT TO authenticated USING (true);


--
-- Name: pyq_questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_questions ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_session_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_session_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_yearly_stats; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.pyq_yearly_stats ENABLE ROW LEVEL SECURITY;

--
-- Name: pyq_yearly_stats pyq_yearly_stats read all; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "pyq_yearly_stats read all" ON public.pyq_yearly_stats FOR SELECT TO authenticated USING (true);


--
-- Name: quest_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quest_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: quest_definitions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quest_definitions ENABLE ROW LEVEL SECURITY;

--
-- Name: quest_room_results; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quest_room_results ENABLE ROW LEVEL SECURITY;

--
-- Name: questions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;

--
-- Name: questions questions_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY questions_admin_write ON public.questions TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: questions questions_select_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY questions_select_admin ON public.questions FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: quiz_attempts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quiz_attempts ENABLE ROW LEVEL SECURITY;

--
-- Name: quizzes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.quizzes ENABLE ROW LEVEL SECURITY;

--
-- Name: quizzes quizzes_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY quizzes_admin_write ON public.quizzes TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: quizzes quizzes_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY quizzes_public_read ON public.quizzes FOR SELECT TO authenticated, anon USING (true);


--
-- Name: raman_analytics_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_analytics_events ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_artifacts; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_artifacts ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_conversations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_conversations ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_messages; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_messages ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_priority_scores; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_priority_scores ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_priority_scores raman_priority_scores_modify_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY raman_priority_scores_modify_own ON public.raman_priority_scores TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: raman_priority_scores raman_priority_scores_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY raman_priority_scores_select_own ON public.raman_priority_scores FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: raman_rate_buckets; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_rate_buckets ENABLE ROW LEVEL SECURITY;

--
-- Name: raman_user_memory; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.raman_user_memory ENABLE ROW LEVEL SECURITY;

--
-- Name: user_concept_mastery read own mastery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "read own mastery" ON public.user_concept_mastery FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: exam_notifications read published notifications; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "read published notifications" ON public.exam_notifications FOR SELECT TO authenticated USING ((status = 'published'::text));


--
-- Name: reader_annotations; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reader_annotations ENABLE ROW LEVEL SECURITY;

--
-- Name: reader_bookmarks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reader_bookmarks ENABLE ROW LEVEL SECURITY;

--
-- Name: reader_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reader_events ENABLE ROW LEVEL SECURITY;

--
-- Name: reader_highlights; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reader_highlights ENABLE ROW LEVEL SECURITY;

--
-- Name: recovery_tasks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.recovery_tasks ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_attributions; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_attributions ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_campaigns; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_campaigns ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_codes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_fraud_signals; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_fraud_signals ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_invites; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_invites ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_landing_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_landing_events ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_progress; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_progress ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_rewards; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;

--
-- Name: referral_share_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.referral_share_events ENABLE ROW LEVEL SECURITY;

--
-- Name: reward_catalog reward catalog admin write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "reward catalog admin write" ON public.reward_catalog TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: reward_catalog reward catalog read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "reward catalog read" ON public.reward_catalog FOR SELECT TO authenticated USING (true);


--
-- Name: reward_catalog; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.reward_catalog ENABLE ROW LEVEL SECURITY;

--
-- Name: role_audit_log; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.role_audit_log ENABLE ROW LEVEL SECURITY;

--
-- Name: admin_security_events security_events_read_admin; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY security_events_read_admin ON public.admin_security_events FOR SELECT TO authenticated USING ((public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'super_admin'::public.app_role)));


--
-- Name: smart_flashcard_reviews; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.smart_flashcard_reviews ENABLE ROW LEVEL SECURITY;

--
-- Name: user_streaks streaks_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY streaks_own ON public.user_streaks TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: student_ambassador_levels; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_ambassador_levels ENABLE ROW LEVEL SECURITY;

--
-- Name: student_profile; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.student_profile ENABLE ROW LEVEL SECURITY;

--
-- Name: study_notes; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_notes ENABLE ROW LEVEL SECURITY;

--
-- Name: study_plan_items; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_plan_items ENABLE ROW LEVEL SECURITY;

--
-- Name: study_plans; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

--
-- Name: subjects; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;

--
-- Name: subjects subjects_admin_write; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY subjects_admin_write ON public.subjects TO authenticated USING (public.has_role(auth.uid(), 'admin'::public.app_role)) WITH CHECK (public.has_role(auth.uid(), 'admin'::public.app_role));


--
-- Name: subjects subjects_public_read; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY subjects_public_read ON public.subjects FOR SELECT TO authenticated, anon USING (true);


--
-- Name: user_concept_mastery update own mastery; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "update own mastery" ON public.user_concept_mastery FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));


--
-- Name: referral_attributions user reads own conversions; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user reads own conversions" ON public.referral_attributions FOR SELECT TO authenticated USING ((converted_user_id = auth.uid()));


--
-- Name: community_memberships user reads own memberships; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY "user reads own memberships" ON public.community_memberships FOR SELECT TO authenticated USING ((user_id = auth.uid()));


--
-- Name: user_achievements; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

--
-- Name: user_badges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_badges ENABLE ROW LEVEL SECURITY;

--
-- Name: user_concept_mastery; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_concept_mastery ENABLE ROW LEVEL SECURITY;

--
-- Name: user_daily_ai_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_daily_ai_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: user_daily_challenges; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_daily_challenges ENABLE ROW LEVEL SECURITY;

--
-- Name: user_exam_history; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_exam_history ENABLE ROW LEVEL SECURITY;

--
-- Name: user_exam_secondary; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_exam_secondary ENABLE ROW LEVEL SECURITY;

--
-- Name: user_exam_selection; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_exam_selection ENABLE ROW LEVEL SECURITY;

--
-- Name: user_kv_store; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_kv_store ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

--
-- Name: user_roles user_roles_select_own; Type: POLICY; Schema: public; Owner: -
--

CREATE POLICY user_roles_select_own ON public.user_roles FOR SELECT TO authenticated USING ((auth.uid() = user_id));


--
-- Name: user_streaks; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

--
-- Name: user_xp; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.user_xp ENABLE ROW LEVEL SECURITY;

--
-- Name: worker_metrics; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.worker_metrics ENABLE ROW LEVEL SECURITY;

--
-- Name: xp_events; Type: ROW SECURITY; Schema: public; Owner: -
--

ALTER TABLE public.xp_events ENABLE ROW LEVEL SECURITY;

--
-- Name: SCHEMA public; Type: ACL; Schema: -; Owner: -
--

GRANT USAGE ON SCHEMA public TO postgres;
GRANT USAGE ON SCHEMA public TO anon;
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT USAGE ON SCHEMA public TO service_role;
GRANT USAGE ON SCHEMA public TO sandbox_exec;


--
-- Name: FUNCTION admin_list_user_sessions(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_list_user_sessions(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_list_user_sessions(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.admin_list_user_sessions(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.admin_list_user_sessions(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.admin_list_user_sessions(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION admin_overview_counts(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_overview_counts() FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_overview_counts() TO anon;
GRANT ALL ON FUNCTION public.admin_overview_counts() TO authenticated;
GRANT ALL ON FUNCTION public.admin_overview_counts() TO service_role;
GRANT ALL ON FUNCTION public.admin_overview_counts() TO sandbox_exec;


--
-- Name: FUNCTION admin_revoke_session(_session_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.admin_revoke_session(_session_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.admin_revoke_session(_session_id uuid) TO anon;
GRANT ALL ON FUNCTION public.admin_revoke_session(_session_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.admin_revoke_session(_session_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.admin_revoke_session(_session_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION agent_jobs_touch_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.agent_jobs_touch_updated_at() TO anon;
GRANT ALL ON FUNCTION public.agent_jobs_touch_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.agent_jobs_touch_updated_at() TO service_role;
GRANT ALL ON FUNCTION public.agent_jobs_touch_updated_at() TO sandbox_exec;


--
-- Name: FUNCTION award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb) TO service_role;
GRANT ALL ON FUNCTION public.award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb) TO sandbox_exec;
GRANT ALL ON FUNCTION public.award_xp(_user_id uuid, _amount integer, _reason text, _metadata jsonb) TO authenticated;


--
-- Name: FUNCTION bootstrap_super_admin(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.bootstrap_super_admin(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.bootstrap_super_admin(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.bootstrap_super_admin(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.bootstrap_super_admin(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.bootstrap_super_admin(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION bulk_promote_extracted_pyqs(_item_ids uuid[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.bulk_promote_extracted_pyqs(_item_ids uuid[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.bulk_promote_extracted_pyqs(_item_ids uuid[]) TO service_role;
GRANT ALL ON FUNCTION public.bulk_promote_extracted_pyqs(_item_ids uuid[]) TO sandbox_exec;
GRANT ALL ON FUNCTION public.bulk_promote_extracted_pyqs(_item_ids uuid[]) TO authenticated;


--
-- Name: FUNCTION cancel_ingestion_job(_job_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.cancel_ingestion_job(_job_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.cancel_ingestion_job(_job_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.cancel_ingestion_job(_job_id uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.cancel_ingestion_job(_job_id uuid) TO authenticated;


--
-- Name: FUNCTION check_concept_prerequisites(_concept_slug text, _user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION compute_raman_priority_scores(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.compute_raman_priority_scores(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.compute_raman_priority_scores(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.compute_raman_priority_scores(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.compute_raman_priority_scores(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION count_super_admins(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.count_super_admins() FROM PUBLIC;
GRANT ALL ON FUNCTION public.count_super_admins() TO anon;
GRANT ALL ON FUNCTION public.count_super_admins() TO authenticated;
GRANT ALL ON FUNCTION public.count_super_admins() TO service_role;
GRANT ALL ON FUNCTION public.count_super_admins() TO sandbox_exec;


--
-- Name: FUNCTION derive_mastery_status(_mastery numeric, _attempts integer); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer) TO anon;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer) TO authenticated;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer) TO service_role;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer) TO sandbox_exec;


--
-- Name: FUNCTION derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) TO anon;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) TO authenticated;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) TO service_role;
GRANT ALL ON FUNCTION public.derive_mastery_status(_mastery numeric, _attempts integer, _recent_accuracy numeric, _days_since integer) TO sandbox_exec;


--
-- Name: FUNCTION enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer, _payload jsonb); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer, _payload jsonb) FROM PUBLIC;
GRANT ALL ON FUNCTION public.enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer, _payload jsonb) TO service_role;
GRANT ALL ON FUNCTION public.enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer, _payload jsonb) TO sandbox_exec;
GRANT ALL ON FUNCTION public.enqueue_ingestion_job(_document_id uuid, _stage text, _priority integer, _payload jsonb) TO authenticated;


--
-- Name: FUNCTION find_root_blockers(_user_id uuid, _limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.find_root_blockers(_user_id uuid, _limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.find_root_blockers(_user_id uuid, _limit integer) TO authenticated;
GRANT ALL ON FUNCTION public.find_root_blockers(_user_id uuid, _limit integer) TO service_role;
GRANT ALL ON FUNCTION public.find_root_blockers(_user_id uuid, _limit integer) TO sandbox_exec;


--
-- Name: FUNCTION generate_weekly_report(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.generate_weekly_report(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.generate_weekly_report(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.generate_weekly_report(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.generate_weekly_report(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_community_stats(_slug text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_community_stats(_slug text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_community_stats(_slug text) TO service_role;
GRANT ALL ON FUNCTION public.get_community_stats(_slug text) TO sandbox_exec;
GRANT ALL ON FUNCTION public.get_community_stats(_slug text) TO anon;
GRANT ALL ON FUNCTION public.get_community_stats(_slug text) TO authenticated;


--
-- Name: FUNCTION get_concept_explanation(_slug text, _user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_concept_explanation(_slug text, _user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_concept_explanation(_slug text, _user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_concept_explanation(_slug text, _user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_concept_explanation(_slug text, _user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_inviter_public(_code text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_inviter_public(_code text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_inviter_public(_code text) TO service_role;
GRANT ALL ON FUNCTION public.get_inviter_public(_code text) TO sandbox_exec;
GRANT ALL ON FUNCTION public.get_inviter_public(_code text) TO anon;
GRANT ALL ON FUNCTION public.get_inviter_public(_code text) TO authenticated;


--
-- Name: FUNCTION get_learning_insights(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_learning_insights(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_learning_insights(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_learning_insights(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_learning_insights(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_learning_timeline(_limit integer, _subject text, _user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_learning_timeline(_limit integer, _subject text, _user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_learning_timeline(_limit integer, _subject text, _user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_learning_timeline(_limit integer, _subject text, _user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_learning_timeline(_limit integer, _subject text, _user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_performance_snapshot(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_performance_snapshot(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_performance_snapshot(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_performance_snapshot(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_performance_snapshot(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_quiz_questions(_quiz_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_quiz_questions(_quiz_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_quiz_questions(_quiz_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_quiz_questions(_quiz_id uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.get_quiz_questions(_quiz_id uuid) TO authenticated;


--
-- Name: FUNCTION get_raman_next_best_action(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_raman_next_best_action(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_raman_next_best_action(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.get_raman_next_best_action(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.get_raman_next_best_action(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION get_strong_topics(_user_id uuid, _limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_strong_topics(_user_id uuid, _limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_strong_topics(_user_id uuid, _limit integer) TO authenticated;
GRANT ALL ON FUNCTION public.get_strong_topics(_user_id uuid, _limit integer) TO service_role;
GRANT ALL ON FUNCTION public.get_strong_topics(_user_id uuid, _limit integer) TO sandbox_exec;


--
-- Name: FUNCTION get_weak_topics(_user_id uuid, _limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.get_weak_topics(_user_id uuid, _limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.get_weak_topics(_user_id uuid, _limit integer) TO authenticated;
GRANT ALL ON FUNCTION public.get_weak_topics(_user_id uuid, _limit integer) TO service_role;
GRANT ALL ON FUNCTION public.get_weak_topics(_user_id uuid, _limit integer) TO sandbox_exec;


--
-- Name: FUNCTION handle_new_user(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC;
GRANT ALL ON FUNCTION public.handle_new_user() TO service_role;
GRANT ALL ON FUNCTION public.handle_new_user() TO sandbox_exec;


--
-- Name: FUNCTION has_fresh_step_up(_user_id uuid, _max_age_seconds integer); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.has_fresh_step_up(_user_id uuid, _max_age_seconds integer) TO anon;
GRANT ALL ON FUNCTION public.has_fresh_step_up(_user_id uuid, _max_age_seconds integer) TO authenticated;
GRANT ALL ON FUNCTION public.has_fresh_step_up(_user_id uuid, _max_age_seconds integer) TO service_role;
GRANT ALL ON FUNCTION public.has_fresh_step_up(_user_id uuid, _max_age_seconds integer) TO sandbox_exec;


--
-- Name: FUNCTION has_role(_user_id uuid, _role public.app_role); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) FROM PUBLIC;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO service_role;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO sandbox_exec;
GRANT ALL ON FUNCTION public.has_role(_user_id uuid, _role public.app_role) TO authenticated;


--
-- Name: FUNCTION heartbeat_ingestion_job(_job_id uuid, _lease_token uuid, _percentage integer, _stage_label text, _estimated_remaining_secs integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.heartbeat_ingestion_job(_job_id uuid, _lease_token uuid, _percentage integer, _stage_label text, _estimated_remaining_secs integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.heartbeat_ingestion_job(_job_id uuid, _lease_token uuid, _percentage integer, _stage_label text, _estimated_remaining_secs integer) TO service_role;
GRANT ALL ON FUNCTION public.heartbeat_ingestion_job(_job_id uuid, _lease_token uuid, _percentage integer, _stage_label text, _estimated_remaining_secs integer) TO sandbox_exec;


--
-- Name: FUNCTION highest_role(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.highest_role(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.highest_role(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.highest_role(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.highest_role(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION ingest_pyq_session_mastery(_session_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.ingest_pyq_session_mastery(_session_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.ingest_pyq_session_mastery(_session_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.ingest_pyq_session_mastery(_session_id uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.ingest_pyq_session_mastery(_session_id uuid) TO authenticated;


--
-- Name: FUNCTION is_admin_or_higher(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.is_admin_or_higher(_user_id uuid) TO anon;
GRANT ALL ON FUNCTION public.is_admin_or_higher(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.is_admin_or_higher(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.is_admin_or_higher(_user_id uuid) TO sandbox_exec;


--
-- Name: TABLE agent_jobs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.agent_jobs TO anon;
GRANT ALL ON TABLE public.agent_jobs TO authenticated;
GRANT ALL ON TABLE public.agent_jobs TO service_role;
GRANT SELECT,INSERT ON TABLE public.agent_jobs TO sandbox_exec;


--
-- Name: FUNCTION lease_agent_jobs(_owner text, _limit integer, _lease_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.lease_agent_jobs(_owner text, _limit integer, _lease_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.lease_agent_jobs(_owner text, _limit integer, _lease_seconds integer) TO service_role;
GRANT ALL ON FUNCTION public.lease_agent_jobs(_owner text, _limit integer, _lease_seconds integer) TO sandbox_exec;


--
-- Name: TABLE content_ingestion_jobs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_ingestion_jobs TO anon;
GRANT ALL ON TABLE public.content_ingestion_jobs TO authenticated;
GRANT ALL ON TABLE public.content_ingestion_jobs TO service_role;
GRANT SELECT,INSERT ON TABLE public.content_ingestion_jobs TO sandbox_exec;


--
-- Name: FUNCTION lease_ingestion_jobs(_limit integer, _lease_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.lease_ingestion_jobs(_limit integer, _lease_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.lease_ingestion_jobs(_limit integer, _lease_seconds integer) TO service_role;
GRANT ALL ON FUNCTION public.lease_ingestion_jobs(_limit integer, _lease_seconds integer) TO sandbox_exec;


--
-- Name: FUNCTION level_for_xp(_xp integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.level_for_xp(_xp integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.level_for_xp(_xp integer) TO service_role;
GRANT ALL ON FUNCTION public.level_for_xp(_xp integer) TO sandbox_exec;
GRANT ALL ON FUNCTION public.level_for_xp(_xp integer) TO authenticated;


--
-- Name: FUNCTION match_content_items(query_embedding public.vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.match_content_items(query_embedding public.vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]) FROM PUBLIC;
GRANT ALL ON FUNCTION public.match_content_items(query_embedding public.vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]) TO service_role;
GRANT ALL ON FUNCTION public.match_content_items(query_embedding public.vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]) TO sandbox_exec;
GRANT ALL ON FUNCTION public.match_content_items(query_embedding public.vector, match_count integer, filter_exam text, filter_subject text, filter_kinds text[]) TO authenticated;


--
-- Name: FUNCTION match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer) TO service_role;
GRANT ALL ON FUNCTION public.match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer) TO sandbox_exec;
GRANT ALL ON FUNCTION public.match_pdf_chunks(_query_embedding public.vector, _document_id uuid, _user_id uuid, _match_count integer, _kinds text[], _min_page integer, _max_page integer) TO authenticated;


--
-- Name: FUNCTION on_learning_event(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.on_learning_event() FROM PUBLIC;
GRANT ALL ON FUNCTION public.on_learning_event() TO service_role;
GRANT ALL ON FUNCTION public.on_learning_event() TO sandbox_exec;


--
-- Name: FUNCTION on_quiz_attempt_capture_mistakes(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.on_quiz_attempt_capture_mistakes() FROM PUBLIC;
GRANT ALL ON FUNCTION public.on_quiz_attempt_capture_mistakes() TO service_role;
GRANT ALL ON FUNCTION public.on_quiz_attempt_capture_mistakes() TO sandbox_exec;


--
-- Name: FUNCTION on_quiz_attempt_gamify(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.on_quiz_attempt_gamify() FROM PUBLIC;
GRANT ALL ON FUNCTION public.on_quiz_attempt_gamify() TO service_role;
GRANT ALL ON FUNCTION public.on_quiz_attempt_gamify() TO sandbox_exec;


--
-- Name: FUNCTION prevent_last_super_admin_removal(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.prevent_last_super_admin_removal() TO anon;
GRANT ALL ON FUNCTION public.prevent_last_super_admin_removal() TO authenticated;
GRANT ALL ON FUNCTION public.prevent_last_super_admin_removal() TO service_role;
GRANT ALL ON FUNCTION public.prevent_last_super_admin_removal() TO sandbox_exec;


--
-- Name: FUNCTION promote_exam_intelligence(_intelligence_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.promote_exam_intelligence(_intelligence_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.promote_exam_intelligence(_intelligence_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.promote_exam_intelligence(_intelligence_id uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.promote_exam_intelligence(_intelligence_id uuid) TO authenticated;


--
-- Name: FUNCTION promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid) TO service_role;
GRANT ALL ON FUNCTION public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.promote_extracted_pyq(_item_id uuid, _exam_id_override uuid, _paper_id_override uuid) TO authenticated;


--
-- Name: FUNCTION pyq_search_similar(_query_embedding public.vector, _exam_id uuid, _limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pyq_search_similar(_query_embedding public.vector, _exam_id uuid, _limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pyq_search_similar(_query_embedding public.vector, _exam_id uuid, _limit integer) TO service_role;
GRANT ALL ON FUNCTION public.pyq_search_similar(_query_embedding public.vector, _exam_id uuid, _limit integer) TO sandbox_exec;
GRANT ALL ON FUNCTION public.pyq_search_similar(_query_embedding public.vector, _exam_id uuid, _limit integer) TO authenticated;


--
-- Name: FUNCTION pyq_unembedded_batch(_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.pyq_unembedded_batch(_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.pyq_unembedded_batch(_limit integer) TO service_role;
GRANT ALL ON FUNCTION public.pyq_unembedded_batch(_limit integer) TO sandbox_exec;


--
-- Name: FUNCTION quest_touch_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.quest_touch_updated_at() TO anon;
GRANT ALL ON FUNCTION public.quest_touch_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.quest_touch_updated_at() TO service_role;
GRANT ALL ON FUNCTION public.quest_touch_updated_at() TO sandbox_exec;


--
-- Name: FUNCTION raman_touch_conversation(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.raman_touch_conversation() TO anon;
GRANT ALL ON FUNCTION public.raman_touch_conversation() TO authenticated;
GRANT ALL ON FUNCTION public.raman_touch_conversation() TO service_role;
GRANT ALL ON FUNCTION public.raman_touch_conversation() TO sandbox_exec;


--
-- Name: FUNCTION recompute_user_mastery(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.recompute_user_mastery(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.recompute_user_mastery(_user_id uuid) TO authenticated;
GRANT ALL ON FUNCTION public.recompute_user_mastery(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.recompute_user_mastery(_user_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION record_step_up(_method text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.record_step_up(_method text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.record_step_up(_method text) TO anon;
GRANT ALL ON FUNCTION public.record_step_up(_method text) TO authenticated;
GRANT ALL ON FUNCTION public.record_step_up(_method text) TO service_role;
GRANT ALL ON FUNCTION public.record_step_up(_method text) TO sandbox_exec;


--
-- Name: FUNCTION referrals_touch_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.referrals_touch_updated_at() TO anon;
GRANT ALL ON FUNCTION public.referrals_touch_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.referrals_touch_updated_at() TO service_role;
GRANT ALL ON FUNCTION public.referrals_touch_updated_at() TO sandbox_exec;


--
-- Name: FUNCTION refresh_pyq_concept_weights(_exam_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.refresh_pyq_concept_weights(_exam_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_pyq_concept_weights(_exam_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.refresh_pyq_concept_weights(_exam_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION refresh_pyq_yearly_stats(_exam_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.refresh_pyq_yearly_stats(_exam_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.refresh_pyq_yearly_stats(_exam_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.refresh_pyq_yearly_stats(_exam_id uuid) TO sandbox_exec;


--
-- Name: FUNCTION role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) TO anon;
GRANT ALL ON FUNCTION public.role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) TO authenticated;
GRANT ALL ON FUNCTION public.role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) TO service_role;
GRANT ALL ON FUNCTION public.role_audit_compute_hash(_prev text, _ts timestamp with time zone, _actor uuid, _target uuid, _action text, _role text, _prev_role text, _reason text) TO sandbox_exec;


--
-- Name: FUNCTION role_audit_log_readonly(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.role_audit_log_readonly() TO anon;
GRANT ALL ON FUNCTION public.role_audit_log_readonly() TO authenticated;
GRANT ALL ON FUNCTION public.role_audit_log_readonly() TO service_role;
GRANT ALL ON FUNCTION public.role_audit_log_readonly() TO sandbox_exec;


--
-- Name: FUNCTION role_audit_log_seal(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.role_audit_log_seal() TO anon;
GRANT ALL ON FUNCTION public.role_audit_log_seal() TO authenticated;
GRANT ALL ON FUNCTION public.role_audit_log_seal() TO service_role;
GRANT ALL ON FUNCTION public.role_audit_log_seal() TO sandbox_exec;


--
-- Name: FUNCTION role_audit_verify_chain(_limit integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.role_audit_verify_chain(_limit integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.role_audit_verify_chain(_limit integer) TO anon;
GRANT ALL ON FUNCTION public.role_audit_verify_chain(_limit integer) TO authenticated;
GRANT ALL ON FUNCTION public.role_audit_verify_chain(_limit integer) TO service_role;
GRANT ALL ON FUNCTION public.role_audit_verify_chain(_limit integer) TO sandbox_exec;


--
-- Name: FUNCTION role_rank(_role public.app_role); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.role_rank(_role public.app_role) FROM PUBLIC;
GRANT ALL ON FUNCTION public.role_rank(_role public.app_role) TO authenticated;
GRANT ALL ON FUNCTION public.role_rank(_role public.app_role) TO service_role;
GRANT ALL ON FUNCTION public.role_rank(_role public.app_role) TO sandbox_exec;


--
-- Name: FUNCTION rollback_exam_intelligence(_exam_id uuid, _target_version integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.rollback_exam_intelligence(_exam_id uuid, _target_version integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.rollback_exam_intelligence(_exam_id uuid, _target_version integer) TO service_role;
GRANT ALL ON FUNCTION public.rollback_exam_intelligence(_exam_id uuid, _target_version integer) TO sandbox_exec;
GRANT ALL ON FUNCTION public.rollback_exam_intelligence(_exam_id uuid, _target_version integer) TO authenticated;


--
-- Name: FUNCTION set_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.set_updated_at() TO anon;
GRANT ALL ON FUNCTION public.set_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.set_updated_at() TO service_role;
GRANT ALL ON FUNCTION public.set_updated_at() TO sandbox_exec;


--
-- Name: FUNCTION slugify(input text); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.slugify(input text) TO anon;
GRANT ALL ON FUNCTION public.slugify(input text) TO authenticated;
GRANT ALL ON FUNCTION public.slugify(input text) TO service_role;
GRANT ALL ON FUNCTION public.slugify(input text) TO sandbox_exec;


--
-- Name: FUNCTION snapshot_mock_blueprint_version(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.snapshot_mock_blueprint_version() TO anon;
GRANT ALL ON FUNCTION public.snapshot_mock_blueprint_version() TO authenticated;
GRANT ALL ON FUNCTION public.snapshot_mock_blueprint_version() TO service_role;
GRANT ALL ON FUNCTION public.snapshot_mock_blueprint_version() TO sandbox_exec;


--
-- Name: FUNCTION submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer) FROM PUBLIC;
GRANT ALL ON FUNCTION public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer) TO service_role;
GRANT ALL ON FUNCTION public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer) TO sandbox_exec;
GRANT ALL ON FUNCTION public.submit_quiz_attempt(_quiz_id uuid, _answers jsonb, _duration_seconds integer) TO authenticated;


--
-- Name: FUNCTION sync_profile_communities(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.sync_profile_communities() FROM PUBLIC;
GRANT ALL ON FUNCTION public.sync_profile_communities() TO service_role;
GRANT ALL ON FUNCTION public.sync_profile_communities() TO sandbox_exec;


--
-- Name: FUNCTION tg_ai_notes_touch(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.tg_ai_notes_touch() FROM PUBLIC;
GRANT ALL ON FUNCTION public.tg_ai_notes_touch() TO service_role;
GRANT ALL ON FUNCTION public.tg_ai_notes_touch() TO sandbox_exec;


--
-- Name: FUNCTION tg_extracted_pyq_default_status(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.tg_extracted_pyq_default_status() TO anon;
GRANT ALL ON FUNCTION public.tg_extracted_pyq_default_status() TO authenticated;
GRANT ALL ON FUNCTION public.tg_extracted_pyq_default_status() TO service_role;
GRANT ALL ON FUNCTION public.tg_extracted_pyq_default_status() TO sandbox_exec;


--
-- Name: FUNCTION tg_learning_assets_touch(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.tg_learning_assets_touch() TO anon;
GRANT ALL ON FUNCTION public.tg_learning_assets_touch() TO authenticated;
GRANT ALL ON FUNCTION public.tg_learning_assets_touch() TO service_role;
GRANT ALL ON FUNCTION public.tg_learning_assets_touch() TO sandbox_exec;


--
-- Name: FUNCTION tg_pyq_session_intelligence(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.tg_pyq_session_intelligence() FROM PUBLIC;
GRANT ALL ON FUNCTION public.tg_pyq_session_intelligence() TO service_role;
GRANT ALL ON FUNCTION public.tg_pyq_session_intelligence() TO sandbox_exec;


--
-- Name: FUNCTION touch_updated_at(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.touch_updated_at() TO anon;
GRANT ALL ON FUNCTION public.touch_updated_at() TO authenticated;
GRANT ALL ON FUNCTION public.touch_updated_at() TO service_role;
GRANT ALL ON FUNCTION public.touch_updated_at() TO sandbox_exec;


--
-- Name: FUNCTION update_streak(_user_id uuid); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.update_streak(_user_id uuid) FROM PUBLIC;
GRANT ALL ON FUNCTION public.update_streak(_user_id uuid) TO service_role;
GRANT ALL ON FUNCTION public.update_streak(_user_id uuid) TO sandbox_exec;
GRANT ALL ON FUNCTION public.update_streak(_user_id uuid) TO authenticated;


--
-- Name: FUNCTION update_updated_at_column(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.update_updated_at_column() TO anon;
GRANT ALL ON FUNCTION public.update_updated_at_column() TO authenticated;
GRANT ALL ON FUNCTION public.update_updated_at_column() TO service_role;
GRANT ALL ON FUNCTION public.update_updated_at_column() TO sandbox_exec;


--
-- Name: FUNCTION upsert_community(_kind text, _name text, _country text); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.upsert_community(_kind text, _name text, _country text) FROM PUBLIC;
GRANT ALL ON FUNCTION public.upsert_community(_kind text, _name text, _country text) TO service_role;
GRANT ALL ON FUNCTION public.upsert_community(_kind text, _name text, _country text) TO sandbox_exec;
GRANT ALL ON FUNCTION public.upsert_community(_kind text, _name text, _country text) TO authenticated;


--
-- Name: FUNCTION user_kv_store_touch(); Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON FUNCTION public.user_kv_store_touch() TO anon;
GRANT ALL ON FUNCTION public.user_kv_store_touch() TO authenticated;
GRANT ALL ON FUNCTION public.user_kv_store_touch() TO service_role;
GRANT ALL ON FUNCTION public.user_kv_store_touch() TO sandbox_exec;


--
-- Name: FUNCTION weekly_leaderboard(); Type: ACL; Schema: public; Owner: -
--

REVOKE ALL ON FUNCTION public.weekly_leaderboard() FROM PUBLIC;
GRANT ALL ON FUNCTION public.weekly_leaderboard() TO service_role;
GRANT ALL ON FUNCTION public.weekly_leaderboard() TO sandbox_exec;


--
-- Name: TABLE achievements; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.achievements TO anon;
GRANT ALL ON TABLE public.achievements TO authenticated;
GRANT ALL ON TABLE public.achievements TO service_role;
GRANT SELECT,INSERT ON TABLE public.achievements TO sandbox_exec;


--
-- Name: TABLE admin_feature_flags; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_feature_flags TO anon;
GRANT ALL ON TABLE public.admin_feature_flags TO authenticated;
GRANT ALL ON TABLE public.admin_feature_flags TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_feature_flags TO sandbox_exec;


--
-- Name: TABLE admin_impersonation_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_impersonation_sessions TO anon;
GRANT ALL ON TABLE public.admin_impersonation_sessions TO authenticated;
GRANT ALL ON TABLE public.admin_impersonation_sessions TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_impersonation_sessions TO sandbox_exec;


--
-- Name: TABLE admin_invitations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_invitations TO anon;
GRANT ALL ON TABLE public.admin_invitations TO authenticated;
GRANT ALL ON TABLE public.admin_invitations TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_invitations TO sandbox_exec;


--
-- Name: TABLE admin_known_devices; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_known_devices TO anon;
GRANT ALL ON TABLE public.admin_known_devices TO authenticated;
GRANT ALL ON TABLE public.admin_known_devices TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_known_devices TO sandbox_exec;


--
-- Name: TABLE admin_mfa_status; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_mfa_status TO anon;
GRANT ALL ON TABLE public.admin_mfa_status TO authenticated;
GRANT ALL ON TABLE public.admin_mfa_status TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_mfa_status TO sandbox_exec;


--
-- Name: TABLE admin_notifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_notifications TO anon;
GRANT ALL ON TABLE public.admin_notifications TO authenticated;
GRANT ALL ON TABLE public.admin_notifications TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_notifications TO sandbox_exec;


--
-- Name: TABLE admin_security_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_security_events TO anon;
GRANT ALL ON TABLE public.admin_security_events TO authenticated;
GRANT ALL ON TABLE public.admin_security_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_security_events TO sandbox_exec;


--
-- Name: TABLE admin_session_revocations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_session_revocations TO anon;
GRANT ALL ON TABLE public.admin_session_revocations TO authenticated;
GRANT ALL ON TABLE public.admin_session_revocations TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_session_revocations TO sandbox_exec;


--
-- Name: TABLE admin_step_up_verifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.admin_step_up_verifications TO anon;
GRANT ALL ON TABLE public.admin_step_up_verifications TO authenticated;
GRANT ALL ON TABLE public.admin_step_up_verifications TO service_role;
GRANT SELECT,INSERT ON TABLE public.admin_step_up_verifications TO sandbox_exec;


--
-- Name: TABLE agent_job_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.agent_job_events TO anon;
GRANT ALL ON TABLE public.agent_job_events TO authenticated;
GRANT ALL ON TABLE public.agent_job_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.agent_job_events TO sandbox_exec;


--
-- Name: TABLE ai_flashcard_decks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_flashcard_decks TO anon;
GRANT ALL ON TABLE public.ai_flashcard_decks TO authenticated;
GRANT ALL ON TABLE public.ai_flashcard_decks TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_flashcard_decks TO sandbox_exec;


--
-- Name: TABLE ai_flashcard_folders; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_flashcard_folders TO anon;
GRANT ALL ON TABLE public.ai_flashcard_folders TO authenticated;
GRANT ALL ON TABLE public.ai_flashcard_folders TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_flashcard_folders TO sandbox_exec;


--
-- Name: TABLE ai_flashcard_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_flashcard_reviews TO anon;
GRANT ALL ON TABLE public.ai_flashcard_reviews TO authenticated;
GRANT ALL ON TABLE public.ai_flashcard_reviews TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_flashcard_reviews TO sandbox_exec;


--
-- Name: TABLE ai_flashcards; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_flashcards TO anon;
GRANT ALL ON TABLE public.ai_flashcards TO authenticated;
GRANT ALL ON TABLE public.ai_flashcards TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_flashcards TO sandbox_exec;


--
-- Name: TABLE ai_generated_quizzes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_generated_quizzes TO anon;
GRANT ALL ON TABLE public.ai_generated_quizzes TO authenticated;
GRANT ALL ON TABLE public.ai_generated_quizzes TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_generated_quizzes TO sandbox_exec;


--
-- Name: TABLE ai_note_folders; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_note_folders TO anon;
GRANT ALL ON TABLE public.ai_note_folders TO authenticated;
GRANT ALL ON TABLE public.ai_note_folders TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_note_folders TO sandbox_exec;


--
-- Name: TABLE ai_notes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_notes TO anon;
GRANT ALL ON TABLE public.ai_notes TO authenticated;
GRANT ALL ON TABLE public.ai_notes TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_notes TO sandbox_exec;


--
-- Name: TABLE ai_quiz_attempts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_quiz_attempts TO anon;
GRANT ALL ON TABLE public.ai_quiz_attempts TO authenticated;
GRANT ALL ON TABLE public.ai_quiz_attempts TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_quiz_attempts TO sandbox_exec;


--
-- Name: TABLE ai_quiz_folders; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_quiz_folders TO anon;
GRANT ALL ON TABLE public.ai_quiz_folders TO authenticated;
GRANT ALL ON TABLE public.ai_quiz_folders TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_quiz_folders TO sandbox_exec;


--
-- Name: TABLE ai_quiz_generations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_quiz_generations TO anon;
GRANT ALL ON TABLE public.ai_quiz_generations TO authenticated;
GRANT ALL ON TABLE public.ai_quiz_generations TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_quiz_generations TO sandbox_exec;


--
-- Name: TABLE ai_response_ratings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_response_ratings TO anon;
GRANT ALL ON TABLE public.ai_response_ratings TO authenticated;
GRANT ALL ON TABLE public.ai_response_ratings TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_response_ratings TO sandbox_exec;


--
-- Name: TABLE ai_tutor_messages; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_tutor_messages TO anon;
GRANT ALL ON TABLE public.ai_tutor_messages TO authenticated;
GRANT ALL ON TABLE public.ai_tutor_messages TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_tutor_messages TO sandbox_exec;


--
-- Name: TABLE ai_tutor_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.ai_tutor_sessions TO anon;
GRANT ALL ON TABLE public.ai_tutor_sessions TO authenticated;
GRANT ALL ON TABLE public.ai_tutor_sessions TO service_role;
GRANT SELECT,INSERT ON TABLE public.ai_tutor_sessions TO sandbox_exec;


--
-- Name: TABLE answer_confidence; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.answer_confidence TO anon;
GRANT ALL ON TABLE public.answer_confidence TO authenticated;
GRANT ALL ON TABLE public.answer_confidence TO service_role;
GRANT SELECT,INSERT ON TABLE public.answer_confidence TO sandbox_exec;


--
-- Name: TABLE badges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.badges TO anon;
GRANT ALL ON TABLE public.badges TO authenticated;
GRANT ALL ON TABLE public.badges TO service_role;
GRANT SELECT,INSERT ON TABLE public.badges TO sandbox_exec;


--
-- Name: TABLE beta_experiment_assignments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_experiment_assignments TO anon;
GRANT ALL ON TABLE public.beta_experiment_assignments TO authenticated;
GRANT ALL ON TABLE public.beta_experiment_assignments TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_experiment_assignments TO sandbox_exec;


--
-- Name: TABLE beta_experiments; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_experiments TO anon;
GRANT ALL ON TABLE public.beta_experiments TO authenticated;
GRANT ALL ON TABLE public.beta_experiments TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_experiments TO sandbox_exec;


--
-- Name: TABLE beta_feedback; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_feedback TO anon;
GRANT ALL ON TABLE public.beta_feedback TO authenticated;
GRANT ALL ON TABLE public.beta_feedback TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_feedback TO sandbox_exec;


--
-- Name: TABLE beta_invite_redemptions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_invite_redemptions TO anon;
GRANT ALL ON TABLE public.beta_invite_redemptions TO authenticated;
GRANT ALL ON TABLE public.beta_invite_redemptions TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_invite_redemptions TO sandbox_exec;


--
-- Name: TABLE beta_invites; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_invites TO anon;
GRANT ALL ON TABLE public.beta_invites TO authenticated;
GRANT ALL ON TABLE public.beta_invites TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_invites TO sandbox_exec;


--
-- Name: TABLE beta_referrals; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_referrals TO anon;
GRANT ALL ON TABLE public.beta_referrals TO authenticated;
GRANT ALL ON TABLE public.beta_referrals TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_referrals TO sandbox_exec;


--
-- Name: TABLE beta_releases; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_releases TO anon;
GRANT ALL ON TABLE public.beta_releases TO authenticated;
GRANT ALL ON TABLE public.beta_releases TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_releases TO sandbox_exec;


--
-- Name: TABLE beta_remote_config; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_remote_config TO anon;
GRANT ALL ON TABLE public.beta_remote_config TO authenticated;
GRANT ALL ON TABLE public.beta_remote_config TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_remote_config TO sandbox_exec;


--
-- Name: TABLE beta_waitlist; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.beta_waitlist TO anon;
GRANT ALL ON TABLE public.beta_waitlist TO authenticated;
GRANT ALL ON TABLE public.beta_waitlist TO service_role;
GRANT SELECT,INSERT ON TABLE public.beta_waitlist TO sandbox_exec;


--
-- Name: TABLE bookmarks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.bookmarks TO anon;
GRANT ALL ON TABLE public.bookmarks TO authenticated;
GRANT ALL ON TABLE public.bookmarks TO service_role;
GRANT SELECT,INSERT ON TABLE public.bookmarks TO sandbox_exec;


--
-- Name: TABLE categories; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.categories TO anon;
GRANT ALL ON TABLE public.categories TO authenticated;
GRANT ALL ON TABLE public.categories TO service_role;
GRANT SELECT,INSERT ON TABLE public.categories TO sandbox_exec;


--
-- Name: TABLE celebration_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.celebration_events TO anon;
GRANT ALL ON TABLE public.celebration_events TO authenticated;
GRANT ALL ON TABLE public.celebration_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.celebration_events TO sandbox_exec;


--
-- Name: TABLE certificates; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.certificates TO anon;
GRANT ALL ON TABLE public.certificates TO authenticated;
GRANT ALL ON TABLE public.certificates TO service_role;
GRANT SELECT,INSERT ON TABLE public.certificates TO sandbox_exec;


--
-- Name: TABLE chapters; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.chapters TO anon;
GRANT ALL ON TABLE public.chapters TO authenticated;
GRANT ALL ON TABLE public.chapters TO service_role;
GRANT SELECT,INSERT ON TABLE public.chapters TO sandbox_exec;


--
-- Name: TABLE communities; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.communities TO anon;
GRANT ALL ON TABLE public.communities TO authenticated;
GRANT ALL ON TABLE public.communities TO service_role;
GRANT SELECT,INSERT ON TABLE public.communities TO sandbox_exec;


--
-- Name: TABLE community_memberships; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.community_memberships TO anon;
GRANT ALL ON TABLE public.community_memberships TO authenticated;
GRANT ALL ON TABLE public.community_memberships TO service_role;
GRANT SELECT,INSERT ON TABLE public.community_memberships TO sandbox_exec;


--
-- Name: TABLE concept_edges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.concept_edges TO anon;
GRANT ALL ON TABLE public.concept_edges TO authenticated;
GRANT ALL ON TABLE public.concept_edges TO service_role;
GRANT SELECT,INSERT ON TABLE public.concept_edges TO sandbox_exec;


--
-- Name: TABLE concept_exam_weights; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.concept_exam_weights TO anon;
GRANT ALL ON TABLE public.concept_exam_weights TO authenticated;
GRANT ALL ON TABLE public.concept_exam_weights TO service_role;
GRANT SELECT,INSERT ON TABLE public.concept_exam_weights TO sandbox_exec;


--
-- Name: TABLE concept_memory; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.concept_memory TO anon;
GRANT ALL ON TABLE public.concept_memory TO authenticated;
GRANT ALL ON TABLE public.concept_memory TO service_role;
GRANT SELECT,INSERT ON TABLE public.concept_memory TO sandbox_exec;


--
-- Name: TABLE concepts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.concepts TO anon;
GRANT ALL ON TABLE public.concepts TO authenticated;
GRANT ALL ON TABLE public.concepts TO service_role;
GRANT SELECT,INSERT ON TABLE public.concepts TO sandbox_exec;


--
-- Name: TABLE content_documents; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_documents TO anon;
GRANT ALL ON TABLE public.content_documents TO authenticated;
GRANT ALL ON TABLE public.content_documents TO service_role;
GRANT SELECT,INSERT ON TABLE public.content_documents TO sandbox_exec;


--
-- Name: TABLE content_extracted_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_extracted_items TO anon;
GRANT ALL ON TABLE public.content_extracted_items TO authenticated;
GRANT ALL ON TABLE public.content_extracted_items TO service_role;
GRANT SELECT,INSERT ON TABLE public.content_extracted_items TO sandbox_exec;


--
-- Name: TABLE content_review_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_review_events TO anon;
GRANT ALL ON TABLE public.content_review_events TO authenticated;
GRANT ALL ON TABLE public.content_review_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.content_review_events TO sandbox_exec;


--
-- Name: TABLE content_sources; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.content_sources TO anon;
GRANT ALL ON TABLE public.content_sources TO authenticated;
GRANT ALL ON TABLE public.content_sources TO service_role;
GRANT SELECT,INSERT ON TABLE public.content_sources TO sandbox_exec;


--
-- Name: TABLE daily_challenges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.daily_challenges TO anon;
GRANT ALL ON TABLE public.daily_challenges TO authenticated;
GRANT ALL ON TABLE public.daily_challenges TO service_role;
GRANT SELECT,INSERT ON TABLE public.daily_challenges TO sandbox_exec;


--
-- Name: TABLE daily_missions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.daily_missions TO anon;
GRANT ALL ON TABLE public.daily_missions TO authenticated;
GRANT ALL ON TABLE public.daily_missions TO service_role;
GRANT SELECT,INSERT ON TABLE public.daily_missions TO sandbox_exec;


--
-- Name: TABLE document_concepts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.document_concepts TO anon;
GRANT ALL ON TABLE public.document_concepts TO authenticated;
GRANT ALL ON TABLE public.document_concepts TO service_role;
GRANT SELECT,INSERT ON TABLE public.document_concepts TO sandbox_exec;


--
-- Name: TABLE document_knowledge; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.document_knowledge TO anon;
GRANT ALL ON TABLE public.document_knowledge TO authenticated;
GRANT ALL ON TABLE public.document_knowledge TO service_role;
GRANT SELECT,INSERT ON TABLE public.document_knowledge TO sandbox_exec;


--
-- Name: TABLE document_questions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.document_questions TO anon;
GRANT ALL ON TABLE public.document_questions TO authenticated;
GRANT ALL ON TABLE public.document_questions TO service_role;
GRANT SELECT,INSERT ON TABLE public.document_questions TO sandbox_exec;


--
-- Name: TABLE exam_architect_runs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_architect_runs TO anon;
GRANT ALL ON TABLE public.exam_architect_runs TO authenticated;
GRANT ALL ON TABLE public.exam_architect_runs TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_architect_runs TO sandbox_exec;


--
-- Name: TABLE exam_bookmarks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_bookmarks TO anon;
GRANT ALL ON TABLE public.exam_bookmarks TO authenticated;
GRANT ALL ON TABLE public.exam_bookmarks TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_bookmarks TO sandbox_exec;


--
-- Name: TABLE exam_categories; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_categories TO anon;
GRANT ALL ON TABLE public.exam_categories TO authenticated;
GRANT ALL ON TABLE public.exam_categories TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_categories TO sandbox_exec;


--
-- Name: TABLE exam_chapters; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_chapters TO anon;
GRANT ALL ON TABLE public.exam_chapters TO authenticated;
GRANT ALL ON TABLE public.exam_chapters TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_chapters TO sandbox_exec;


--
-- Name: TABLE exam_cutoffs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_cutoffs TO anon;
GRANT ALL ON TABLE public.exam_cutoffs TO authenticated;
GRANT ALL ON TABLE public.exam_cutoffs TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_cutoffs TO sandbox_exec;


--
-- Name: TABLE exam_eligibility_rules; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_eligibility_rules TO anon;
GRANT ALL ON TABLE public.exam_eligibility_rules TO authenticated;
GRANT ALL ON TABLE public.exam_eligibility_rules TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_eligibility_rules TO sandbox_exec;


--
-- Name: TABLE exam_embeddings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_embeddings TO anon;
GRANT ALL ON TABLE public.exam_embeddings TO authenticated;
GRANT ALL ON TABLE public.exam_embeddings TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_embeddings TO sandbox_exec;


--
-- Name: TABLE exam_intelligence; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_intelligence TO anon;
GRANT ALL ON TABLE public.exam_intelligence TO authenticated;
GRANT ALL ON TABLE public.exam_intelligence TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_intelligence TO sandbox_exec;


--
-- Name: TABLE exam_knowledge_graph; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_knowledge_graph TO anon;
GRANT ALL ON TABLE public.exam_knowledge_graph TO authenticated;
GRANT ALL ON TABLE public.exam_knowledge_graph TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_knowledge_graph TO sandbox_exec;


--
-- Name: TABLE exam_notifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_notifications TO anon;
GRANT ALL ON TABLE public.exam_notifications TO authenticated;
GRANT ALL ON TABLE public.exam_notifications TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_notifications TO sandbox_exec;


--
-- Name: TABLE exam_roadmap_milestones; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_roadmap_milestones TO anon;
GRANT ALL ON TABLE public.exam_roadmap_milestones TO authenticated;
GRANT ALL ON TABLE public.exam_roadmap_milestones TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_roadmap_milestones TO sandbox_exec;


--
-- Name: TABLE exam_subjects; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_subjects TO anon;
GRANT ALL ON TABLE public.exam_subjects TO authenticated;
GRANT ALL ON TABLE public.exam_subjects TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_subjects TO sandbox_exec;


--
-- Name: TABLE exam_topics; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_topics TO anon;
GRANT ALL ON TABLE public.exam_topics TO authenticated;
GRANT ALL ON TABLE public.exam_topics TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_topics TO sandbox_exec;


--
-- Name: TABLE exam_vacancies; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exam_vacancies TO anon;
GRANT ALL ON TABLE public.exam_vacancies TO authenticated;
GRANT ALL ON TABLE public.exam_vacancies TO service_role;
GRANT SELECT,INSERT ON TABLE public.exam_vacancies TO sandbox_exec;


--
-- Name: TABLE exams; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.exams TO anon;
GRANT ALL ON TABLE public.exams TO authenticated;
GRANT ALL ON TABLE public.exams TO service_role;
GRANT SELECT,INSERT ON TABLE public.exams TO sandbox_exec;


--
-- Name: TABLE flashcards; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.flashcards TO anon;
GRANT ALL ON TABLE public.flashcards TO authenticated;
GRANT ALL ON TABLE public.flashcards TO service_role;
GRANT SELECT,INSERT ON TABLE public.flashcards TO sandbox_exec;


--
-- Name: TABLE leaderboard_snapshots; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.leaderboard_snapshots TO anon;
GRANT ALL ON TABLE public.leaderboard_snapshots TO authenticated;
GRANT ALL ON TABLE public.leaderboard_snapshots TO service_role;
GRANT SELECT,INSERT ON TABLE public.leaderboard_snapshots TO sandbox_exec;


--
-- Name: TABLE learner_stats; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learner_stats TO anon;
GRANT ALL ON TABLE public.learner_stats TO authenticated;
GRANT ALL ON TABLE public.learner_stats TO service_role;
GRANT SELECT,INSERT ON TABLE public.learner_stats TO sandbox_exec;


--
-- Name: TABLE learning_assets; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_assets TO anon;
GRANT ALL ON TABLE public.learning_assets TO authenticated;
GRANT ALL ON TABLE public.learning_assets TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_assets TO sandbox_exec;


--
-- Name: TABLE learning_assets_unified; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_assets_unified TO anon;
GRANT ALL ON TABLE public.learning_assets_unified TO authenticated;
GRANT ALL ON TABLE public.learning_assets_unified TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_assets_unified TO sandbox_exec;


--
-- Name: TABLE learning_classification_queue; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_classification_queue TO anon;
GRANT ALL ON TABLE public.learning_classification_queue TO authenticated;
GRANT ALL ON TABLE public.learning_classification_queue TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_classification_queue TO sandbox_exec;


--
-- Name: TABLE learning_classifications; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_classifications TO anon;
GRANT ALL ON TABLE public.learning_classifications TO authenticated;
GRANT ALL ON TABLE public.learning_classifications TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_classifications TO sandbox_exec;


--
-- Name: TABLE learning_edges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_edges TO anon;
GRANT ALL ON TABLE public.learning_edges TO authenticated;
GRANT ALL ON TABLE public.learning_edges TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_edges TO sandbox_exec;


--
-- Name: TABLE learning_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_events TO anon;
GRANT ALL ON TABLE public.learning_events TO authenticated;
GRANT ALL ON TABLE public.learning_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_events TO sandbox_exec;


--
-- Name: TABLE learning_insights; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_insights TO anon;
GRANT ALL ON TABLE public.learning_insights TO authenticated;
GRANT ALL ON TABLE public.learning_insights TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_insights TO sandbox_exec;


--
-- Name: TABLE learning_objects; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_objects TO anon;
GRANT ALL ON TABLE public.learning_objects TO authenticated;
GRANT ALL ON TABLE public.learning_objects TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_objects TO sandbox_exec;


--
-- Name: TABLE learning_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.learning_sessions TO anon;
GRANT ALL ON TABLE public.learning_sessions TO authenticated;
GRANT ALL ON TABLE public.learning_sessions TO service_role;
GRANT SELECT,INSERT ON TABLE public.learning_sessions TO sandbox_exec;


--
-- Name: TABLE mistakes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.mistakes TO anon;
GRANT ALL ON TABLE public.mistakes TO authenticated;
GRANT ALL ON TABLE public.mistakes TO service_role;
GRANT SELECT,INSERT ON TABLE public.mistakes TO sandbox_exec;


--
-- Name: TABLE mock_blueprint_versions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.mock_blueprint_versions TO anon;
GRANT ALL ON TABLE public.mock_blueprint_versions TO authenticated;
GRANT ALL ON TABLE public.mock_blueprint_versions TO service_role;
GRANT SELECT,INSERT ON TABLE public.mock_blueprint_versions TO sandbox_exec;


--
-- Name: TABLE mock_blueprints; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.mock_blueprints TO anon;
GRANT ALL ON TABLE public.mock_blueprints TO authenticated;
GRANT ALL ON TABLE public.mock_blueprints TO service_role;
GRANT SELECT,INSERT ON TABLE public.mock_blueprints TO sandbox_exec;


--
-- Name: TABLE notification_ingestion_runs; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.notification_ingestion_runs TO anon;
GRANT ALL ON TABLE public.notification_ingestion_runs TO authenticated;
GRANT ALL ON TABLE public.notification_ingestion_runs TO service_role;
GRANT SELECT,INSERT ON TABLE public.notification_ingestion_runs TO sandbox_exec;


--
-- Name: TABLE notification_ingestion_sources; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.notification_ingestion_sources TO anon;
GRANT ALL ON TABLE public.notification_ingestion_sources TO authenticated;
GRANT ALL ON TABLE public.notification_ingestion_sources TO service_role;
GRANT SELECT,INSERT ON TABLE public.notification_ingestion_sources TO sandbox_exec;


--
-- Name: TABLE notification_preferences; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.notification_preferences TO anon;
GRANT ALL ON TABLE public.notification_preferences TO authenticated;
GRANT ALL ON TABLE public.notification_preferences TO service_role;
GRANT SELECT,INSERT ON TABLE public.notification_preferences TO sandbox_exec;


--
-- Name: TABLE nova_goals; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.nova_goals TO anon;
GRANT ALL ON TABLE public.nova_goals TO authenticated;
GRANT ALL ON TABLE public.nova_goals TO service_role;
GRANT SELECT,INSERT ON TABLE public.nova_goals TO sandbox_exec;


--
-- Name: TABLE nova_messages; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.nova_messages TO anon;
GRANT ALL ON TABLE public.nova_messages TO authenticated;
GRANT ALL ON TABLE public.nova_messages TO service_role;
GRANT SELECT,INSERT ON TABLE public.nova_messages TO sandbox_exec;


--
-- Name: TABLE nova_recommendations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.nova_recommendations TO anon;
GRANT ALL ON TABLE public.nova_recommendations TO authenticated;
GRANT ALL ON TABLE public.nova_recommendations TO service_role;
GRANT SELECT,INSERT ON TABLE public.nova_recommendations TO sandbox_exec;


--
-- Name: TABLE nova_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.nova_sessions TO anon;
GRANT ALL ON TABLE public.nova_sessions TO authenticated;
GRANT ALL ON TABLE public.nova_sessions TO service_role;
GRANT SELECT,INSERT ON TABLE public.nova_sessions TO sandbox_exec;


--
-- Name: TABLE pdf_chunks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_chunks TO anon;
GRANT ALL ON TABLE public.pdf_chunks TO authenticated;
GRANT ALL ON TABLE public.pdf_chunks TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_chunks TO sandbox_exec;


--
-- Name: TABLE pdf_documents; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_documents TO anon;
GRANT ALL ON TABLE public.pdf_documents TO authenticated;
GRANT ALL ON TABLE public.pdf_documents TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_documents TO sandbox_exec;


--
-- Name: TABLE pdf_reading_progress; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_reading_progress TO anon;
GRANT ALL ON TABLE public.pdf_reading_progress TO authenticated;
GRANT ALL ON TABLE public.pdf_reading_progress TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_reading_progress TO sandbox_exec;


--
-- Name: TABLE pdf_search_history; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_search_history TO anon;
GRANT ALL ON TABLE public.pdf_search_history TO authenticated;
GRANT ALL ON TABLE public.pdf_search_history TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_search_history TO sandbox_exec;


--
-- Name: TABLE pdf_sections; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_sections TO anon;
GRANT ALL ON TABLE public.pdf_sections TO authenticated;
GRANT ALL ON TABLE public.pdf_sections TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_sections TO sandbox_exec;


--
-- Name: TABLE pdf_selection_marks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pdf_selection_marks TO anon;
GRANT ALL ON TABLE public.pdf_selection_marks TO authenticated;
GRANT ALL ON TABLE public.pdf_selection_marks TO service_role;
GRANT SELECT,INSERT ON TABLE public.pdf_selection_marks TO sandbox_exec;


--
-- Name: TABLE profiles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.profiles TO anon;
GRANT ALL ON TABLE public.profiles TO authenticated;
GRANT ALL ON TABLE public.profiles TO service_role;
GRANT SELECT,INSERT ON TABLE public.profiles TO sandbox_exec;


--
-- Name: TABLE pyq_bookmarks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_bookmarks TO anon;
GRANT ALL ON TABLE public.pyq_bookmarks TO authenticated;
GRANT ALL ON TABLE public.pyq_bookmarks TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_bookmarks TO sandbox_exec;


--
-- Name: TABLE pyq_clusters; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_clusters TO anon;
GRANT ALL ON TABLE public.pyq_clusters TO authenticated;
GRANT ALL ON TABLE public.pyq_clusters TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_clusters TO sandbox_exec;


--
-- Name: TABLE pyq_concept_weights; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_concept_weights TO anon;
GRANT ALL ON TABLE public.pyq_concept_weights TO authenticated;
GRANT ALL ON TABLE public.pyq_concept_weights TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_concept_weights TO sandbox_exec;


--
-- Name: TABLE pyq_embeddings; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_embeddings TO anon;
GRANT ALL ON TABLE public.pyq_embeddings TO authenticated;
GRANT ALL ON TABLE public.pyq_embeddings TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_embeddings TO sandbox_exec;


--
-- Name: TABLE pyq_flags; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_flags TO anon;
GRANT ALL ON TABLE public.pyq_flags TO authenticated;
GRANT ALL ON TABLE public.pyq_flags TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_flags TO sandbox_exec;


--
-- Name: TABLE pyq_papers; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_papers TO anon;
GRANT ALL ON TABLE public.pyq_papers TO authenticated;
GRANT ALL ON TABLE public.pyq_papers TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_papers TO sandbox_exec;


--
-- Name: TABLE pyq_practice_sessions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_practice_sessions TO anon;
GRANT ALL ON TABLE public.pyq_practice_sessions TO authenticated;
GRANT ALL ON TABLE public.pyq_practice_sessions TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_practice_sessions TO sandbox_exec;


--
-- Name: TABLE pyq_question_clusters; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_question_clusters TO anon;
GRANT ALL ON TABLE public.pyq_question_clusters TO authenticated;
GRANT ALL ON TABLE public.pyq_question_clusters TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_question_clusters TO sandbox_exec;


--
-- Name: TABLE pyq_questions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_questions TO anon;
GRANT ALL ON TABLE public.pyq_questions TO authenticated;
GRANT ALL ON TABLE public.pyq_questions TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_questions TO sandbox_exec;


--
-- Name: TABLE pyq_session_attempts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_session_attempts TO anon;
GRANT ALL ON TABLE public.pyq_session_attempts TO authenticated;
GRANT ALL ON TABLE public.pyq_session_attempts TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_session_attempts TO sandbox_exec;


--
-- Name: TABLE pyq_yearly_stats; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.pyq_yearly_stats TO anon;
GRANT ALL ON TABLE public.pyq_yearly_stats TO authenticated;
GRANT ALL ON TABLE public.pyq_yearly_stats TO service_role;
GRANT SELECT,INSERT ON TABLE public.pyq_yearly_stats TO sandbox_exec;


--
-- Name: TABLE quest_attempts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quest_attempts TO anon;
GRANT ALL ON TABLE public.quest_attempts TO authenticated;
GRANT ALL ON TABLE public.quest_attempts TO service_role;
GRANT SELECT,INSERT ON TABLE public.quest_attempts TO sandbox_exec;


--
-- Name: TABLE quest_definitions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quest_definitions TO anon;
GRANT ALL ON TABLE public.quest_definitions TO authenticated;
GRANT ALL ON TABLE public.quest_definitions TO service_role;
GRANT SELECT,INSERT ON TABLE public.quest_definitions TO sandbox_exec;


--
-- Name: TABLE quest_room_results; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quest_room_results TO anon;
GRANT ALL ON TABLE public.quest_room_results TO authenticated;
GRANT ALL ON TABLE public.quest_room_results TO service_role;
GRANT SELECT,INSERT ON TABLE public.quest_room_results TO sandbox_exec;


--
-- Name: TABLE questions; Type: ACL; Schema: public; Owner: -
--

GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.questions TO anon;
GRANT INSERT,REFERENCES,DELETE,TRIGGER,TRUNCATE,MAINTAIN,UPDATE ON TABLE public.questions TO authenticated;
GRANT ALL ON TABLE public.questions TO service_role;
GRANT SELECT,INSERT ON TABLE public.questions TO sandbox_exec;


--
-- Name: TABLE quiz_attempts; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.quiz_attempts TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.quiz_attempts TO authenticated;
GRANT ALL ON TABLE public.quiz_attempts TO service_role;
GRANT SELECT,INSERT ON TABLE public.quiz_attempts TO sandbox_exec;


--
-- Name: TABLE quizzes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.quizzes TO anon;
GRANT ALL ON TABLE public.quizzes TO authenticated;
GRANT ALL ON TABLE public.quizzes TO service_role;
GRANT SELECT,INSERT ON TABLE public.quizzes TO sandbox_exec;


--
-- Name: TABLE raman_analytics_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_analytics_events TO anon;
GRANT ALL ON TABLE public.raman_analytics_events TO authenticated;
GRANT ALL ON TABLE public.raman_analytics_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_analytics_events TO sandbox_exec;


--
-- Name: TABLE raman_artifacts; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_artifacts TO anon;
GRANT ALL ON TABLE public.raman_artifacts TO authenticated;
GRANT ALL ON TABLE public.raman_artifacts TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_artifacts TO sandbox_exec;


--
-- Name: TABLE raman_conversations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_conversations TO anon;
GRANT ALL ON TABLE public.raman_conversations TO authenticated;
GRANT ALL ON TABLE public.raman_conversations TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_conversations TO sandbox_exec;


--
-- Name: TABLE raman_messages; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_messages TO anon;
GRANT ALL ON TABLE public.raman_messages TO authenticated;
GRANT ALL ON TABLE public.raman_messages TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_messages TO sandbox_exec;


--
-- Name: TABLE raman_priority_scores; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_priority_scores TO anon;
GRANT ALL ON TABLE public.raman_priority_scores TO authenticated;
GRANT ALL ON TABLE public.raman_priority_scores TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_priority_scores TO sandbox_exec;


--
-- Name: TABLE raman_rate_buckets; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_rate_buckets TO anon;
GRANT ALL ON TABLE public.raman_rate_buckets TO authenticated;
GRANT ALL ON TABLE public.raman_rate_buckets TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_rate_buckets TO sandbox_exec;


--
-- Name: TABLE raman_user_memory; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.raman_user_memory TO anon;
GRANT ALL ON TABLE public.raman_user_memory TO authenticated;
GRANT ALL ON TABLE public.raman_user_memory TO service_role;
GRANT SELECT,INSERT ON TABLE public.raman_user_memory TO sandbox_exec;


--
-- Name: TABLE reader_annotations; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reader_annotations TO anon;
GRANT ALL ON TABLE public.reader_annotations TO authenticated;
GRANT ALL ON TABLE public.reader_annotations TO service_role;
GRANT SELECT,INSERT ON TABLE public.reader_annotations TO sandbox_exec;


--
-- Name: TABLE reader_bookmarks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reader_bookmarks TO anon;
GRANT ALL ON TABLE public.reader_bookmarks TO authenticated;
GRANT ALL ON TABLE public.reader_bookmarks TO service_role;
GRANT SELECT,INSERT ON TABLE public.reader_bookmarks TO sandbox_exec;


--
-- Name: TABLE reader_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reader_events TO anon;
GRANT ALL ON TABLE public.reader_events TO authenticated;
GRANT ALL ON TABLE public.reader_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.reader_events TO sandbox_exec;


--
-- Name: TABLE reader_highlights; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reader_highlights TO anon;
GRANT ALL ON TABLE public.reader_highlights TO authenticated;
GRANT ALL ON TABLE public.reader_highlights TO service_role;
GRANT SELECT,INSERT ON TABLE public.reader_highlights TO sandbox_exec;


--
-- Name: TABLE recovery_tasks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.recovery_tasks TO anon;
GRANT ALL ON TABLE public.recovery_tasks TO authenticated;
GRANT ALL ON TABLE public.recovery_tasks TO service_role;
GRANT SELECT,INSERT ON TABLE public.recovery_tasks TO sandbox_exec;


--
-- Name: TABLE referral_attributions; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_attributions TO anon;
GRANT ALL ON TABLE public.referral_attributions TO authenticated;
GRANT ALL ON TABLE public.referral_attributions TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_attributions TO sandbox_exec;


--
-- Name: TABLE referral_campaigns; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_campaigns TO anon;
GRANT ALL ON TABLE public.referral_campaigns TO authenticated;
GRANT ALL ON TABLE public.referral_campaigns TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_campaigns TO sandbox_exec;


--
-- Name: TABLE referral_codes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_codes TO anon;
GRANT ALL ON TABLE public.referral_codes TO authenticated;
GRANT ALL ON TABLE public.referral_codes TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_codes TO sandbox_exec;


--
-- Name: TABLE referral_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_events TO anon;
GRANT ALL ON TABLE public.referral_events TO authenticated;
GRANT ALL ON TABLE public.referral_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_events TO sandbox_exec;


--
-- Name: TABLE referral_fraud_signals; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_fraud_signals TO anon;
GRANT ALL ON TABLE public.referral_fraud_signals TO authenticated;
GRANT ALL ON TABLE public.referral_fraud_signals TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_fraud_signals TO sandbox_exec;


--
-- Name: TABLE referral_invites; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_invites TO anon;
GRANT ALL ON TABLE public.referral_invites TO authenticated;
GRANT ALL ON TABLE public.referral_invites TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_invites TO sandbox_exec;


--
-- Name: TABLE referral_landing_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_landing_events TO anon;
GRANT ALL ON TABLE public.referral_landing_events TO authenticated;
GRANT ALL ON TABLE public.referral_landing_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_landing_events TO sandbox_exec;


--
-- Name: TABLE referral_progress; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_progress TO anon;
GRANT ALL ON TABLE public.referral_progress TO authenticated;
GRANT ALL ON TABLE public.referral_progress TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_progress TO sandbox_exec;


--
-- Name: TABLE referral_rewards; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_rewards TO anon;
GRANT ALL ON TABLE public.referral_rewards TO authenticated;
GRANT ALL ON TABLE public.referral_rewards TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_rewards TO sandbox_exec;


--
-- Name: TABLE referral_share_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.referral_share_events TO anon;
GRANT ALL ON TABLE public.referral_share_events TO authenticated;
GRANT ALL ON TABLE public.referral_share_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.referral_share_events TO sandbox_exec;


--
-- Name: TABLE reward_catalog; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.reward_catalog TO anon;
GRANT ALL ON TABLE public.reward_catalog TO authenticated;
GRANT ALL ON TABLE public.reward_catalog TO service_role;
GRANT SELECT,INSERT ON TABLE public.reward_catalog TO sandbox_exec;


--
-- Name: TABLE role_audit_log; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.role_audit_log TO anon;
GRANT ALL ON TABLE public.role_audit_log TO authenticated;
GRANT ALL ON TABLE public.role_audit_log TO service_role;
GRANT SELECT,INSERT ON TABLE public.role_audit_log TO sandbox_exec;


--
-- Name: SEQUENCE role_audit_log_chain_seq_seq; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON SEQUENCE public.role_audit_log_chain_seq_seq TO anon;
GRANT ALL ON SEQUENCE public.role_audit_log_chain_seq_seq TO authenticated;
GRANT ALL ON SEQUENCE public.role_audit_log_chain_seq_seq TO service_role;
GRANT SELECT,USAGE ON SEQUENCE public.role_audit_log_chain_seq_seq TO sandbox_exec;


--
-- Name: TABLE smart_flashcard_reviews; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.smart_flashcard_reviews TO anon;
GRANT ALL ON TABLE public.smart_flashcard_reviews TO authenticated;
GRANT ALL ON TABLE public.smart_flashcard_reviews TO service_role;
GRANT SELECT,INSERT ON TABLE public.smart_flashcard_reviews TO sandbox_exec;


--
-- Name: TABLE student_ambassador_levels; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.student_ambassador_levels TO anon;
GRANT ALL ON TABLE public.student_ambassador_levels TO authenticated;
GRANT ALL ON TABLE public.student_ambassador_levels TO service_role;
GRANT SELECT,INSERT ON TABLE public.student_ambassador_levels TO sandbox_exec;


--
-- Name: TABLE student_profile; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.student_profile TO anon;
GRANT ALL ON TABLE public.student_profile TO authenticated;
GRANT ALL ON TABLE public.student_profile TO service_role;
GRANT SELECT,INSERT ON TABLE public.student_profile TO sandbox_exec;


--
-- Name: TABLE study_notes; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.study_notes TO anon;
GRANT ALL ON TABLE public.study_notes TO authenticated;
GRANT ALL ON TABLE public.study_notes TO service_role;
GRANT SELECT,INSERT ON TABLE public.study_notes TO sandbox_exec;


--
-- Name: TABLE study_plan_items; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.study_plan_items TO anon;
GRANT ALL ON TABLE public.study_plan_items TO authenticated;
GRANT ALL ON TABLE public.study_plan_items TO service_role;
GRANT SELECT,INSERT ON TABLE public.study_plan_items TO sandbox_exec;


--
-- Name: TABLE study_plans; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.study_plans TO anon;
GRANT ALL ON TABLE public.study_plans TO authenticated;
GRANT ALL ON TABLE public.study_plans TO service_role;
GRANT SELECT,INSERT ON TABLE public.study_plans TO sandbox_exec;


--
-- Name: TABLE subjects; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.subjects TO anon;
GRANT ALL ON TABLE public.subjects TO authenticated;
GRANT ALL ON TABLE public.subjects TO service_role;
GRANT SELECT,INSERT ON TABLE public.subjects TO sandbox_exec;


--
-- Name: TABLE user_achievements; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.user_achievements TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.user_achievements TO authenticated;
GRANT ALL ON TABLE public.user_achievements TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_achievements TO sandbox_exec;


--
-- Name: TABLE user_badges; Type: ACL; Schema: public; Owner: -
--

GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.user_badges TO anon;
GRANT SELECT,REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE public.user_badges TO authenticated;
GRANT ALL ON TABLE public.user_badges TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_badges TO sandbox_exec;


--
-- Name: TABLE user_concept_mastery; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_concept_mastery TO anon;
GRANT ALL ON TABLE public.user_concept_mastery TO authenticated;
GRANT ALL ON TABLE public.user_concept_mastery TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_concept_mastery TO sandbox_exec;


--
-- Name: TABLE user_daily_ai_challenges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_daily_ai_challenges TO anon;
GRANT ALL ON TABLE public.user_daily_ai_challenges TO authenticated;
GRANT ALL ON TABLE public.user_daily_ai_challenges TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_daily_ai_challenges TO sandbox_exec;


--
-- Name: TABLE user_daily_challenges; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_daily_challenges TO anon;
GRANT ALL ON TABLE public.user_daily_challenges TO authenticated;
GRANT ALL ON TABLE public.user_daily_challenges TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_daily_challenges TO sandbox_exec;


--
-- Name: TABLE user_exam_history; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_exam_history TO anon;
GRANT ALL ON TABLE public.user_exam_history TO authenticated;
GRANT ALL ON TABLE public.user_exam_history TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_exam_history TO sandbox_exec;


--
-- Name: TABLE user_exam_secondary; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_exam_secondary TO anon;
GRANT ALL ON TABLE public.user_exam_secondary TO authenticated;
GRANT ALL ON TABLE public.user_exam_secondary TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_exam_secondary TO sandbox_exec;


--
-- Name: TABLE user_exam_selection; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_exam_selection TO anon;
GRANT ALL ON TABLE public.user_exam_selection TO authenticated;
GRANT ALL ON TABLE public.user_exam_selection TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_exam_selection TO sandbox_exec;


--
-- Name: TABLE user_kv_store; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_kv_store TO anon;
GRANT ALL ON TABLE public.user_kv_store TO authenticated;
GRANT ALL ON TABLE public.user_kv_store TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_kv_store TO sandbox_exec;


--
-- Name: TABLE user_roles; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_roles TO anon;
GRANT ALL ON TABLE public.user_roles TO authenticated;
GRANT ALL ON TABLE public.user_roles TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_roles TO sandbox_exec;


--
-- Name: TABLE user_streaks; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_streaks TO anon;
GRANT ALL ON TABLE public.user_streaks TO authenticated;
GRANT ALL ON TABLE public.user_streaks TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_streaks TO sandbox_exec;


--
-- Name: TABLE user_xp; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.user_xp TO anon;
GRANT ALL ON TABLE public.user_xp TO authenticated;
GRANT ALL ON TABLE public.user_xp TO service_role;
GRANT SELECT,INSERT ON TABLE public.user_xp TO sandbox_exec;


--
-- Name: TABLE worker_metrics; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.worker_metrics TO anon;
GRANT ALL ON TABLE public.worker_metrics TO authenticated;
GRANT ALL ON TABLE public.worker_metrics TO service_role;
GRANT SELECT,INSERT ON TABLE public.worker_metrics TO sandbox_exec;


--
-- Name: TABLE xp_events; Type: ACL; Schema: public; Owner: -
--

GRANT ALL ON TABLE public.xp_events TO anon;
GRANT ALL ON TABLE public.xp_events TO authenticated;
GRANT ALL ON TABLE public.xp_events TO service_role;
GRANT SELECT,INSERT ON TABLE public.xp_events TO sandbox_exec;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT,USAGE ON SEQUENCES TO sandbox_exec;


--
-- Name: DEFAULT PRIVILEGES FOR SEQUENCES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON SEQUENCES TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON FUNCTIONS TO sandbox_exec;


--
-- Name: DEFAULT PRIVILEGES FOR FUNCTIONS; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON FUNCTIONS TO service_role;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT ALL ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public GRANT SELECT,INSERT ON TABLES TO sandbox_exec;


--
-- Name: DEFAULT PRIVILEGES FOR TABLES; Type: DEFAULT ACL; Schema: public; Owner: -
--

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO postgres;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO anon;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO authenticated;
ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public GRANT ALL ON TABLES TO service_role;


--
-- PostgreSQL database dump complete
--

\unrestrict OIy4tblVeb0plVlminKmAeaGXVoutgqdXyAiIhI8wrc6sOL9MojnZYBcDHuYgY4



-- ------------------------------------------------------------
-- SECTION 10: STORAGE (buckets + object policies)
-- Run after public schema — policies depend on public.has_role().
-- ------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public) VALUES
  ('avatars','avatars', false),
  ('content-sources','content-sources', false),
  ('tutor-uploads','tutor-uploads', false),
  ('database_export_25_07_26','database_export_25_07_26', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Users manage own avatar objects" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1])
  WITH CHECK (bucket_id = 'avatars' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "Admins manage content-sources storage" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'content-sources' AND public.has_role(auth.uid(), 'admin'::public.app_role))
  WITH CHECK (bucket_id = 'content-sources' AND public.has_role(auth.uid(), 'admin'::public.app_role));

CREATE POLICY "Tutor uploads read own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'tutor-uploads' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "Tutor uploads insert own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'tutor-uploads' AND (auth.uid())::text = (storage.foldername(name))[1]);

CREATE POLICY "Tutor uploads delete own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'tutor-uploads' AND (auth.uid())::text = (storage.foldername(name))[1]);

-- ------------------------------------------------------------
-- SECTION 11: REALTIME
-- ------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.document_knowledge;
ALTER PUBLICATION supabase_realtime ADD TABLE public.pdf_documents;

-- ------------------------------------------------------------
-- SECTION 12: SCHEDULED JOBS (pg_cron)
-- Replace <APP_HOST> with the new project's stable app host and
-- <ANON_KEY> with the new project's publishable/anon key.
-- ------------------------------------------------------------
-- select cron.schedule('content-ingestion-worker','* * * * *', $$select net.http_post(url:='https://<APP_HOST>/api/public/hooks/process-ingestion-jobs', headers:=jsonb_build_object('Content-Type','application/json','apikey','<ANON_KEY>'), body:=jsonb_build_object('trigger','cron','ts',now()));$$);
-- select cron.schedule('pyq-nightly-reindex','17 3 * * *', $$select net.http_post(url:='https://<APP_HOST>/api/public/hooks/pyq-reindex', headers:=jsonb_build_object('content-type','application/json','apikey','<ANON_KEY>'), body:=jsonb_build_object('trigger','cron'));$$);
-- select cron.schedule('exam-hub-ingest-notifications','*/30 * * * *', $$select net.http_post(url:='https://<APP_HOST>/api/public/hooks/ingest-notifications', headers:=jsonb_build_object('Content-Type','application/json','apikey','<ANON_KEY>'), body:='{}'::jsonb);$$);
-- select cron.schedule('agent-runtime-tick','* * * * *', $$select net.http_post(url:='https://<APP_HOST>/api/public/hooks/agent-runtime-tick', headers:=jsonb_build_object('Content-Type','application/json','apikey','<ANON_KEY>'), body:='{}'::jsonb);$$);
-- select cron.schedule('referral-tick-nightly','15 2 * * *', $$select net.http_post(url:='https://<APP_HOST>/api/public/hooks/referral-tick', headers:=jsonb_build_object('Content-Type','application/json','apikey','<ANON_KEY>'), body:='{}'::jsonb);$$);
-- NOTE: job 'ingest-notifications-30min' in the source DB is a duplicate of
-- 'exam-hub-ingest-notifications' (same URL, same schedule). Schedule ONE of them.

-- END OF SCHEMA EXPORT
