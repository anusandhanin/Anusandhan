
-- ============================================================
-- Phase 11: AI Learning Map (Knowledge Graph Engine)
-- ============================================================

-- 1) concepts
CREATE TABLE public.concepts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  subject text NOT NULL,
  chapter text,
  description text,
  difficulty int NOT NULL DEFAULT 3 CHECK (difficulty BETWEEN 1 AND 5),
  importance int NOT NULL DEFAULT 3 CHECK (importance BETWEEN 1 AND 5),
  exam_weight int NOT NULL DEFAULT 3 CHECK (exam_weight BETWEEN 1 AND 5),
  est_minutes int NOT NULL DEFAULT 30,
  mastery_threshold numeric NOT NULL DEFAULT 0.75,
  source text NOT NULL DEFAULT 'seed' CHECK (source IN ('seed','ai','user')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.concepts TO authenticated;
GRANT ALL ON public.concepts TO service_role;
ALTER TABLE public.concepts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "concepts readable to authenticated"
  ON public.concepts FOR SELECT TO authenticated USING (true);

CREATE INDEX concepts_subject_idx ON public.concepts(subject);
CREATE INDEX concepts_chapter_idx ON public.concepts(chapter);

-- 2) concept_edges (directional: from prerequisite -> dependent)
CREATE TABLE public.concept_edges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  from_concept uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  to_concept   uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  relation text NOT NULL DEFAULT 'prerequisite'
    CHECK (relation IN ('prerequisite','related','extends')),
  weight numeric NOT NULL DEFAULT 1.0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(from_concept, to_concept, relation),
  CHECK (from_concept <> to_concept)
);
GRANT SELECT ON public.concept_edges TO authenticated;
GRANT ALL ON public.concept_edges TO service_role;
ALTER TABLE public.concept_edges ENABLE ROW LEVEL SECURITY;
CREATE POLICY "concept edges readable to authenticated"
  ON public.concept_edges FOR SELECT TO authenticated USING (true);

CREATE INDEX concept_edges_from_idx ON public.concept_edges(from_concept);
CREATE INDEX concept_edges_to_idx ON public.concept_edges(to_concept);

-- 3) user_concept_mastery
CREATE TABLE public.user_concept_mastery (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  concept_id uuid NOT NULL REFERENCES public.concepts(id) ON DELETE CASCADE,
  mastery numeric NOT NULL DEFAULT 0 CHECK (mastery BETWEEN 0 AND 1),
  status text NOT NULL DEFAULT 'not_started'
    CHECK (status IN ('not_started','learning','needs_revision','weak','mastered')),
  attempts int NOT NULL DEFAULT 0,
  correct int NOT NULL DEFAULT 0,
  last_practiced_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, concept_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_concept_mastery TO authenticated;
GRANT ALL ON public.user_concept_mastery TO service_role;
ALTER TABLE public.user_concept_mastery ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read own mastery"
  ON public.user_concept_mastery FOR SELECT TO authenticated
  USING (auth.uid() = user_id);
CREATE POLICY "insert own mastery"
  ON public.user_concept_mastery FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);
CREATE POLICY "update own mastery"
  ON public.user_concept_mastery FOR UPDATE TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "delete own mastery"
  ON public.user_concept_mastery FOR DELETE TO authenticated
  USING (auth.uid() = user_id);

CREATE INDEX ucm_user_idx ON public.user_concept_mastery(user_id);
CREATE INDEX ucm_status_idx ON public.user_concept_mastery(user_id, status);

-- 4) status derivation helper
CREATE OR REPLACE FUNCTION public.derive_mastery_status(_mastery numeric, _attempts int)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE
    WHEN _attempts = 0 THEN 'not_started'
    WHEN _mastery >= 0.85 THEN 'mastered'
    WHEN _mastery >= 0.6 THEN 'learning'
    WHEN _mastery >= 0.4 THEN 'needs_revision'
    ELSE 'weak'
  END;
$$;

-- 5) recompute mastery for a user (from quiz_attempts + learning_events + flashcards)
CREATE OR REPLACE FUNCTION public.recompute_user_mastery(_user_id uuid DEFAULT auth.uid())
RETURNS int
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := COALESCE(_user_id, auth.uid());
  _rows int := 0;
