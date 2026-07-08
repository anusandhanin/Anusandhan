CREATE TABLE public.raman_user_memory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  content TEXT NOT NULL,
  category TEXT,
  pinned BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.raman_user_memory TO authenticated;
GRANT ALL ON public.raman_user_memory TO service_role;

ALTER TABLE public.raman_user_memory ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own raman memory"
  ON public.raman_user_memory
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX raman_user_memory_user_pinned_idx
  ON public.raman_user_memory (user_id, pinned DESC, updated_at DESC);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER raman_user_memory_set_updated_at
  BEFORE UPDATE ON public.raman_user_memory
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();