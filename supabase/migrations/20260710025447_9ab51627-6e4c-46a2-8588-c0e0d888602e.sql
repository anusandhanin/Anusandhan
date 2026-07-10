
-- ==================================================
-- Beta Operations Platform (P22.1)
-- ==================================================

-- Enums -------------------------------------------------
DO $$ BEGIN
  CREATE TYPE public.beta_waitlist_status AS ENUM ('waiting','invited','joined','dropped');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.beta_invite_tier AS ENUM (
    'early_access','premium','creator','institution','internal','qa','admin','public'
  );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.beta_experiment_status AS ENUM ('draft','running','paused','completed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.beta_referral_status AS ENUM ('pending','converted','rewarded','fraud');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Waitlist ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_waitlist (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  country TEXT,
  state TEXT,
  city TEXT,
  institution TEXT,
  exam_interests TEXT[] NOT NULL DEFAULT '{}',
  preferred_language TEXT,
  referral_source TEXT,
  priority INTEGER NOT NULL DEFAULT 0,
  status public.beta_waitlist_status NOT NULL DEFAULT 'waiting',
  position INTEGER,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.beta_waitlist TO authenticated;
GRANT INSERT ON public.beta_waitlist TO anon;
GRANT ALL ON public.beta_waitlist TO service_role;
ALTER TABLE public.beta_waitlist ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can join waitlist"
  ON public.beta_waitlist FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Admins manage waitlist"
  ON public.beta_waitlist FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));
CREATE POLICY "Users see own waitlist row"
  ON public.beta_waitlist FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- Invites -----------------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  email TEXT,
  tier public.beta_invite_tier NOT NULL DEFAULT 'early_access',
  max_uses INTEGER NOT NULL DEFAULT 1,
  uses INTEGER NOT NULL DEFAULT 0,
  expires_at TIMESTAMPTZ,
  campaign TEXT,
  permissions JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.beta_invites TO authenticated;
GRANT ALL ON public.beta_invites TO service_role;
ALTER TABLE public.beta_invites ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can look up an invite"
  ON public.beta_invites FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage invites"
  ON public.beta_invites FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Invite redemptions ------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_invite_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invite_id UUID NOT NULL REFERENCES public.beta_invites(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  ip_hash TEXT,
  fraud_score NUMERIC(4,3) NOT NULL DEFAULT 0,
  UNIQUE(invite_id, user_id)
);
GRANT SELECT ON public.beta_invite_redemptions TO authenticated;
GRANT ALL ON public.beta_invite_redemptions TO service_role;
ALTER TABLE public.beta_invite_redemptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own redemptions"
  ON public.beta_invite_redemptions FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Admins see all redemptions"
  ON public.beta_invite_redemptions FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Referrals ---------------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referee_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  source TEXT,
  status public.beta_referral_status NOT NULL DEFAULT 'pending',
  reward JSONB NOT NULL DEFAULT '{}'::jsonb,
  fraud_score NUMERIC(4,3) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  converted_at TIMESTAMPTZ,
  UNIQUE(code, referee_id)
);
CREATE INDEX IF NOT EXISTS beta_referrals_code_idx ON public.beta_referrals(code);
CREATE INDEX IF NOT EXISTS beta_referrals_referrer_idx ON public.beta_referrals(referrer_id);
GRANT SELECT, INSERT ON public.beta_referrals TO authenticated;
GRANT ALL ON public.beta_referrals TO service_role;
ALTER TABLE public.beta_referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own referrals"
  ON public.beta_referrals FOR SELECT TO authenticated
  USING (referrer_id = auth.uid() OR referee_id = auth.uid());
CREATE POLICY "Users insert own referrals"
  ON public.beta_referrals FOR INSERT TO authenticated
  WITH CHECK (referrer_id = auth.uid());
CREATE POLICY "Admins manage referrals"
  ON public.beta_referrals FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Experiments -------------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_experiments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  hypothesis TEXT,
  status public.beta_experiment_status NOT NULL DEFAULT 'draft',
  variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  allocation JSONB NOT NULL DEFAULT '{}'::jsonb,
  guardrails JSONB NOT NULL DEFAULT '[]'::jsonb,
  primary_metric TEXT,
  started_at TIMESTAMPTZ,
  ended_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.beta_experiments TO authenticated;
GRANT ALL ON public.beta_experiments TO service_role;
ALTER TABLE public.beta_experiments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users can list experiments"
  ON public.beta_experiments FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage experiments"
  ON public.beta_experiments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

CREATE TABLE IF NOT EXISTS public.beta_experiment_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  experiment_id UUID NOT NULL REFERENCES public.beta_experiments(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  variant TEXT NOT NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(experiment_id, user_id)
);
GRANT SELECT, INSERT ON public.beta_experiment_assignments TO authenticated;
GRANT ALL ON public.beta_experiment_assignments TO service_role;
ALTER TABLE public.beta_experiment_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users see own assignment"
  ON public.beta_experiment_assignments FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "Users insert own assignment"
  ON public.beta_experiment_assignments FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY "Admins manage assignments"
  ON public.beta_experiment_assignments FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Remote configuration ----------------------------------
CREATE TABLE IF NOT EXISTS public.beta_remote_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  description TEXT,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.beta_remote_config TO authenticated;
GRANT ALL ON public.beta_remote_config TO service_role;
ALTER TABLE public.beta_remote_config ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users read remote config"
  ON public.beta_remote_config FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage remote config"
  ON public.beta_remote_config FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Releases ----------------------------------------------
CREATE TABLE IF NOT EXISTS public.beta_releases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  version TEXT NOT NULL,
  build TEXT,
  environment TEXT NOT NULL DEFAULT 'production',
  commit_sha TEXT,
  notes TEXT,
  deployed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true
);
GRANT SELECT ON public.beta_releases TO authenticated;
GRANT ALL ON public.beta_releases TO service_role;
ALTER TABLE public.beta_releases ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Signed-in users read releases"
  ON public.beta_releases FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins manage releases"
  ON public.beta_releases FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin'::app_role))
  WITH CHECK (public.has_role(auth.uid(),'admin'::app_role));

-- Updated-at triggers -----------------------------------
CREATE TRIGGER beta_waitlist_updated_at
  BEFORE UPDATE ON public.beta_waitlist
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
