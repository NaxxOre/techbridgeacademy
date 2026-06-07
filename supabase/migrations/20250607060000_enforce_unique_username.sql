-- Enforce unique usernames in users table
-- Safe handling of existing duplicates by renaming them (keeping oldest)

DO $$
BEGIN
  -- Only proceed if unique index does not already exist
  IF EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND indexname = 'idx_users_name_unique'
  ) THEN
    RETURN;
  END IF;

  -- Rename duplicate users, keeping the oldest (smallest id) for each name
  WITH ranked AS (
    SELECT id, name, ROW_NUMBER() OVER (PARTITION BY name ORDER BY id) as rn
    FROM public.users
    WHERE name IS NOT NULL
  )
  UPDATE public.users
  SET name = users.name || '_' || (ranked.rn - 1)::text
  FROM ranked
  WHERE public.users.id = ranked.id AND ranked.rn > 1;

  -- Create unique index
  CREATE UNIQUE INDEX idx_users_name_unique ON public.users(name);
END $$;
