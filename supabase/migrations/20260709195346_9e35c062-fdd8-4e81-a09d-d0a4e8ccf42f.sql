CREATE TABLE public.user_kv_store (
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  namespace TEXT NOT NULL,
  key TEXT NOT NULL,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, namespace, key)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_kv_store TO authenticated;
GRANT ALL ON public.user_kv_store TO service_role;

ALTER TABLE public.user_kv_store ENABLE ROW LEVEL SECURITY;

CREATE POLICY "kv_owner_all"
  ON public.user_kv_store
  FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX user_kv_store_ns_idx ON public.user_kv_store (user_id, namespace);

CREATE OR REPLACE FUNCTION public.user_kv_store_touch()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER user_kv_store_touch
  BEFORE UPDATE ON public.user_kv_store
  FOR EACH ROW EXECUTE FUNCTION public.user_kv_store_touch();