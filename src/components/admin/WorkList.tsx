'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CATEGORIES, type Category } from '@/config/theme';
import { supabase, BUCKET } from '@/lib/supabase';
import { fetchAllWorks, workCover, type Work } from '@/lib/data';
import WorkEditor from './WorkEditor';

const CAT_LABEL: Record<Category, string> = { fotografia: 'Fotografia', cinema: 'Cinema', grafica: 'Grafica' };

export default function WorkList({ onChanged }: { onChanged: () => void }) {
  const [works, setWorks] = useState<Work[] | null>(null);
  const [cat, setCat] = useState<Category>('fotografia');
  const [editing, setEditing] = useState<Work | 'new' | null>(null);
  const [err, setErr] = useState('');
  const dragFrom = useRef<number | null>(null);

  const load = useCallback(async () => {
    try {
      setWorks(await fetchAllWorks());
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  if (editing) {
    return (
      <WorkEditor
        initial={editing === 'new' ? null : editing}
        defaultCategory={cat}
        positionFor={(c) => (works ?? []).filter((w) => w.category === c).reduce((m, w) => Math.max(m, w.position + 1), 0)}
        onClose={() => setEditing(null)}
        onSaved={() => {
          setEditing(null);
          load();
          onChanged();
        }}
      />
    );
  }
  if (!works) return <p className="muted">{err || 'Caricamento…'}</p>;

  const list = works.filter((w) => w.category === cat).sort((a, b) => a.position - b.position);

  const persistOrder = async (next: Work[]) => {
    setWorks((cur) => (cur ?? []).map((w) => ({ ...w, position: next.find((n) => n.id === w.id)?.position ?? w.position })));
    const changed = next.filter((n, i) => list[i]?.id !== n.id || list.find((l) => l.id === n.id)?.position !== i);
    const res = await Promise.all(changed.map((w) => supabase!.from('works').update({ position: w.position }).eq('id', w.id)));
    const bad = res.find((r) => r.error);
    if (bad?.error) setErr(bad.error.message);
    onChanged();
  };

  const reorder = (from: number, to: number) => {
    if (to < 0 || to >= list.length || from === to) return;
    const a = [...list];
    const [x] = a.splice(from, 1);
    a.splice(to, 0, x);
    persistOrder(a.map((w, i) => ({ ...w, position: i })));
  };

  const togglePublish = async (w: Work) => {
    const { error } = await supabase!.from('works').update({ published: !w.published }).eq('id', w.id);
    if (error) return setErr(error.message);
    await load();
    onChanged();
  };

  const remove = async (w: Work) => {
    if (!confirm(`Eliminare definitivamente "${w.title_it}" e le sue immagini?`)) return;
    const paths = w.images.map((i) => i.path).filter((p): p is string => !!p);
    if (paths.length) await supabase!.storage.from(BUCKET).remove(paths);
    const { error } = await supabase!.from('works').delete().eq('id', w.id);
    if (error) return setErr(error.message);
    await load();
    onChanged();
  };

  return (
    <div>
      <div className="list-head">
        <div className="chips-row" role="tablist">
          {CATEGORIES.map((c) => (
            <button key={c} className={c === cat ? 'chip on' : 'chip'} onClick={() => setCat(c)}>
              {CAT_LABEL[c]} <span>{works.filter((w) => w.category === c).length}</span>
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={() => setEditing('new')}>
          + Nuovo lavoro
        </button>
      </div>
      {err && <p className="err">{err}</p>}
      {list.length === 0 && <p className="muted">Nessun lavoro in questa categoria. Premi &quot;Nuovo lavoro&quot; per iniziare.</p>}
      <ul className="rows">
        {list.map((w, i) => {
          const cover = workCover(w);
          return (
            <li
              key={w.id}
              className="row"
              draggable
              onDragStart={() => (dragFrom.current = i)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragFrom.current !== null) reorder(dragFrom.current, i);
                dragFrom.current = null;
              }}
            >
              <span className="grip" aria-hidden="true">⋮⋮</span>
              <div className="rthumb">{cover ? <img src={cover} alt="" /> : <span>{w.video_url ? '▶' : '—'}</span>}</div>
              <div className="rmain">
                <strong>{w.title_it}</strong>
                <small className="muted">
                  {w.year ?? ''} · {w.images.length} immagini{w.video_url ? ' · video' : ''}
                </small>
              </div>
              <button className={w.published ? 'pill ok' : 'pill'} onClick={() => togglePublish(w)} title="Pubblica / porta in bozza">
                {w.published ? 'Pubblicato' : 'Bozza'}
              </button>
              <div className="rbtns">
                <button className="icon-btn" onClick={() => reorder(i, i - 1)} disabled={i === 0} aria-label="Su">↑</button>
                <button className="icon-btn" onClick={() => reorder(i, i + 1)} disabled={i === list.length - 1} aria-label="Giù">↓</button>
                <button className="icon-btn" onClick={() => setEditing(w)} aria-label="Modifica">✎</button>
                <button className="icon-btn danger" onClick={() => remove(w)} aria-label="Elimina">🗑</button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