BEGIN
  IF _uid IS NULL THEN RAISE EXCEPTION 'Not authenticated'; END IF;

  WITH quiz_signal AS (
    SELECT
      c.id AS concept_id,
      COUNT(*) AS attempts,
      SUM(qa.correct_count)::numeric AS correct,
      SUM(GREATEST(qa.total_count,1))::numeric AS total,
      MAX(qa.created_at) AS last_at
    FROM public.concepts c
    JOIN public.quiz_attempts qa ON qa.user_id = _uid
    JOIN public.quizzes q ON q.id = qa.quiz_id
    WHERE
      LOWER(COALESCE(q.title,'')) LIKE '%' || LOWER(c.title) || '%'
      OR LOWER(COALESCE(q.description,'')) LIKE '%' || LOWER(c.title) || '%'
    GROUP BY c.id
  ),
  flash_signal AS (
    SELECT
      c.id AS concept_id,
      COUNT(*)::int AS attempts,
      SUM(CASE WHEN r.rating >= 3 THEN 1 ELSE 0 END)::numeric AS correct,
      COUNT(*)::numeric AS total,
      MAX(r.reviewed_at) AS last_at
    FROM public.concepts c
    JOIN public.ai_flashcards f ON f.user_id = _uid
      AND (LOWER(f.front) LIKE '%' || LOWER(c.title) || '%'
           OR LOWER(COALESCE(f.back,'')) LIKE '%' || LOWER(c.title) || '%')
    JOIN public.ai_flashcard_reviews r ON r.card_id = f.id AND r.user_id = _uid
    GROUP BY c.id
  ),
  merged AS (
    SELECT
      concept_id,
      SUM(attempts)::int AS attempts,
      SUM(correct) AS correct,
      SUM(total) AS total,
      MAX(last_at) AS last_at
    FROM (
      SELECT * FROM quiz_signal
      UNION ALL
      SELECT * FROM flash_signal
    ) s
    GROUP BY concept_id
  )
  INSERT INTO public.user_concept_mastery (user_id, concept_id, mastery, status, attempts, correct, last_practiced_at, updated_at)
  SELECT
    _uid,
    m.concept_id,
    LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))),
    public.derive_mastery_status(LEAST(1, GREATEST(0, m.correct / NULLIF(m.total, 0))), m.attempts),
    m.attempts,
    LEAST(m.attempts, GREATEST(0, m.correct::int)),
    m.last_at,
    now()
  FROM merged m
  ON CONFLICT (user_id, concept_id) DO UPDATE SET
    mastery = EXCLUDED.mastery,
    status  = EXCLUDED.status,
    attempts = EXCLUDED.attempts,
    correct  = EXCLUDED.correct,
    last_practiced_at = EXCLUDED.last_practiced_at,
    updated_at = now();

  GET DIAGNOSTICS _rows = ROW_COUNT;
  RETURN _rows;
END;
$$;

-- 6) prereq check
CREATE OR REPLACE FUNCTION public.check_concept_prerequisites(_concept_slug text, _user_id uuid DEFAULT auth.uid())
RETURNS TABLE(
  prereq_id uuid,
  prereq_slug text,
  prereq_title text,
  mastery numeric,
  status text
)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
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

-- ============================================================
-- Seed graph (~50 concepts, Physics / Chemistry / Math starter)
-- ============================================================

