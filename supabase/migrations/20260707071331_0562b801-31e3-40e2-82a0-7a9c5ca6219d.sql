
DROP VIEW IF EXISTS public.learning_assets_unified;

CREATE VIEW public.learning_assets_unified
WITH (security_invoker = true) AS
  SELECT la.id, la.user_id, la.asset_type, la.title, la.subject,
         la.topic, la.updated_at,
         COALESCE(la.route_to, '/library') AS route_to
  FROM public.learning_assets la
  UNION ALL
  SELECT n.id, n.user_id, 'note'::text, n.title, n.subject,
         n.topic, n.updated_at, '/ai/notes'
  FROM public.ai_notes n
  UNION ALL
  SELECT d.id, d.user_id, 'flashcards'::text, d.title, d.subject,
         NULL::text, d.updated_at, '/ai/flashcards-studio'
  FROM public.ai_flashcard_decks d
  UNION ALL
  SELECT q.id, q.user_id, 'quiz'::text, q.title, NULL::text,
         NULL::text, q.updated_at, ('/quiz/' || q.id::text)
  FROM public.ai_generated_quizzes q
  UNION ALL
  SELECT s.id, s.user_id, 'raman_session'::text, s.title, NULL::text,
         NULL::text, s.updated_at, '/ai/nova'
  FROM public.ai_tutor_sessions s;

GRANT SELECT ON public.learning_assets_unified TO authenticated;
