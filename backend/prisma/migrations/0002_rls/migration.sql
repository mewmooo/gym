-- Defense in depth: the app accesses data only through Prisma (owner role).
-- Enable RLS with no policies so Supabase's Data API roles cannot read/write.
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public'
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', r.tablename);
  END LOOP;
END $$;
