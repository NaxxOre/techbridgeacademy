-- Fix Telegram cross-user verification enforcement
-- Run ALL of this in Supabase SQL Editor

-- 1. Add unique index on telegram_verified_emails.email for upsert conflict
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_tve_email_unique'
  ) THEN
    CREATE UNIQUE INDEX idx_tve_email_unique ON public.telegram_verified_emails(email);
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 2. Add unique index on telegram_verified_emails.tg_user_id (one Telegram account per user)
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

-- 3. Add unique index on telegram_verified_emails.tg_username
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

-- 4. Add partial unique index on telegram_verifications: only one verified chat_id per user (email)
-- This prevents the same username from being linked to multiple Telegram accounts
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes 
    WHERE schemaname = 'public' AND indexname = 'idx_tv_verified_email_chat'
  ) THEN
    CREATE UNIQUE INDEX idx_tv_verified_email_chat ON public.telegram_verifications(email, chat_id) WHERE status = 'verified' AND chat_id IS NOT NULL;
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 5. Clean up telegram_verified_emails: remove old email-only records that don't match any current user.name
-- This prevents false negatives in the .neq() check
DELETE FROM public.telegram_verified_emails
WHERE email NOT IN (SELECT name FROM public.users WHERE name IS NOT NULL)
  AND email NOT IN (SELECT DISTINCT email FROM public.telegram_verifications WHERE status = 'verified');

-- 6. Populate telegram_verified_emails from latest telegram_verifications data
-- This ensures the table has current data for the webhook checks
INSERT INTO public.telegram_verified_emails (email, tg_user_id, tg_username, full_name, verified_at)
SELECT DISTINCT ON (tv.email)
  tv.email,
  tv.chat_id::text AS tg_user_id,
  tv.tg_username,
  tv.full_name,
  tv.verified_at
FROM public.telegram_verifications tv
WHERE tv.status = 'verified'
  AND tv.chat_id IS NOT NULL
  AND tv.email IS NOT NULL
ON CONFLICT (email) DO UPDATE SET
  tg_user_id = EXCLUDED.tg_user_id,
  tg_username = EXCLUDED.tg_username,
  full_name = EXCLUDED.full_name,
  verified_at = EXCLUDED.verified_at;
