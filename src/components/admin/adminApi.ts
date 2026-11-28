import { supabase, BUCKET, publicUrl } from '@/lib/supabase';
import type { Category } from '@/config/theme';
import { fetchAllWorks, type Work, type WorkImage } from '@/lib/data';

const client = () => {
  if (!supabase) throw new Error('Supabase non configurato');
  return supabase;
};

/** Sposta un lavoro nel cestino (eliminazione morbida). */
export async function trashWork(id: string) {
  const { error } = await client().from('works').update({ deleted_at: new Date().toISOString(), published: false }).eq('id', id);
  if (error) throw new Error(/deleted_at/.test(error.message) ? 'Per usare il cestino esegui di nuovo supabase/schema.sql (vedi README).' : error.message);
}

export async function restoreWork(id: string) {
  const { error } = await client().from('works').update({ deleted_at: null }).eq('id', id);
  if (error) throw error;
}

/** Elimina definitivamente un lavoro e i suoi file. */
export async function purgeWork(w: Work) {
  const paths = w.images.map((i) => i.path).filter((p): p is string => !!p);
  if (paths.length) await client().storage.from(BUCKET).remove(paths);
  const { error } = await client().from('works').delete().eq('id', w.id);
  if (error) throw error;
}

/** Duplica un lavoro (bozza) copiando anche i file immagine, cosi' i due lavori sono indipendenti. */
export async function duplicateWork(w: Work, all: Work[]): Promise<string> {
  const c = client();
  const id = crypto.randomUUID();
  const position = all.filter((x) => x.category === w.category && !x.deleted_at).reduce((m, x) => Math.max(m, x.position + 1), 0);
  const { error } = await c.from('works').insert({
    id,
    category: w.category,
    title_it: `${w.title_it} (copia)`,
    title_en: w.title_en ? `${w.title_en} (copy)` : '',
    description_it: w.description_it,
    description_en: w.description_en,
    year: w.year,
    video_url: w.video_url,
    cover_url: null,
    published: false,
    position,
  });
  if (error) throw error;
  const rows: WorkImage[] = [];
  for (const [i, im] of [...w.images].sort((a, b) => a.position - b.position).entries()) {
    let path: string | null = null;
    let url = im.url;
    if (im.path) {
      path = `works/${id}/${crypto.randomUUID()}.webp`;
      const cp = await c.storage.from(BUCKET).copy(im.path, path);
      if (cp.error) throw cp.error;
      url = publicUrl(path);
    }
    rows.push({ id: crypto.randomUUID(), work_id: id, url, path, size_bytes: im.size_bytes, position: i, width: im.width, height: im.height });
  }
  if (rows.length) {
    const r = await c.from('work_images').insert(rows);
    if (r.error) throw r.error;
  }
  return id;
}

/** Carica un file con avanzamento (XHR: l'SDK non espone la percentuale). */
export async function uploadWithProgress(path: string, blob: Blob, onProgress: (p: number) => void): Promise<void> {
  const c = client();
  const { data } = await c.auth.getSession();
  const token = data.session?.access_token;
  const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/${BUCKET}/${path}`;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('apikey', process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '');
    if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('cache-control', 'max-age=31536000');
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('Content-Type', blob.type || 'image/webp');
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new Error(`Caricamento non riuscito (${xhr.status})`)));
    xhr.onerror = () => reject(new Error('Connessione interrotta durante il caricamento'));
    xhr.send(blob);
  });
  onProgress(1);
}

export { fetchAllWorks };
export type { Category };