INSERT INTO public.concepts (slug, title, subject, chapter, description, difficulty, importance, exam_weight, est_minutes) VALUES
-- Physics
('units-measurement','Units & Measurement','Physics','Foundations','SI units, dimensions, significant figures.',1,4,3,25),
('vectors','Vectors','Physics','Foundations','Vector algebra, dot & cross products.',2,5,4,35),
('kinematics-1d','Kinematics (1D)','Physics','Mechanics','Motion in a straight line.',2,5,5,40),
('kinematics-2d','Kinematics (2D)','Physics','Mechanics','Projectile and relative motion.',3,5,5,45),
('newtons-laws','Newton''s Laws of Motion','Physics','Mechanics','Force, mass, inertia, action-reaction.',3,5,5,45),
('friction','Friction','Physics','Mechanics','Static & kinetic friction.',2,4,4,25),
('work-energy','Work, Energy & Power','Physics','Mechanics','Work-energy theorem, conservation.',3,5,5,45),
('momentum','Momentum & Collisions','Physics','Mechanics','Impulse, elastic/inelastic collisions.',3,4,4,35),
('rotational-motion','Rotational Motion','Physics','Mechanics','Torque, moment of inertia, angular momentum.',4,4,4,45),
('gravitation','Gravitation','Physics','Mechanics','Newton''s law, orbits, escape velocity.',3,3,3,35),
('properties-of-matter','Properties of Matter','Physics','Matter','Elasticity, fluid mechanics basics.',3,3,3,35),
('thermodynamics','Thermodynamics','Physics','Heat','Laws, entropy, cycles.',4,5,5,55),
('heat-transfer','Heat Transfer','Physics','Heat','Conduction, convection, radiation.',3,4,4,35),
('heat-exchangers','Heat Exchangers','Physics','Heat','Applied heat transfer devices.',4,2,2,30),
('refrigeration','Refrigeration','Physics','Heat','Vapour compression cycle.',4,2,2,30),
('waves','Waves','Physics','Waves','Transverse & longitudinal, superposition.',3,4,4,40),
('sound','Sound','Physics','Waves','Beats, Doppler effect.',3,3,3,30),
('optics-ray','Ray Optics','Physics','Optics','Reflection, refraction, lenses.',3,4,4,40),
('optics-wave','Wave Optics','Physics','Optics','Interference, diffraction, polarization.',4,4,4,45),
('electrostatics','Electrostatics','Physics','Electricity','Charge, field, potential.',3,5,5,45),
('current-electricity','Current Electricity','Physics','Electricity','Ohm''s law, circuits.',3,5,5,40),
('magnetism','Magnetism','Physics','Electricity','Magnetic field, force on moving charge.',3,4,4,40),
('emi','Electromagnetic Induction','Physics','Electricity','Faraday, Lenz, inductance.',4,5,5,45),
('alternating-current','Alternating Current','Physics','Electricity','RLC circuits, resonance.',4,4,4,35),
('modern-physics','Modern Physics','Physics','Modern','Photoelectric, atomic models, nuclei.',4,4,5,50),

-- Chemistry
('atomic-structure','Atomic Structure','Chemistry','Foundations','Quantum numbers, orbitals.',3,5,5,45),
('chemical-bonding','Chemical Bonding','Chemistry','Foundations','Ionic, covalent, hybridization.',3,5,5,45),
('states-of-matter','States of Matter','Chemistry','Foundations','Gas laws, kinetic theory.',2,3,3,25),
('thermodynamics-chem','Chemical Thermodynamics','Chemistry','Physical','Enthalpy, entropy, Gibbs energy.',4,5,5,45),
('chemical-equilibrium','Chemical Equilibrium','Chemistry','Physical','Kc, Kp, Le Chatelier.',3,5,5,40),
('ionic-equilibrium','Ionic Equilibrium','Chemistry','Physical','pH, buffers, solubility.',4,4,4,40),
('electrochemistry','Electrochemistry','Chemistry','Physical','Cells, Nernst, electrolysis.',4,5,5,50),
('chemical-kinetics','Chemical Kinetics','Chemistry','Physical','Rate laws, order, Arrhenius.',4,4,4,40),
('gen-organic','General Organic Chemistry','Chemistry','Organic','Effects, intermediates, mechanisms.',3,5,5,45),
('hydrocarbons','Hydrocarbons','Chemistry','Organic','Alkanes, alkenes, alkynes.',3,4,4,35),
('organic-reactions','Organic Reactions','Chemistry','Organic','Named reactions & conversions.',4,5,5,55),
('coordination','Coordination Compounds','Chemistry','Inorganic','Ligands, isomerism, CFT.',4,4,4,40),

