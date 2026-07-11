
-- P23 Referral & Student Ambassador Platform

-- referral_codes
CREATE TABLE public.referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  code TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.referral_codes TO authenticated;
GRANT ALL ON public.referral_codes TO service_role;
ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own referral code read" ON public.referral_codes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own referral code write" ON public.referral_codes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own referral code update" ON public.referral_codes FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- referral_invites
CREATE TABLE public.referral_invites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inviter_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  invited_email TEXT,
  invited_phone TEXT,
  referral_code TEXT NOT NULL,
  signup_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  invite_status TEXT NOT NULL DEFAULT 'sent',
  channel TEXT,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);
CREATE INDEX referral_invites_inviter_idx ON public.referral_invites(inviter_id);
CREATE INDEX referral_invites_signup_idx ON public.referral_invites(signup_user_id);
CREATE INDEX referral_invites_code_idx ON public.referral_invites(referral_code);
GRANT SELECT, INSERT, UPDATE ON public.referral_invites TO authenticated;
GRANT ALL ON public.referral_invites TO service_role;
ALTER TABLE public.referral_invites ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own invites read" ON public.referral_invites FOR SELECT TO authenticated
  USING (auth.uid() = inviter_id OR auth.uid() = signup_user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "own invites insert" ON public.referral_invites FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = inviter_id OR auth.uid() = signup_user_id);
