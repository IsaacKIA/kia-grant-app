-- ============================================================================
-- Migration 010: Organization Payment Settings & Daily Operations Digest Setup
-- ============================================================================
-- 1. Stores official KIA payment accounts (MoMo, Bank, Office Contact, Digest
--    recipients) in Postgres so invoices never print hardcoded placeholders.
-- 2. Enforces strict RLS: active KIA staff can read; CEO / Finance Officer /
--    Team Leader can update.
-- 3. Provides ready-to-enable pg_cron schedule for 07:30 GMT Daily Operations
--    Digest (see comments at bottom for activation with your cron secret).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.organization_settings (
  id TEXT PRIMARY KEY DEFAULT 'kia_default',
  company_name TEXT NOT NULL DEFAULT 'KIA-START UP CONSULT',
  office_address TEXT NOT NULL DEFAULT 'Accra Central, Greater Accra Region, Ghana',
  office_phone TEXT NOT NULL DEFAULT '',
  office_email TEXT NOT NULL DEFAULT 'info@kiastartupconsult.com',
  momo_number TEXT NOT NULL DEFAULT '',
  momo_account_name TEXT NOT NULL DEFAULT 'KIA-START UP CONSULT',
  bank_name TEXT NOT NULL DEFAULT '',
  bank_account_number TEXT NOT NULL DEFAULT '',
  bank_account_name TEXT NOT NULL DEFAULT 'KIA-START UP CONSULT LTD',
  digest_recipients TEXT[] NOT NULL DEFAULT ARRAY['info@kiastartupconsult.com'],
  digest_schedule_gmt TEXT NOT NULL DEFAULT '07:30',
  updated_by UUID REFERENCES public.staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed singleton default row (idempotent)
INSERT INTO public.organization_settings (id)
VALUES ('kia_default')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Active staff can read organization settings" ON public.organization_settings;
CREATE POLICY "Active staff can read organization settings"
  ON public.organization_settings
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.staff_users s
      WHERE (s.auth_user_id = auth.uid() OR lower(s.email) = lower(auth.jwt() ->> 'email'))
        AND s.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "Leadership and finance can update organization settings" ON public.organization_settings;
CREATE POLICY "Leadership and finance can update organization settings"
  ON public.organization_settings
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.staff_users s
      WHERE (s.auth_user_id = auth.uid() OR lower(s.email) = lower(auth.jwt() ->> 'email'))
        AND s.is_active = TRUE
        AND s.role IN ('ceo', 'finance_officer', 'team_leader')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.staff_users s
      WHERE (s.auth_user_id = auth.uid() OR lower(s.email) = lower(auth.jwt() ->> 'email'))
        AND s.is_active = TRUE
        AND s.role IN ('ceo', 'finance_officer', 'team_leader')
    )
  );

DROP POLICY IF EXISTS "Leadership and finance can insert organization settings" ON public.organization_settings;
CREATE POLICY "Leadership and finance can insert organization settings"
  ON public.organization_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.staff_users s
      WHERE (s.auth_user_id = auth.uid() OR lower(s.email) = lower(auth.jwt() ->> 'email'))
        AND s.is_active = TRUE
        AND s.role IN ('ceo', 'finance_officer', 'team_leader')
    )
  );

-- Optional: Enable unattended 07:30 GMT Daily Operations Digest in Supabase SQL Editor
-- after deploying `daily-operations-digest` and setting `REMINDER_CRON_SECRET`:
--
-- SELECT cron.schedule(
--   'kia-daily-operations-digest-0730',
--   '30 7 * * *',
--   $$
--   SELECT net.http_post(
--     url := 'https://algmrisihtwnmwjxwfqh.supabase.co/functions/v1/daily-operations-digest',
--     headers := '{"Content-Type":"application/json","x-cron-secret":"YOUR_REMINDER_CRON_SECRET"}'::jsonb,
--     body := '{"mode":"scheduled_digest"}'::jsonb
--   );
--   $$
-- );
