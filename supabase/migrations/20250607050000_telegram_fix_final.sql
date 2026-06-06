-- ============================================
-- FIX: Telegram cross-user verification (FINAL)
-- Run ALL of this in Supabase SQL Editor
-- ============================================

-- 1. Ensure unique index on email (for upsert conflict)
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

-- 2. Ensure unique index on tg_username (if not already constrained)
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

-- 3. Add partial unique index on telegram_verifications (one verified chat_id per user)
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

-- 4. Clear stale data from telegram_verified_emails
-- (the existing uq_verified_tg constraint prevents duplicate tg_user_id,
-- so we rebuild from scratch taking only the MOST RECENT per chat_id)
DELETE FROM public.telegram_verified_emails;

-- 5. Repopulate telegram_verified_emails with ONLY the latest verified record per chat_id
-- This ensures one Telegram account maps to exactly one user (the most recent one)
INSERT INTO public.telegram_verified_emails (email, tg_user_id, tg_username, full_name, verified_at)
SELECT DISTINCT ON (tv.chat_id)
  tv.email,
  tv.chat_id::text AS tg_user_id,
  tv.tg_username,
  tv.full_name,
  tv.verified_at
FROM public.telegram_verifications tv
WHERE tv.status = 'verified'
  AND tv.chat_id IS NOT NULL
  AND tv.email IS NOT NULL
ORDER BY tv.chat_id, tv.verified_at DESC;

-- 6. Update users table tg_username from latest telegram_verifications per user
UPDATE public.users u
SET tg_username = latest.tg_username
FROM (
  SELECT DISTINCT ON (email)
    email,
    tg_username
  FROM public.telegram_verifications
  WHERE status = 'verified'
    AND tg_username IS NOT NULL
  ORDER BY email, verified_at DESC
) latest
WHERE u.name = latest.email
  AND latest.tg_username IS NOT NULL;
