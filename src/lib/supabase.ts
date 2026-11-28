import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** Null se Supabase non e' configurato: il sito funziona in modalita' demo con dati di esempio. */
export const supabase: SupabaseClient | null =
  url && key ? createClient(url, key, { auth: { persistSession: true, autoRefreshToken: true } }) : null;

export const BUCKET = 'portfolio';
export const STORAGE_LIMIT_BYTES = 1024 * 1024 * 1024; // piano gratuito: 1 GB

export const publicUrl = (path: string) => {
  if (!supabase) return '';
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
};
