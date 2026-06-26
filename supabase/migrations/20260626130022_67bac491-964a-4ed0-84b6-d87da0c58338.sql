
CREATE OR REPLACE FUNCTION public.level_for_xp(_xp INT)
RETURNS INT LANGUAGE sql IMMUTABLE AS $$
  SELECT GREATEST(1, 1 + FLOOR(SQRT(GREATEST(_xp, 0)::numeric / 100))::int);
$$;

CREATE OR REPLACE FUNCTION public.award_xp(_user_id UUID, _amount INT, _reason TEXT, _metadata JSONB DEFAULT '{}'::jsonb)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

CREATE OR REPLACE FUNCTION public.update_streak(_user_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

CREATE OR REPLACE FUNCTION public.on_quiz_attempt_gamify()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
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

DROP TRIGGER IF EXISTS trg_quiz_attempt_gamify ON public.quiz_attempts;
CREATE TRIGGER trg_quiz_attempt_gamify
AFTER INSERT ON public.quiz_attempts
FOR EACH ROW EXECUTE FUNCTION public.on_quiz_attempt_gamify();

CREATE OR REPLACE VIEW public.weekly_leaderboard AS
SELECT
  e.user_id,
  COALESCE(p.full_name, 'Learner') AS full_name,
  p.avatar_url,
  SUM(e.amount)::int AS weekly_xp,
  COUNT(*)::int AS events
FROM public.xp_events e
LEFT JOIN public.profiles p ON p.id = e.user_id
WHERE e.created_at >= now() - INTERVAL '7 days' AND e.amount > 0
GROUP BY e.user_id, p.full_name, p.avatar_url
ORDER BY weekly_xp DESC;

GRANT SELECT ON public.weekly_leaderboard TO authenticated, anon;

INSERT INTO public.badges (slug, name, description, icon, tier, xp_reward) VALUES
  ('first-quiz','First Steps','Complete your first quiz','🎯','bronze',25),
  ('quiz-rookie','Quiz Rookie','Complete 5 quizzes','📘','bronze',50),
  ('quiz-pro','Quiz Pro','Complete 25 quizzes','📗','silver',150),
  ('quiz-master','Quiz Master','Complete 100 quizzes','🏆','gold',500),
  ('perfect-score','Flawless','Get a perfect score on any quiz','✨','silver',100),
  ('streak-3','On a Roll','3-day study streak','🔥','bronze',30),
  ('streak-7','Week Warrior','7-day study streak','🔥','silver',100),
  ('streak-30','Unstoppable','30-day study streak','🔥','gold',500)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.achievements (slug, name, description, icon, target_value, xp_reward) VALUES
  ('quizzes_1','Getting Started','Finish 1 quiz','🚀',1,20),
  ('quizzes_10','Curious Mind','Finish 10 quizzes','🧠',10,75),
  ('quizzes_50','Knowledge Seeker','Finish 50 quizzes','📚',50,200),
  ('quizzes_200','Scholar','Finish 200 quizzes','🎓',200,750)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.daily_challenges (challenge_date, title, description, challenge_type, target_value, xp_reward) VALUES
  ((now() AT TIME ZONE 'UTC')::date, 'Daily Quiz', 'Complete 1 quiz today', 'quiz', 1, 50),
  ((now() AT TIME ZONE 'UTC')::date, 'Triple Threat', 'Complete 3 quizzes today', 'quiz', 3, 100)
ON CONFLICT (challenge_date, title) DO NOTHING;
