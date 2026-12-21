# Supabase Edge Functions & Vercel Deployment Guide

## 1. Vercel Environment Variables
In **Vercel Dashboard → Project Settings → Environment Variables**, add:
- `VITE_SUPABASE_URL` = `https://algmrisihtwnmwjxwfqh.supabase.co`
- `VITE_SUPABASE_ANON_KEY` = `sb_publishable_Yt459jQOzlurDJnZ3SCFSw_kZrPEOED`

Redeploy on Vercel after adding those variables. (`vercel.json` is already included for SPA routing.)

---

## 2. Deploy the Edge Functions
Run from the project root using the Supabase CLI:

```bash
supabase link --project-ref algmrisihtwnmwjxwfqh
supabase functions deploy send-client-reminders
supabase functions deploy daily-operations-digest
```

---

## 3. Configure Email (Resend), Cron Secret & WhatsApp Business Secrets
Set these secrets in Supabase (only the channels you want to activate):

```bash
# Shared Cron Secret (used by pg_cron to call Edge Functions safely)
supabase secrets set REMINDER_CRON_SECRET=replace_with_a_long_random_secret

# Transactional Email (Resend)
supabase secrets set RESEND_API_KEY=re_xxxxxxxxxxxxx
supabase secrets set RESEND_FROM_EMAIL="KIA-Start Up Consult <notifications@kiastartupconsult.com>"

# Optional WhatsApp Business Cloud API
supabase secrets set WHATSAPP_ACCESS_TOKEN=EAAGxxxxxxxxxxxxx
supabase secrets set WHATSAPP_PHONE_NUMBER_ID=123456789012345
```

---

## 4. Daily Scheduled Triggers (Supabase Cron — Zero-Lapse Mode)
In **Supabase → Database → Extensions**, enable `pg_cron` and `pg_net`, then schedule:

1. **07:30 GMT — Morning Executive Operations Brief** (CEO & Team Leader):
```sql
SELECT cron.schedule(
  'kia-daily-operations-digest-0730',
  '30 7 * * *',
  $$
  SELECT net.http_post(
    url := 'https://algmrisihtwnmwjxwfqh.supabase.co/functions/v1/daily-operations-digest',
    headers := '{"Content-Type":"application/json","x-cron-secret":"YOUR_REMINDER_CRON_SECRET"}'::jsonb,
    body := '{"mode":"scheduled_digest"}'::jsonb
  );
  $$
);
```

2. **08:00 GMT — Client Missing-Document & Expiring-Link Reminders**:
```sql
SELECT cron.schedule(
  'kia-daily-client-reminders',
  '0 8 * * *',
  $$
  SELECT net.http_post(
    url := 'https://algmrisihtwnmwjxwfqh.supabase.co/functions/v1/send-client-reminders',
    headers := '{"Content-Type":"application/json","x-cron-secret":"YOUR_REMINDER_CRON_SECRET"}'::jsonb,
    body := '{"mode":"scheduled_scan","channels":["email","whatsapp"]}'::jsonb
  );
  $$
);
```
