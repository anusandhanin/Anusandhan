
DROP POLICY IF EXISTS "Anyone can join waitlist" ON public.beta_waitlist;

CREATE POLICY "Anyone can join waitlist"
ON public.beta_waitlist
FOR INSERT
TO anon, authenticated
WITH CHECK (
  name IS NOT NULL AND length(btrim(name)) BETWEEN 1 AND 200
  AND email IS NOT NULL AND length(email) BETWEEN 3 AND 320
  AND email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  AND priority = 0
  AND status = 'waiting'::public.beta_waitlist_status
  AND position IS NULL
  AND (user_id IS NULL OR user_id = auth.uid())
);
