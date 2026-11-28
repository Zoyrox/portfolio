'use client';
import { useRef, useState } from 'react';
import { CATEGORIES, VOICES, type Category } from '@/config/theme';
import { supabase } from '@/lib/supabase';
import { workCover, type Work } from '@/lib/data';

const CAT_LABEL: Record<Category, string> = { fotografia: 'Fotografia', cinema: 'Cinema', grafica: 'Grafica' };

interface Props {
  works: Work[]; // senza quelli nel cestino
  onNew: (c: Category) => void;
  onEdit: (w: Work) => void;
  onDuplicate: (w: Work) => void;
  onTrash: (w: Work) => void;
  onChanged: () => void;
}

export default function WorkList({ works, onNew, onEdit, onDuplicate, onTrash, onChanged }: Props) {
  const [cat, setCat] = useState<Category>('fotografia');
  const [err, setErr] = useState('');
  const [local, setLocal] = useState<Work[] | null>(null);
  const dragFrom = useRef<number | null>(null);

  const list = (local ?? works).filter((w) => w.category === cat).sort((a, b) => a.position - b.position);

  const persistOrder = async (next: Work[]) => {
    setLocal(works.map((w) => ({ ...w, position: next.find((n) => n.id === w.id)?.position ?? w.position })));
    const res = await Promise.all(next.map((w) => supabase!.from('works').update({ position: w.position }).eq('id', w.id)));
    const bad = res.find((r) => r.error);
    if (bad?.error) setErr(bad.error.message);
    setLocal(null);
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
    onChanged();
  };

  return (
    <div>
      <div className="list-head">
        <div className="chips-row" role="tablist">
          {CATEGORIES.map((c) => (
            <button key={c} className={c === cat ? 'chip on' : 'chip'} style={{ ['--c' as string]: VOICES.find((v) => v.id === c)!.color }} onClick={() => setCat(c)}>
              {CAT_LABEL[c]} <span>{works.filter((w) => w.category === c).length}</span>
            </button>
          ))}
        </div>
        <button className="btn-primary" onClick={() => onNew(cat)}>
          + Nuovo lavoro
        </button>
      </div>
      {err && <p className="err">{err}</p>}
      {list.length === 0 && <p className="muted">Nessun lavoro in questa categoria. Premi «Nuovo lavoro» per iniziare.</p>}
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
              <span className="grip" aria-hidden="true">
                ⋮⋮
              </span>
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
                <button className="icon-btn" onClick={() => reorder(i, i - 1)} disabled={i === 0} aria-label="Su">
                  ↑
                </button>
                <button className="icon-btn" onClick={() => reorder(i, i + 1)} disabled={i === list.length - 1} aria-label="Giù">
                  ↓
                </button>
                <button className="icon-btn" onClick={() => onEdit(w)} aria-label="Modifica" title="Modifica">
                  ✎
                </button>
                <button className="icon-btn" onClick={() => onDuplicate(w)} aria-label="Duplica" title="Duplica">
                  ⧉
                </button>
                <button className="icon-btn danger" onClick={() => onTrash(w)} aria-label="Sposta nel cestino" title="Sposta nel cestino">
                  🗑
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
