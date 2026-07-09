
-- Status enum
DO $$ BEGIN
  CREATE TYPE public.mock_blueprint_status AS ENUM ('draft','validated','generated','archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Main blueprint table
CREATE TABLE public.mock_blueprints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  exam_id TEXT NOT NULL,
  name TEXT NOT NULL DEFAULT 'Untitled Blueprint',
  goal TEXT,
  status public.mock_blueprint_status NOT NULL DEFAULT 'draft',
  version INTEGER NOT NULL DEFAULT 1,
  generation_seed BIGINT,
  ai_confidence NUMERIC(5,2),
  validation_score NUMERIC(5,2),
  raman_insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  parent_blueprint_id UUID REFERENCES public.mock_blueprints(id) ON DELETE SET NULL,
  generated_mock_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mock_blueprints_user ON public.mock_blueprints(user_id, updated_at DESC);
CREATE INDEX idx_mock_blueprints_exam ON public.mock_blueprints(user_id, exam_id);
CREATE INDEX idx_mock_blueprints_status ON public.mock_blueprints(user_id, status);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mock_blueprints TO authenticated;
GRANT ALL ON public.mock_blueprints TO service_role;

ALTER TABLE public.mock_blueprints ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own blueprints"
  ON public.mock_blueprints FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Version history
CREATE TABLE public.mock_blueprint_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  blueprint_id UUID NOT NULL REFERENCES public.mock_blueprints(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  status public.mock_blueprint_status NOT NULL,
  schema JSONB NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  raman_insights JSONB NOT NULL DEFAULT '[]'::jsonb,
  validation_score NUMERIC(5,2),
  ai_confidence NUMERIC(5,2),
  change_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (blueprint_id, version)
);

CREATE INDEX idx_bp_versions_blueprint ON public.mock_blueprint_versions(blueprint_id, version DESC);

GRANT SELECT, INSERT, DELETE ON public.mock_blueprint_versions TO authenticated;
GRANT ALL ON public.mock_blueprint_versions TO service_role;

ALTER TABLE public.mock_blueprint_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users read own blueprint versions"
  ON public.mock_blueprint_versions FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users insert own blueprint versions"
  ON public.mock_blueprint_versions FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users delete own blueprint versions"
  ON public.mock_blueprint_versions FOR DELETE
  USING (auth.uid() = user_id);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_mock_blueprints_updated_at ON public.mock_blueprints;
CREATE TRIGGER trg_mock_blueprints_updated_at
  BEFORE UPDATE ON public.mock_blueprints
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Snapshot on version bump
CREATE OR REPLACE FUNCTION public.snapshot_mock_blueprint_version()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql SET search_path = public;

DROP TRIGGER IF EXISTS trg_mock_blueprints_snapshot ON public.mock_blueprints;
CREATE TRIGGER trg_mock_blueprints_snapshot
  AFTER UPDATE ON public.mock_blueprints
  FOR EACH ROW EXECUTE FUNCTION public.snapshot_mock_blueprint_version();
