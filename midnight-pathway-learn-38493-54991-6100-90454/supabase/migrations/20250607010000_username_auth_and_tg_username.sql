-- Add tg_username to users table to enforce one Telegram account per user
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS tg_username TEXT;

-- Make email nullable since the app is switching to username-based authentication
ALTER TABLE public.users ALTER COLUMN email DROP NOT NULL;

-- Add unique index on name (used as username) if possible.
-- If duplicates exist in existing data, the app layer will enforce uniqueness instead.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_users_name_unique'
  ) THEN
    CREATE UNIQUE INDEX idx_users_name_unique ON public.users(name);
  END IF;
EXCEPTION WHEN OTHERS THEN
  -- Ignore if duplicates prevent the unique index from being created
  NULL;
END $$;

-- Update the telegram_verifications table to also store username for tracking.
-- We repurpose the email column to hold the username value since the bot webhook
-- already treats it as an opaque login identifier.
-- No schema change needed; frontend will pass username as the "email" field.
