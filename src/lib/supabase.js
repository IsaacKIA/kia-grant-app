import { createClient } from '@supabase/supabase-js';

// Public KIA Supabase project URL and publishable (anon) key.
// Note: `sb_publishable_*` keys are explicitly designed for browser clients;
// all access control is enforced server-side by Supabase Auth & Postgres RLS.
// Environment variables override these defaults when pointing to staging/local DBs.
const DEFAULT_SUPABASE_URL = 'https://algmrisihtwnmwjxwfqh.supabase.co';
const DEFAULT_SUPABASE_ANON_KEY = 'sb_publishable_Yt459jQOzlurDJnZ3SCFSw_kZrPEOED';

function cleanEnvValue(val) {
  return String(val || '').trim().replace(/^["']|["']$/g, '').trim();
}

const envUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
const envKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

const supabaseUrl = envUrl && !envUrl.includes('your-project-id')
  ? envUrl
  : DEFAULT_SUPABASE_URL;
const supabaseAnonKey = envKey && !envKey.includes('your-anon-key')
  ? envKey
  : DEFAULT_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true
      }
    })
  : null;

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(val) {
  return typeof val === 'string' && UUID_REGEX.test(val);
}

