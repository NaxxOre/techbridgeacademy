CREATE TABLE IF NOT EXISTS public.telegram_notification_logs (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_key TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'telegram_admin',
  delivery_status TEXT NOT NULL DEFAULT 'pending' CHECK (delivery_status IN ('pending', 'sent', 'failed')),
  payload JSONB,
  provider_response JSONB,
  last_error TEXT,
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_telegram_notification_logs_event_type
ON public.telegram_notification_logs(event_type);

CREATE INDEX IF NOT EXISTS idx_telegram_notification_logs_delivery_status
ON public.telegram_notification_logs(delivery_status);
