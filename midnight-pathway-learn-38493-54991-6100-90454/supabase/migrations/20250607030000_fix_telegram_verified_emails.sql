-- Fix telegram_verified_emails table constraints for one-account-per-user enforcement

-- Make sure email is unique (username-based now, used for upsert conflict)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'telegram_verified_emails_email_key'
  ) THEN
    ALTER TABLE public.telegram_verified_emails ADD CONSTRAINT telegram_verified_emails_email_unique UNIQUE (email);
  END IF;
EXCEPTION WHEN duplicate_table THEN
  NULL;
WHEN OTHERS THEN
  NULL;
END $$;

-- Add unique index on tg_user_id so one Telegram account maps to only one user
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_tve_tg_user_id_unique'
  ) THEN
    CREATE UNIQUE INDEX idx_tve_tg_user_id_unique ON public.telegram_verified_emails(tg_user_id);
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- Add unique index on tg_username for extra enforcement
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_tve_tg_username_unique'
  ) THEN
    CREATE UNIQUE INDEX idx_tve_tg_username_unique ON public.telegram_verified_emails(tg_username) WHERE tg_username IS NOT NULL;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- If email column currently has duplicate NULLs or old data, clean it up
-- (optional, run only if you see issues)
-- DELETE FROM public.telegram_verified_emails WHERE email IS NULL;
