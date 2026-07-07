CREATE TABLE public.notification_preferences (
  user_id uuid NOT NULL PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  daily_mission boolean NOT NULL DEFAULT true,
  revision_reminders boolean NOT NULL DEFAULT true,
  exam_deadlines boolean NOT NULL DEFAULT true,
  weekly_review boolean NOT NULL DEFAULT true,
  streak_reminders boolean NOT NULL DEFAULT true,
  quiet_hours_start smallint NOT NULL DEFAULT 22 CHECK (quiet_hours_start BETWEEN 0 AND 23),
  quiet_hours_end   smallint NOT NULL DEFAULT 7  CHECK (quiet_hours_end   BETWEEN 0 AND 23),
  channel_email boolean NOT NULL DEFAULT true,
  channel_push  boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_preferences TO authenticated;
GRANT ALL ON public.notification_preferences TO service_role;

ALTER TABLE public.notification_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own notification preferences"
  ON public.notification_preferences FOR ALL
  TO authenticated
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER notification_preferences_touch
  BEFORE UPDATE ON public.notification_preferences
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();