-- Math
('sets-relations','Sets & Relations','Math','Foundations','Sets, relations, functions.',2,3,3,25),
('algebra-basics','Algebra Basics','Math','Foundations','Polynomials, factoring, identities.',2,5,4,35),
('quadratic','Quadratic Equations','Math','Algebra','Roots, discriminant.',2,4,4,25),
('sequences-series','Sequences & Series','Math','Algebra','AP, GP, sums.',3,4,4,35),
('binomial','Binomial Theorem','Math','Algebra','Expansion, general term.',3,3,3,25),
('trigonometry','Trigonometry','Math','Foundations','Identities, equations.',3,5,5,40),
('coordinate-geometry','Coordinate Geometry','Math','Geometry','Lines, circles, conics.',3,5,5,45),
('functions','Functions','Math','Calculus','Domain, range, composition.',2,5,4,30),
('limits','Limits','Math','Calculus','Limit laws, indeterminate forms.',3,5,5,35),
('derivatives','Derivatives','Math','Calculus','Rules, chain rule, higher order.',3,5,5,40),
('applications-derivatives','Applications of Derivatives','Math','Calculus','Maxima, minima, rate of change.',4,5,5,45),
('integrals','Integrals','Math','Calculus','Indefinite & definite integrals.',4,5,5,50),
('differential-equations','Differential Equations','Math','Calculus','First-order ODEs.',4,4,4,40),
('probability','Probability','Math','Statistics','Conditional, Bayes.',3,4,4,35),
('vectors-3d','Vectors & 3D Geometry','Math','Geometry','3D lines & planes.',4,4,4,40)
;

-- Prerequisite edges
WITH s AS (SELECT slug, id FROM public.concepts)
INSERT INTO public.concept_edges (from_concept, to_concept, relation)
SELECT (SELECT id FROM s WHERE slug = e.f), (SELECT id FROM s WHERE slug = e.t), 'prerequisite'
FROM (VALUES
  -- Physics
  ('units-measurement','kinematics-1d'),
  ('vectors','kinematics-2d'),
  ('kinematics-1d','kinematics-2d'),
  ('kinematics-2d','newtons-laws'),
  ('newtons-laws','friction'),
  ('newtons-laws','work-energy'),
  ('newtons-laws','momentum'),
  ('work-energy','rotational-motion'),
  ('newtons-laws','gravitation'),
  ('properties-of-matter','thermodynamics'),
  ('thermodynamics','heat-transfer'),
  ('heat-transfer','heat-exchangers'),
  ('heat-exchangers','refrigeration'),
  ('waves','sound'),
  ('waves','optics-wave'),
  ('optics-ray','optics-wave'),
  ('electrostatics','current-electricity'),
  ('current-electricity','magnetism'),
  ('magnetism','emi'),
  ('emi','alternating-current'),
  ('optics-wave','modern-physics'),
  -- Chemistry
  ('atomic-structure','chemical-bonding'),
  ('chemical-bonding','gen-organic'),
  ('states-of-matter','thermodynamics-chem'),
  ('thermodynamics-chem','chemical-equilibrium'),
  ('chemical-equilibrium','ionic-equilibrium'),
  ('chemical-equilibrium','electrochemistry'),
  ('chemical-equilibrium','chemical-kinetics'),
  ('gen-organic','hydrocarbons'),
  ('hydrocarbons','organic-reactions'),
  ('chemical-bonding','coordination'),
  -- Math
  ('sets-relations','functions'),
  ('algebra-basics','quadratic'),
  ('algebra-basics','sequences-series'),
  ('algebra-basics','binomial'),
  ('algebra-basics','trigonometry'),
  ('trigonometry','coordinate-geometry'),
  ('functions','limits'),
  ('limits','derivatives'),
  ('derivatives','applications-derivatives'),
  ('derivatives','integrals'),
  ('integrals','differential-equations'),
  ('coordinate-geometry','vectors-3d'),
  -- Cross-subject bridges (related)
  ('derivatives','kinematics-1d'),
  ('integrals','work-energy'),
  ('vectors','vectors-3d')
) AS e(f, t)
ON CONFLICT DO NOTHING;

-- updated_at trigger for concepts
CREATE TRIGGER concepts_touch BEFORE UPDATE ON public.concepts
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
