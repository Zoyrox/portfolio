'use client';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, VOICES, type Category } from '@/config/theme';
import { supabase, BUCKET, publicUrl } from '@/lib/supabase';
import { resizeToWebp, formatBytes } from '@/lib/imageResize';
import { parseVideo, fetchVimeoThumb } from '@/lib/video';
import type { Work, WorkImage } from '@/lib/data';
import { uploadWithProgress } from './adminApi';
import Preview from './Preview';

type Img = WorkImage & { fresh?: boolean };
type QItem = { id: string; name: string; progress: number; status: 'prep' | 'up' | 'error'; preview?: string; error?: string };
interface Draft {
  cat: Category;
  titleIt: string;
  titleEn: string;
  descIt: string;
  descEn: string;
  year: string;
  video: string;
  published: boolean;
  cover: string | null;
  images: Img[];
  savedAt: number;
}

const CAT_LABEL: Record<Category, string> = { fotografia: 'Fotografia', cinema: 'Cinema', grafica: 'Grafica' };
const CAT_ICON: Record<Category, string> = { fotografia: '◉', cinema: '▶', grafica: '✒' };
const DRAFT_KEY = (id: string) => `portfolio:draft:${id}`;
const CONCURRENCY = 3;

interface Props {
  initial: Work | null;
  defaultCategory: Category;
  positionFor: (c: Category) => number;
  onClose: () => void;
  onSaved: () => void;
}

