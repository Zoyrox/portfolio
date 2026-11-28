import { supabase } from './supabase';

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  if (!supabase) return fallback;
  const { data } = await supabase.from('site_settings').select('value').eq('key', key).maybeSingle();
  return { ...fallback, ...((data?.value as T) ?? {}) };
}

export async function saveSetting(key: string, value: unknown) {
  if (!supabase) throw new Error('Supabase non configurato');
  const { error } = await supabase.from('site_settings').upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw error;
}
