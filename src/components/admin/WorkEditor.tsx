'use client';
import { useRef, useState } from 'react';
import { CATEGORIES, type Category } from '@/config/theme';
import { supabase, BUCKET, publicUrl } from '@/lib/supabase';
import { resizeToWebp, formatBytes } from '@/lib/imageResize';
import { parseVideo, fetchVimeoThumb } from '@/lib/video';
import type { Work, WorkImage } from '@/lib/data';
import { useLang } from '@/lib/i18n';
import WorkScreen from '@/components/work/WorkScreen';
import { LangToggle } from '@/components/ui/Controls';

type Img = WorkImage & { fresh?: boolean };
const CAT_LABEL: Record<Category, string> = { fotografia: 'Fotografia', cinema: 'Cinema', grafica: 'Grafica' };

interface Props {
  initial: Work | null;
  defaultCategory: Category;
  positionFor: (c: Category) => number;
  onClose: () => void;
  onSaved: () => void;
}

export default function WorkEditor({ initial, defaultCategory, positionFor, onClose, onSaved }: Props) {
  const [id] = useState(() => initial?.id ?? crypto.randomUUID());
  const [cat, setCat] = useState<Category>(initial?.category ?? defaultCategory);
  const [titleIt, setTitleIt] = useState(initial?.title_it ?? '');
  const [titleEn, setTitleEn] = useState(initial?.title_en ?? '');
  const [descIt, setDescIt] = useState(initial?.description_it ?? '');
  const [descEn, setDescEn] = useState(initial?.description_en ?? '');
  const [year, setYear] = useState(initial?.year ? String(initial.year) : String(new Date().getFullYear()));
  const [video, setVideo] = useState(initial?.video_url ?? '');
  const [published, setPublished] = useState(initial?.published ?? false);
  const [images, setImages] = useState<Img[]>(initial?.images ?? []);
  const [cover, setCover] = useState<string | null>(initial?.cover_url ?? null);
  const [status, setStatus] = useState('');
  const [err, setErr] = useState('');
  const [preview, setPreview] = useState(false);
  const [over, setOver] = useState(false);
  const removed = useRef<Img[]>([]);
  const dragFrom = useRef<number | null>(null);
  const saved = useRef(false);

  const info = parseVideo(video);

  async function addFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return setErr('Seleziona file immagine (JPG, PNG, WebP).');
    setErr('');
    for (let i = 0; i < files.length; i++) {
      setStatus(`Preparo e carico l'immagine ${i + 1} di ${files.length}…`);
      try {
        const r = await resizeToWebp(files[i]);
        const path = `works/${id}/${crypto.randomUUID()}.webp`;
        const { error } = await supabase!.storage.from(BUCKET).upload(path, r.blob, { contentType: 'image/webp', cacheControl: '31536000' });
        if (error) throw error;
        setImages((cur) => [...cur, { id: crypto.randomUUID(), url: publicUrl(path), path, size_bytes: r.blob.size, position: cur.length, width: r.width, height: r.height, fresh: true }]);
      } catch (e) {
        setErr(`Errore con "${files[i].name}": ${(e as Error).message}`);
      }
    }
    setStatus('');
  }

  async function removeImage(im: Img) {
    setImages((cur) => cur.filter((x) => x.id !== im.id));
    if (cover === im.url) setCover(null);
    if (im.fresh && im.path) await supabase!.storage.from(BUCKET).remove([im.path]);
    else removed.current.push(im);
  }

  const move = (from: number, to: number) => {
    if (to < 0 || to >= images.length || from === to) return;
    setImages((cur) => {
      const a = [...cur];
      const [x] = a.splice(from, 1);
      a.splice(to, 0, x);
      return a;
    });
  };

  async function cancel() {
    if (!saved.current) {
      const orphans = images.filter((i) => i.fresh && i.path).map((i) => i.path!);
      if (orphans.length) await supabase!.storage.from(BUCKET).remove(orphans);
    }
    onClose();
  }

  async function save() {
    setErr('');
    if (!titleIt.trim()) return setErr('Inserisci almeno il titolo in italiano.');
    if (video.trim() && !info) return setErr('Il link video deve essere di YouTube o Vimeo.');
    const y = year.trim() ? Number(year) : null;
    if (y !== null && (!Number.isInteger(y) || y < 1900 || y > 2100)) return setErr('Anno non valido.');
    setStatus('Salvataggio…');
    try {
      let coverUrl = cover;
      if (!coverUrl && !images.length && info?.provider === 'vimeo') coverUrl = await fetchVimeoThumb(video.trim());
      const rec = {
        id,
        category: cat,
        title_it: titleIt.trim(),
        title_en: titleEn.trim(),
        description_it: descIt.trim(),
        description_en: descEn.trim(),
        year: y,
        video_url: video.trim() || null,
        cover_url: coverUrl,
        published,
        position: initial && initial.category === cat ? initial.position : positionFor(cat),
      };
      const w = await supabase!.from('works').upsert(rec);
      if (w.error) throw w.error;
      if (removed.current.length) {
        const ids = removed.current.map((r) => r.id);
        const d = await supabase!.from('work_images').delete().in('id', ids);
        if (d.error) throw d.error;
        const paths = removed.current.map((r) => r.path).filter((p): p is string => !!p);
        if (paths.length) await supabase!.storage.from(BUCKET).remove(paths);
        removed.current = [];
      }
      if (images.length) {
        const rows = images.map((im, i) => ({ id: im.id, work_id: id, url: im.url, path: im.path, size_bytes: im.size_bytes, position: i, width: im.width, height: im.height }));
        const u = await supabase!.from('work_images').upsert(rows);
        if (u.error) throw u.error;
      }
      saved.current = true;
      onSaved();
    } catch (e) {
      setErr(`Salvataggio non riuscito: ${(e as { message?: string }).message ?? e}`);
    } finally {
      setStatus('');
    }
  }

  const draft: Work = {
    id,
    category: cat,
    title_it: titleIt || '(senza titolo)',
    title_en: titleEn,
    description_it: descIt,
    description_en: descEn,
    year: year ? Number(year) : null,
    video_url: video.trim() || null,
    cover_url: cover,
    published,
    position: 0,
    images: images.map((i, n) => ({ ...i, position: n })),
  };

  return (
    <div className="adm-card form editor">
      <div className="editor-head">
        <h2 className="serif">{initial ? 'Modifica lavoro' : 'Nuovo lavoro'}</h2>
        <button className="btn-ghost" onClick={cancel}>
          Annulla
        </button>
      </div>

      <div className="grid2">
        <label>
          Categoria
          <select value={cat} onChange={(e) => setCat(e.target.value as Category)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CAT_LABEL[c]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Anno
          <input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
      </div>
      <div className="grid2">
        <label>
          Titolo (italiano) *
          <input value={titleIt} onChange={(e) => setTitleIt(e.target.value)} />
        </label>
        <label>
          Titolo (inglese)
          <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="Se vuoto: italiano" />
        </label>
      </div>
      <div className="grid2">
        <label>
          Descrizione (italiano)
          <textarea rows={4} value={descIt} onChange={(e) => setDescIt(e.target.value)} />
        </label>
        <label>
          Descrizione (inglese)
          <textarea rows={4} value={descEn} onChange={(e) => setDescEn(e.target.value)} placeholder="Se vuota: italiano" />
        </label>
      </div>

      <label>
        Link video (solo YouTube o Vimeo, facoltativo)
        <input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
        {video.trim() && <small className={info ? 'ok' : 'err'}>{info ? `Riconosciuto: ${info.provider === 'youtube' ? 'YouTube' : 'Vimeo'}` : 'Link non valido'}</small>}
      </label>

      <div>
        <div className="label">Immagini (trascina per riordinare · ★ = copertina)</div>
        <div
          className={`dz ${over ? 'over' : ''}`}
          onDragOver={(e) => {
            if (dragFrom.current === null) {
              e.preventDefault();
              setOver(true);
            }
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            setOver(false);
            if (dragFrom.current === null && e.dataTransfer.files.length) {
              e.preventDefault();
              addFiles(e.dataTransfer.files);
            }
          }}
        >
          <label className="dz-pick">
            Trascina qui le immagini oppure <u>scegli i file</u>
            <input type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && addFiles(e.target.files)} />
          </label>
          <small className="muted">Vengono ridimensionate nel browser (lato lungo 2400 px, WebP) prima del caricamento.</small>
        </div>
        {status && <p className="muted">{status}</p>}
        <ul className="thumbs">
          {images.map((im, i) => (
            <li
              key={im.id}
              draggable
              onDragStart={() => (dragFrom.current = i)}
              onDragEnd={() => (dragFrom.current = null)}
              onDragOver={(e) => dragFrom.current !== null && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom.current !== null) move(dragFrom.current, i);
                dragFrom.current = null;
              }}
            >
              <img src={im.url} alt="" />
              <div className="thumb-bar">
                <button type="button" onClick={() => move(i, i - 1)} aria-label="Sposta prima">‹</button>
                <button type="button" className={cover === im.url ? 'on' : ''} onClick={() => setCover(cover === im.url ? null : im.url)} aria-label="Copertina" title="Usa come copertina">★</button>
                <button type="button" onClick={() => move(i, i + 1)} aria-label="Sposta dopo">›</button>
                <button type="button" onClick={() => removeImage(im)} aria-label="Elimina">✕</button>
              </div>
              {im.size_bytes ? <span className="size">{formatBytes(im.size_bytes)}</span> : null}
            </li>
          ))}
        </ul>
      </div>

      <label className="switch">
        <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
        <span>{published ? 'Pubblicato (visibile sul sito)' : 'Bozza (non visibile sul sito)'}</span>
      </label>

      {err && <p className="err">{err}</p>}
      <div className="actions">
        <button className="btn-primary" onClick={save} disabled={!!status}>
          {status === 'Salvataggio…' ? 'Salvataggio…' : 'Salva'}
        </button>
        <button className="btn-ghost" type="button" onClick={() => setPreview(true)}>
          Anteprima
        </button>
      </div>

      {preview && <PreviewModal work={draft} onClose={() => setPreview(false)} />}
    </div>
  );
}

function PreviewModal({ work, onClose }: { work: Work; onClose: () => void }) {
  const { t } = useLang();
  return (
    <div className="modal" role="dialog" aria-modal="true">
      <div className="modal-bar">
        <strong>Anteprima</strong>
        <LangToggle />
        <button className="btn-ghost" onClick={onClose}>
          {t('back')}
        </button>
      </div>
      <div className="modal-body">
        <WorkScreen work={work} />
      </div>
    </div>
  );
}