/** Animazione FLIP: quando l'ordine cambia, i riquadri scivolano al nuovo posto. */
function useFlip(ref: React.RefObject<HTMLElement | null>, key: string) {
  const rects = useRef(new Map<string, DOMRect>());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    [...el.children].forEach((node) => {
      const k = node as HTMLElement;
      const id = k.dataset.id;
      if (!id) return;
      const now = k.getBoundingClientRect();
      const prev = rects.current.get(id);
      if (prev && (Math.abs(prev.left - now.left) > 1 || Math.abs(prev.top - now.top) > 1)) {
        k.animate([{ transform: `translate(${prev.left - now.left}px, ${prev.top - now.top}px)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.9,.2,1)' });
      }
      rects.current.set(id, now);
    });
  }, [ref, key]);
}

/** Forma confrontabile di una bozza (senza data e senza il flag interno "fresh"). */
const norm = (d: Draft) => JSON.stringify({ ...d, savedAt: 0, images: d.images.map((i) => ({ ...i, fresh: undefined })) });
const hhmm = (d = new Date()) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });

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
  const [queue, setQueue] = useState<QItem[]>([]);
  const [lt, setLt] = useState<'it' | 'en'>('it');
  const [err, setErr] = useState('');
  const [status, setStatus] = useState<{ kind: 'idle' | 'dirty' | 'saving' | 'saved' | 'error'; at?: string; msg?: string }>({ kind: 'idle' });
  const [showPrev, setShowPrev] = useState(false);
  const [over, setOver] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const removed = useRef<Img[]>([]);
  const inDb = useRef(!!initial);
  const savedOnce = useRef(false);
  const dragId = useRef<string | null>(null);
  const grid = useRef<HTMLUListElement>(null);
  const publishedInDb = useRef(initial?.published ?? false);

  const info = parseVideo(video);

  const snapshot = useCallback(
    (): Draft => ({ cat, titleIt, titleEn, descIt, descEn, year, video, published, cover, images, savedAt: Date.now() }),
    [cat, titleIt, titleEn, descIt, descEn, year, video, published, cover, images],
  );
  const snapJson = useMemo(() => norm(snapshot()), [snapshot]);
  const baseline = useRef(snapJson);
  const ready = useRef(false);

  // bozza locale salvata in precedenza (per lavori esistenti)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY(id));
      if (raw) {
        const d = JSON.parse(raw) as Draft;
        const upd = initial?.updated_at ? new Date(initial.updated_at).getTime() : 0;
        if (d.savedAt > upd && norm(d) !== baseline.current) setDraft(d);
      }
    } catch {}
    ready.current = true;
  }, [id, initial?.updated_at]);

  const restoreDraft = () => {
    if (!draft) return;
    setCat(draft.cat);
    setTitleIt(draft.titleIt);
    setTitleEn(draft.titleEn);
    setDescIt(draft.descIt);
    setDescEn(draft.descEn);
    setYear(draft.year);
    setVideo(draft.video);
    setPublished(draft.published);
    setCover(draft.cover);
    setImages(draft.images);
    setDraft(null);
  };
  const discardDraft = () => {
    try {
      localStorage.removeItem(DRAFT_KEY(id));
    } catch {}
    setDraft(null);
  };

  // salvataggio automatico locale (sempre) mentre scrivi
  useEffect(() => {
    if (!ready.current || snapJson === baseline.current) return;
    setStatus((s) => (s.kind === 'saving' ? s : { kind: 'dirty' }));
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY(id), JSON.stringify(snapshot()));
      } catch {}
    }, 800);
    return () => clearTimeout(t);
  }, [snapJson, id, snapshot]);

  /** Salva su Supabase. final=true: salvataggio esplicito (elimina i file rimossi e chiude). */
  const persist = useCallback(
    async (final: boolean): Promise<boolean> => {
      const sb = supabase;
      if (!sb) return false;
      setErr('');
      if (!titleIt.trim()) {
        if (final) setErr('Inserisci almeno il titolo in italiano.');
        return false;
      }
      if (video.trim() && !info) {
        if (final) setErr('Il link video deve essere di YouTube o Vimeo.');
        return false;
      }
      const y = year.trim() ? Number(year) : null;
      if (y !== null && (!Number.isInteger(y) || y < 1900 || y > 2100)) {
        if (final) setErr('Anno non valido.');
        return false;
      }
      setStatus({ kind: 'saving' });
      try {
        let coverUrl = cover;
        if (final && !coverUrl && !images.length && info?.provider === 'vimeo') coverUrl = await fetchVimeoThumb(video.trim());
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
          position: initial && initial.category === cat ? initial.position : inDb.current && !initial ? undefined : positionFor(cat),
        };
        const w = await sb.from('works').upsert(rec);
        if (w.error) throw w.error;
        inDb.current = true;
        if (final && removed.current.length) {
          const ids = removed.current.map((r) => r.id);
          const d = await sb.from('work_images').delete().in('id', ids);
          if (d.error) throw d.error;
          const paths = removed.current.map((r) => r.path).filter((p): p is string => !!p);
          if (paths.length) await sb.storage.from(BUCKET).remove(paths);
          removed.current = [];
        }
        if (images.length) {
          const rows = images.map((im, i) => ({ id: im.id, work_id: id, url: im.url, path: im.path, size_bytes: im.size_bytes, position: i, width: im.width, height: im.height }));
          const u = await sb.from('work_images').upsert(rows);
          if (u.error) throw u.error;
        }
        setImages((cur) => cur.map((i) => ({ ...i, fresh: false })));
        baseline.current = snapJson;
        savedOnce.current = true;
        publishedInDb.current = published;
        try {
          localStorage.removeItem(DRAFT_KEY(id));
        } catch {}
        setStatus({ kind: 'saved', at: hhmm() });
        return true;
      } catch (e) {
        const m = (e as { message?: string }).message ?? String(e);
        setStatus({ kind: 'error', msg: m });
        if (final) setErr(`Salvataggio non riuscito: ${m}`);
        return false;
      }
    },
    [titleIt, video, info, year, cover, images, id, cat, descIt, descEn, titleEn, published, initial, positionFor, snapJson],
  );

  // salvataggio automatico su Supabase: solo se il lavoro non e' pubblicato (non tocca mai il sito dal vivo)
  useEffect(() => {
    if (!ready.current || snapJson === baseline.current) return;
    if (published || publishedInDb.current || !titleIt.trim() || queue.length) return;
    const t = setTimeout(() => {
      void persist(false);
    }, 4000);
    return () => clearTimeout(t);
  }, [snapJson, published, titleIt, queue.length, persist]);

  // ---------------- caricamento immagini ----------------
  const patchQ = (qid: string, p: Partial<QItem>) => setQueue((q) => q.map((x) => (x.id === qid ? { ...x, ...p } : x)));

  const processFile = async (file: File, q: QItem) => {
    try {
      const r = await resizeToWebp(file);
      const path = `works/${id}/${crypto.randomUUID()}.webp`;
      patchQ(q.id, { status: 'up', progress: 0.02, preview: URL.createObjectURL(r.blob) });
      await uploadWithProgress(path, r.blob, (p) => patchQ(q.id, { progress: p }));
      setImages((cur) => [...cur, { id: crypto.randomUUID(), url: publicUrl(path), path, size_bytes: r.blob.size, position: cur.length, width: r.width, height: r.height, fresh: true }]);
      setQueue((cur) => {
        const it = cur.find((x) => x.id === q.id);
        if (it?.preview) URL.revokeObjectURL(it.preview);
        return cur.filter((x) => x.id !== q.id);
      });
    } catch (e) {
      patchQ(q.id, { status: 'error', error: (e as Error).message });
    }
  };

  const addFiles = (list: FileList | File[]) => {
    const files = Array.from(list).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return setErr('Seleziona file immagine (JPG, PNG, WebP).');
    setErr('');
    const items = files.map((f) => ({ file: f, q: { id: crypto.randomUUID(), name: f.name, progress: 0, status: 'prep' as const } }));
    setQueue((cur) => [...cur, ...items.map((i) => i.q)]);
    let next = 0;
    const worker = async () => {
      while (next < items.length) {
        const it = items[next++];
        await processFile(it.file, it.q);
      }
    };
    void Promise.all(Array.from({ length: Math.min(CONCURRENCY, items.length) }, worker));
  };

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
  // riordino in tempo reale mentre trascini
  const dragOverTile = (overId: string) => {
    const from = dragId.current;
    if (!from || from === overId) return;
    setImages((cur) => {
      const a = cur.findIndex((i) => i.id === from);
      const b = cur.findIndex((i) => i.id === overId);
      if (a < 0 || b < 0) return cur;
      const n = [...cur];
      const [x] = n.splice(a, 1);
      n.splice(b, 0, x);
      return n;
    });
  };
  useFlip(grid, images.map((i) => i.id).join(',') + '|' + queue.length);

  async function cancel() {
    // elimina i file caricati ma mai salvati
    const orphans = images.filter((i) => i.fresh && i.path).map((i) => i.path!);
    if (orphans.length && !savedOnce.current) await supabase!.storage.from(BUCKET).remove(orphans);
    onClose();
  }

  async function saveAndClose() {
    if (await persist(true)) onSaved();
  }

  const draftWork: Work = {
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

  const stText =
    status.kind === 'saving'
      ? 'Salvataggio…'
      : status.kind === 'saved'
        ? `Salvato · ${status.at}`
        : status.kind === 'error'
          ? `Non salvato: ${status.msg}`
          : status.kind === 'dirty'
            ? published || publishedInDb.current
              ? 'Modifiche non salvate (copia locale al sicuro)'
              : 'Modifiche non salvate · salvataggio automatico tra poco…'
            : inDb.current
              ? 'Nessuna modifica'
              : 'Nuovo lavoro';

  return (
    <div className="ed2">
      <div className="ed2-main">
        <div className="ed-head">
          <div>
            <div className="bc">
              Lavori / {CAT_LABEL[cat]} / <b>{titleIt || 'Nuovo lavoro'}</b>
            </div>
            <h2 className="serif">{initial ? 'Modifica lavoro' : 'Nuovo lavoro'}</h2>
          </div>
          <div className={`save ${status.kind}`}>
            <i /> {stText}
          </div>
          <div className="ed-btns">
            <button className="btn-ghost ed-prev-btn" onClick={() => setShowPrev(true)}>
              👁 Anteprima
            </button>
            <button className="btn-ghost" onClick={cancel}>
              Annulla
            </button>
            <button className="btn-primary" onClick={saveAndClose} disabled={status.kind === 'saving' || queue.length > 0}>
              {published ? 'Salva e pubblica' : 'Salva bozza'}
            </button>
          </div>
        </div>

        {draft && (
          <div className="banner">
            <span>
              Hai modifiche non salvate di {new Date(draft.savedAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}.
            </span>
            <button className="btn-ghost" onClick={restoreDraft}>
              Ripristina
            </button>
            <button className="btn-ghost" onClick={discardDraft}>
              Scarta
            </button>
          </div>
        )}

        <div className="seg">
          {CATEGORIES.map((c) => (
            <button key={c} type="button" className={c === cat ? 'on' : ''} style={{ ['--c' as string]: VOICES.find((v) => v.id === c)!.color }} onClick={() => setCat(c)}>
              {CAT_ICON[c]} {CAT_LABEL[c]}
            </button>
          ))}
        </div>

        <div className="grid2">
          <label className="fld">
            <small>
              TITOLO ·{' '}
              <span className="tabs">
                <b className={lt === 'it' ? 'on' : ''} onClick={() => setLt('it')}>
                  IT
                </b>
                <b className={lt === 'en' ? 'on' : ''} onClick={() => setLt('en')}>
                  EN
                </b>
              </span>
            </small>
            {lt === 'it' ? <input value={titleIt} onChange={(e) => setTitleIt(e.target.value)} placeholder="Titolo in italiano *" /> : <input value={titleEn} onChange={(e) => setTitleEn(e.target.value)} placeholder="Titolo in inglese (se vuoto: italiano)" />}
          </label>
          <label className="fld">
            <small>ANNO</small>
            <input inputMode="numeric" value={year} onChange={(e) => setYear(e.target.value)} />
          </label>
        </div>
        <label className="fld">
          <small>DESCRIZIONE ({lt.toUpperCase()})</small>
          {lt === 'it' ? <textarea rows={4} value={descIt} onChange={(e) => setDescIt(e.target.value)} /> : <textarea rows={4} value={descEn} onChange={(e) => setDescEn(e.target.value)} placeholder="Se vuota: italiano" />}
        </label>

        <label className="fld vid">
          <small>LINK VIDEO · solo YouTube o Vimeo (facoltativo)</small>
          <div className="vid-row">
            {info?.thumb && <img src={info.thumb} alt="" />}
            <input value={video} onChange={(e) => setVideo(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
            {video.trim() && <span className={info ? 'chip ok' : 'chip bad'}>{info ? (info.provider === 'youtube' ? 'YouTube ✓' : 'Vimeo ✓') : 'Link non valido'}</span>}
          </div>
        </label>

        <div>
          <div className="label">
            Immagini · {images.length}
            {queue.length ? ` (+${queue.length} in caricamento)` : ''} · trascina per riordinare · ★ copertina
          </div>
          <ul className="thumbs" ref={grid}>
            {images.map((im, i) => (
              <li
                key={im.id}
                data-id={im.id}
                draggable
                onDragStart={(e) => {
                  dragId.current = im.id;
                  e.dataTransfer.effectAllowed = 'move';
                }}
                onDragEnd={() => (dragId.current = null)}
                onDragEnter={() => dragOverTile(im.id)}
                onDragOver={(e) => dragId.current && e.preventDefault()}
                onDrop={(e) => e.preventDefault()}
              >
                <img src={im.url} alt="" draggable={false} />
                <span className="num">{i + 1}</span>
                {(cover === im.url || (!cover && i === 0)) && <span className="star">★</span>}
                <div className="thumb-bar">
                  <button type="button" onClick={() => move(i, i - 1)} aria-label="Sposta prima">
                    ‹
                  </button>
                  <button type="button" className={cover === im.url ? 'on' : ''} onClick={() => setCover(cover === im.url ? null : im.url)} aria-label="Copertina" title="Usa come copertina">
                    ★
                  </button>
                  <button type="button" onClick={() => move(i, i + 1)} aria-label="Sposta dopo">
                    ›
                  </button>
                  <button type="button" onClick={() => removeImage(im)} aria-label="Elimina">
                    ✕
                  </button>
                </div>
                {im.size_bytes ? <span className="size">{formatBytes(im.size_bytes)}</span> : null}
              </li>
            ))}
            {queue.map((q) => (
              <li key={q.id} data-id={q.id} className={`up ${q.status}`}>
                {q.preview && <img src={q.preview} alt="" />}
                <div className="up-bar">
                  {q.status === 'error' ? (
                    <>
                      <span className="err" title={q.error}>
                        Errore
                      </span>
                      <button type="button" className="icon-btn" onClick={() => setQueue((c) => c.filter((x) => x.id !== q.id))} aria-label="Chiudi">
                        ✕
                      </button>
                    </>
                  ) : (
                    <>
                      <span>{q.status === 'prep' ? 'Preparo…' : `${Math.round(q.progress * 100)}%`}</span>
                      <i style={{ width: `${Math.max(4, q.progress * 100)}%` }} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <div
            className={`dz ${over ? 'over' : ''}`}
            onDragOver={(e) => {
              if (!dragId.current) {
                e.preventDefault();
                setOver(true);
              }
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => {
              setOver(false);
              if (!dragId.current && e.dataTransfer.files.length) {
                e.preventDefault();
                addFiles(e.dataTransfer.files);
              }
            }}
          >
            <label className="dz-pick">
              Trascina qui le immagini (anche più insieme) oppure <u>scegli i file</u>
              <input type="file" accept="image/*" multiple hidden onChange={(e) => e.target.files && (addFiles(e.target.files), (e.target.value = ''))} />
            </label>
            <small className="muted">Vengono ridimensionate nel browser (lato lungo 2400 px, WebP) e caricate 3 alla volta.</small>
          </div>
        </div>

        <label className="switch">
          <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
          <span>{published ? 'Pubblicato (visibile sul sito)' : 'Bozza (non visibile sul sito)'}</span>
        </label>
        {err && <p className="err">{err}</p>}
      </div>

      <aside className="ed2-prev">
        <Preview work={draftWork} />
      </aside>

      {showPrev && (
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-bar">
            <strong>Anteprima</strong>
            <button className="btn-ghost" onClick={() => setShowPrev(false)}>
              Chiudi
            </button>
          </div>
          <div className="modal-body">
            <Preview work={draftWork} />
          </div>
        </div>
      )}
    </div>
  );
}
