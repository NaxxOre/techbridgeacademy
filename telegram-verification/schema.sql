CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS public.telegram_verifications (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL,
  full_name TEXT,
  tg_username TEXT,
  token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'pending',
  chat_id TEXT,
  verified_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telegram_verifications_email_status
  ON public.telegram_verifications(email, status);

CREATE INDEX IF NOT EXISTS idx_telegram_verifications_token
  ON public.telegram_verifications(token);

ALTER TABLE public.telegram_verifications ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'telegram_verifications'
      AND policyname = 'Allow all access to telegram_verifications'
  ) THEN
    CREATE POLICY "Allow all access to telegram_verifications"
    ON public.telegram_verifications
    FOR ALL
    USING (true)
    WITH CHECK (true);
  END IF;
END $$;
