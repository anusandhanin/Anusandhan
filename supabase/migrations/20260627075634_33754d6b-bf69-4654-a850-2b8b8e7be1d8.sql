
DO $$ BEGIN
  CREATE POLICY "Tutor uploads read own" ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'tutor-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Tutor uploads insert own" ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'tutor-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE POLICY "Tutor uploads delete own" ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'tutor-uploads' AND auth.uid()::text = (storage.foldername(name))[1]);
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