CREATE POLICY "own invites update" ON public.referral_invites FOR UPDATE TO authenticated
  USING (auth.uid() = inviter_id OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (auth.uid() = inviter_id OR public.has_role(auth.uid(), 'admin'));

-- referral_progress
CREATE TABLE public.referral_progress (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  sent INT NOT NULL DEFAULT 0,
  signed_up INT NOT NULL DEFAULT 0,
  qualified INT NOT NULL DEFAULT 0,
  rewarded INT NOT NULL DEFAULT 0,
  premium_days_earned INT NOT NULL DEFAULT 0,
  ai_credits_earned INT NOT NULL DEFAULT 0,
  current_level TEXT NOT NULL DEFAULT 'explorer',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.referral_progress TO authenticated;
GRANT ALL ON public.referral_progress TO service_role;
ALTER TABLE public.referral_progress ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own progress read" ON public.referral_progress FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "own progress upsert" ON public.referral_progress FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own progress update" ON public.referral_progress FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- referral_rewards
CREATE TABLE public.referral_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID REFERENCES public.referral_invites(id) ON DELETE SET NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL,
  reward_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'granted',
  granted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX referral_rewards_user_idx ON public.referral_rewards(user_id);
GRANT SELECT ON public.referral_rewards TO authenticated;
GRANT ALL ON public.referral_rewards TO service_role;
ALTER TABLE public.referral_rewards ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own rewards read" ON public.referral_rewards FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- referral_events (analytics)
CREATE TABLE public.referral_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  referral_id UUID REFERENCES public.referral_invites(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  properties JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX referral_events_user_idx ON public.referral_events(user_id);
CREATE INDEX referral_events_name_idx ON public.referral_events(name);
GRANT SELECT, INSERT ON public.referral_events TO authenticated;
GRANT ALL ON public.referral_events TO service_role;
ALTER TABLE public.referral_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own events insert" ON public.referral_events FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);
CREATE POLICY "own events read" ON public.referral_events FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.has_role(auth.uid(), 'admin'));

-- referral_fraud_signals
CREATE TABLE public.referral_fraud_signals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_id UUID NOT NULL REFERENCES public.referral_invites(id) ON DELETE CASCADE,
  score NUMERIC(4,3) NOT NULL DEFAULT 0,
  signals JSONB NOT NULL DEFAULT '{}'::jsonb,
  reasons TEXT[] NOT NULL DEFAULT '{}',
  needs_review BOOLEAN NOT NULL DEFAULT false,
  resolved_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  resolved_at TIMESTAMPTZ,
  resolution TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX referral_fraud_referral_idx ON public.referral_fraud_signals(referral_id);
GRANT SELECT, INSERT, UPDATE ON public.referral_fraud_signals TO authenticated;
GRANT ALL ON public.referral_fraud_signals TO service_role;
ALTER TABLE public.referral_fraud_signals ENABLE ROW LEVEL SECURITY;
CREATE POLICY "admin fraud read" ON public.referral_fraud_signals FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin fraud update" ON public.referral_fraud_signals FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- referral_campaigns
CREATE TABLE public.referral_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  rewards JSONB NOT NULL DEFAULT '{}'::jsonb,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.referral_campaigns TO authenticated;
GRANT ALL ON public.referral_campaigns TO service_role;
ALTER TABLE public.referral_campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "campaigns read" ON public.referral_campaigns FOR SELECT TO authenticated USING (true);
CREATE POLICY "campaigns admin write" ON public.referral_campaigns FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- reward_catalog
CREATE TABLE public.reward_catalog (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  type TEXT NOT NULL,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.reward_catalog TO authenticated;
GRANT ALL ON public.reward_catalog TO service_role;
ALTER TABLE public.reward_catalog ENABLE ROW LEVEL SECURITY;
CREATE POLICY "reward catalog read" ON public.reward_catalog FOR SELECT TO authenticated USING (true);
CREATE POLICY "reward catalog admin write" ON public.reward_catalog FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- student_ambassador_levels
CREATE TABLE public.student_ambassador_levels (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  key TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  min_referrals INT NOT NULL DEFAULT 0,
  color TEXT,
  icon TEXT,
  perks JSONB NOT NULL DEFAULT '[]'::jsonb,
  unlockables JSONB NOT NULL DEFAULT '[]'::jsonb,
  certificate_eligible BOOLEAN NOT NULL DEFAULT false,
  early_access BOOLEAN NOT NULL DEFAULT false,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.student_ambassador_levels TO authenticated;
GRANT ALL ON public.student_ambassador_levels TO service_role;
ALTER TABLE public.student_ambassador_levels ENABLE ROW LEVEL SECURITY;
CREATE POLICY "levels read" ON public.student_ambassador_levels FOR SELECT TO authenticated USING (true);
CREATE POLICY "levels admin write" ON public.student_ambassador_levels FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- leaderboard_snapshots
CREATE TABLE public.leaderboard_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  scope TEXT NOT NULL,
  scope_value TEXT,
  period TEXT NOT NULL,
  season TEXT,
  snapshot_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  rows JSONB NOT NULL DEFAULT '[]'::jsonb,
  meta JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX leaderboard_snap_scope_idx ON public.leaderboard_snapshots(scope, period, season, snapshot_at DESC);
GRANT SELECT ON public.leaderboard_snapshots TO authenticated;
GRANT ALL ON public.leaderboard_snapshots TO service_role;
ALTER TABLE public.leaderboard_snapshots ENABLE ROW LEVEL SECURITY;
CREATE POLICY "leaderboard read" ON public.leaderboard_snapshots FOR SELECT TO authenticated USING (true);

-- updated_at trigger
CREATE OR REPLACE FUNCTION public.referrals_touch_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$$ LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER trg_referral_codes_touch BEFORE UPDATE ON public.referral_codes FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();
CREATE TRIGGER trg_referral_invites_touch BEFORE UPDATE ON public.referral_invites FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();
CREATE TRIGGER trg_referral_progress_touch BEFORE UPDATE ON public.referral_progress FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();
CREATE TRIGGER trg_referral_campaigns_touch BEFORE UPDATE ON public.referral_campaigns FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();
CREATE TRIGGER trg_reward_catalog_touch BEFORE UPDATE ON public.reward_catalog FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();
CREATE TRIGGER trg_levels_touch BEFORE UPDATE ON public.student_ambassador_levels FOR EACH ROW EXECUTE FUNCTION public.referrals_touch_updated_at();

-- Seed ambassador levels
INSERT INTO public.student_ambassador_levels (key, name, min_referrals, color, icon, sort_order, perks, unlockables, certificate_eligible, early_access) VALUES
  ('explorer',           'Explorer',           0,   'slate',   'sparkles',        0, '["Access to referral program"]'::jsonb, '[]'::jsonb, false, false),
  ('campus_ambassador',  'Campus Ambassador',  3,   'sky',     'graduation-cap',  1, '["Profile badge","+50 AI credits"]'::jsonb, '["campus-badge"]'::jsonb, false, false),
  ('senior_ambassador',  'Senior Ambassador',  10,  'indigo',  'award',           2, '["+7 Premium days","+150 AI credits","Custom theme"]'::jsonb, '["senior-theme"]'::jsonb, true, false),
  ('gold_ambassador',    'Gold Ambassador',    25,  'amber',   'medal',           3, '["+30 Premium days","Gold badge","Beta access"]'::jsonb, '["gold-frame"]'::jsonb, true, true),
  ('elite_ambassador',   'Elite Ambassador',   60,  'rose',    'crown',           4, '["+90 Premium days","Elite cosmetics","Early features"]'::jsonb, '["elite-cosmetic"]'::jsonb, true, true),
  ('legend_ambassador',  'Legend Ambassador',  150, 'violet',  'star',            5, '["1 year Premium","Legend certificate","Founding cohort"]'::jsonb, '["legend-cert"]'::jsonb, true, true)
ON CONFLICT (key) DO NOTHING;

-- Seed default campaign
INSERT INTO public.referral_campaigns (key, name, description, active, rules, rewards) VALUES
  ('default', 'Default Program', 'Baseline qualification and rewards', true,
   '{"require_email_verified":true,"require_onboarding":true,"require_exam_selected":true,"min_study_minutes":60,"min_quiz_attempts":3}'::jsonb,
   '{"per_qualified":{"premium_days":7,"ai_credits":100,"badge":"referrer"}}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- Seed default reward catalog
INSERT INTO public.reward_catalog (key, name, description, type, value, active) VALUES
  ('premium_7',   '7 Days Premium',   'Unlock Premium for a week',        'premium_days', '{"days":7}'::jsonb,  true),
  ('premium_30',  '30 Days Premium',  'One month of Premium',             'premium_days', '{"days":30}'::jsonb, true),
  ('credits_100', '100 AI Credits',   'AI tutor & flashcard credits',     'ai_credits',   '{"credits":100}'::jsonb, true),
  ('credits_500', '500 AI Credits',   'A generous credit boost',          'ai_credits',   '{"credits":500}'::jsonb, true),
  ('badge_referrer',  'Referrer Badge',   'Awarded on first qualified referral', 'badge', '{"badge":"referrer"}'::jsonb, true),
  ('theme_senior',    'Senior Theme',     'Exclusive UI theme',           'theme',        '{"theme":"senior"}'::jsonb, true),
  ('cert_ambassador', 'Ambassador Certificate', 'Downloadable certificate', 'certificate', '{"template":"ambassador"}'::jsonb, true),
  ('early_access',    'Early Feature Access', 'Try new features first',   'early_access', '{"tier":"beta"}'::jsonb, true)
ON CONFLICT (key) DO NOTHING;
