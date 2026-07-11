-- =============================================================
-- P23.1 Growth, Community & Viral Referral Intelligence
-- =============================================================

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS institution_name text,
  ADD COLUMN IF NOT EXISTS institution_kind text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text;

ALTER TABLE public.referral_campaigns
  ADD COLUMN IF NOT EXISTS season_key text,
  ADD COLUMN IF NOT EXISTS theme_tokens jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS reward_multiplier numeric NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS badge_slug text;

CREATE TABLE IF NOT EXISTS public.referral_attributions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code text NOT NULL,
  visitor_hash text NOT NULL,
  ip_hash text,
  user_agent_hash text,
  source text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  converted_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  converted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ref_attr_visitor ON public.referral_attributions(visitor_hash);
CREATE INDEX IF NOT EXISTS idx_ref_attr_code ON public.referral_attributions(referral_code);
CREATE INDEX IF NOT EXISTS idx_ref_attr_user ON public.referral_attributions(converted_user_id);
GRANT SELECT ON public.referral_attributions TO authenticated;
GRANT ALL ON public.referral_attributions TO service_role;
ALTER TABLE public.referral_attributions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own conversions"
  ON public.referral_attributions FOR SELECT TO authenticated
  USING (converted_user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.referral_landing_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referral_code text NOT NULL,
  event text NOT NULL,
  visitor_hash text,
  ip_hash text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ref_land_code_time ON public.referral_landing_events(referral_code, created_at DESC);
GRANT SELECT ON public.referral_landing_events TO authenticated;
GRANT ALL ON public.referral_landing_events TO service_role;
ALTER TABLE public.referral_landing_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "owners see own landing events"
  ON public.referral_landing_events FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.referral_codes rc
    WHERE rc.code = referral_landing_events.referral_code
      AND rc.user_id = auth.uid()
  ));

CREATE TABLE IF NOT EXISTS public.referral_share_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  referral_code text NOT NULL,
  channel text NOT NULL,
  occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ref_share_user_time ON public.referral_share_events(user_id, occurred_at DESC);
GRANT SELECT, INSERT ON public.referral_share_events TO authenticated;
GRANT ALL ON public.referral_share_events TO service_role;
ALTER TABLE public.referral_share_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own share events"
  ON public.referral_share_events FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind text NOT NULL,
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  country text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_communities_kind ON public.communities(kind);
GRANT SELECT ON public.communities TO anon, authenticated;
GRANT ALL ON public.communities TO service_role;
ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read communities"
  ON public.communities FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE IF NOT EXISTS public.community_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  role text NOT NULL DEFAULT 'member',
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, community_id)
);
CREATE INDEX IF NOT EXISTS idx_cm_user ON public.community_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_cm_community ON public.community_memberships(community_id);
GRANT SELECT ON public.community_memberships TO authenticated;
GRANT ALL ON public.community_memberships TO service_role;
ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;
CREATE POLICY "user reads own memberships"
  ON public.community_memberships FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.celebration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  seen_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_celeb_user_unseen ON public.celebration_events(user_id) WHERE seen_at IS NULL;
GRANT SELECT, UPDATE ON public.celebration_events TO authenticated;
GRANT ALL ON public.celebration_events TO service_role;
ALTER TABLE public.celebration_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own celebrations"
  ON public.celebration_events FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY "own celebrations update"
  ON public.celebration_events FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE OR REPLACE FUNCTION public.slugify(input text)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT trim(both '-' FROM regexp_replace(lower(coalesce(input, '')), '[^a-z0-9]+', '-', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.upsert_community(_kind text, _name text, _country text DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

CREATE OR REPLACE FUNCTION public.sync_profile_communities()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

DROP TRIGGER IF EXISTS trg_sync_profile_communities ON public.profiles;
CREATE TRIGGER trg_sync_profile_communities
  AFTER INSERT OR UPDATE OF institution_name, institution_kind, city, state
  ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.sync_profile_communities();

-- Public inviter lookup helper — uses profiles.full_name and referral_progress.user_id/qualified.
CREATE OR REPLACE FUNCTION public.get_inviter_public(_code text)
RETURNS TABLE (
  display_name text,
  avatar_url text,
  ambassador_level text,
  qualified_referrals int,
  institution_name text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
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
GRANT EXECUTE ON FUNCTION public.get_inviter_public(text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_community_stats(_slug text)
RETURNS TABLE (
  community_id uuid,
  kind text,
  name text,
  member_count int,
  qualified_referrals bigint
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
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
GRANT EXECUTE ON FUNCTION public.get_community_stats(text) TO anon, authenticated;
