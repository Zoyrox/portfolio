import type { Category } from '@/config/theme';
import { supabase } from './supabase';
import { parseVideo } from './video';
import { SAMPLE_ABOUT, SAMPLE_CONTACTS, SAMPLE_WORKS } from '@/data/sample';

export interface WorkImage {
  id: string;
  work_id?: string;
  url: string;
  path: string | null;
  size_bytes: number | null;
  position: number;
  width: number | null;
  height: number | null;
}

export interface Work {
  id: string;
  category: Category;
  title_it: string;
  title_en: string;
  description_it: string;
  description_en: string;
  year: number | null;
  video_url: string | null;
  /** immagine scelta come copertina (url); se vuota si usa la prima immagine o la miniatura video */
  cover_url: string | null;
  published: boolean;
  position: number;
  images: WorkImage[];
  /** presente solo se lo schema ha la colonna: lavoro nel cestino */
  deleted_at?: string | null;
  updated_at?: string;
  created_at?: string;
}

export interface AboutData {
  photo_url: string | null;
  photo_path: string | null;
  photo_size: number;
  bio_it: string;
  bio_en: string;
  path: { it: string; en: string }[];
  software: string[];
}

export interface ContactsData {
  email: string;
  instagram: string;
  video: string;
}

export interface SiteData {
  works: Work[];
  about: AboutData;
  contacts: ContactsData;
  /** true = Supabase non configurato, si mostrano dati di esempio */
  demo: boolean;
}

export const EMPTY_ABOUT: AboutData = { photo_url: null, photo_path: null, photo_size: 0, bio_it: '', bio_en: '', path: [], software: [] };
export const EMPTY_CONTACTS: ContactsData = { email: '', instagram: '', video: '' };

export const workCover = (w: Work): string | null => {
  if (w.cover_url) return w.cover_url;
  const first = [...w.images].sort((a, b) => a.position - b.position)[0];
  if (first) return first.url;
  return parseVideo(w.video_url)?.thumb ?? null;
};

export const workTitle = (w: Work, lang: 'it' | 'en') => (lang === 'en' && w.title_en.trim() ? w.title_en : w.title_it);
export const workDescription = (w: Work, lang: 'it' | 'en') =>
  lang === 'en' && w.description_en.trim() ? w.description_en : w.description_it;

type Row = Omit<Work, 'images'> & { work_images?: WorkImage[] };

const mapRows = (rows: Row[]): Work[] =>
  rows.map((r) => ({
    ...r,
    images: [...(r.work_images ?? [])].sort((a, b) => a.position - b.position),
  }));

export async function fetchSite(): Promise<SiteData> {
  if (!supabase) {
    return { works: SAMPLE_WORKS, about: SAMPLE_ABOUT, contacts: SAMPLE_CONTACTS, demo: true };
  }
  const q = () => supabase!.from('works').select('*, work_images(*)').eq('published', true).order('position', { ascending: true });
  let [w, s] = await Promise.all([q().is('deleted_at', null), supabase.from('site_settings').select('key, value')]);
  // schema non ancora aggiornato (manca la colonna deleted_at): si legge senza il filtro del cestino
  if (w.error && /deleted_at/.test(w.error.message)) w = await q();
  const settings = Object.fromEntries((s.data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value]));
  return {
    works: mapRows((w.data ?? []) as Row[]),
    about: { ...EMPTY_ABOUT, ...(settings.about as Partial<AboutData> | undefined) },
    contacts: { ...EMPTY_CONTACTS, ...(settings.contacts as Partial<ContactsData> | undefined) },
    demo: false,
  };
}

/** Per il pannello admin: tutti i lavori, bozze comprese. */
export async function fetchAllWorks(): Promise<Work[]> {
  if (!supabase) return [];
  const { data, error } = await supabase.from('works').select('*, work_images(*)').order('position', { ascending: true });
  if (error) throw error;
  return mapRows((data ?? []) as Row[]);
}
