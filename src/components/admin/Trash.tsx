'use client';
import { useState } from 'react';
import { workCover, type Work } from '@/lib/data';
import { purgeWork, restoreWork } from './adminApi';
import { ago } from './Dashboard';

/** Cestino: i lavori eliminati si possono ripristinare o cancellare per sempre (con i loro file). */
export default function Trash({ works, onChanged }: { works: Work[]; onChanged: () => void }) {
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const run = async (id: string, fn: () => Promise<void>) => {
    setBusy(id);
    setErr('');
    try {
      await fn();
      onChanged();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy('');
    }
  };
  return (
    <div className="card">
      <h2 className="serif">Cestino</h2>
      <p className="muted">I lavori eliminati restano qui finché non li cancelli per sempre. Non sono visibili sul sito.</p>
      {err && <p className="err">{err}</p>}
      {works.length === 0 && <p className="muted">Il cestino è vuoto.</p>}
      <ul className="rows">
        {works.map((w) => {
          const cv = workCover(w);
          return (
            <li key={w.id} className="row trow">
              <div className="rthumb">{cv ? <img src={cv} alt="" /> : <span>—</span>}</div>
              <div className="rmain">
                <strong>{w.title_it}</strong>
                <small className="muted">
                  Eliminato {ago(w.deleted_at ?? undefined)} · {w.images.length} immagini
                </small>
              </div>
              <div className="trow-btns">
                <button className="btn-ghost" disabled={busy === w.id} onClick={() => run(w.id, () => restoreWork(w.id))}>
                  Ripristina
                </button>
                <button
                  className="btn-ghost danger"
                  disabled={busy === w.id}
                  onClick={() => {
                    if (confirm(`Eliminare per sempre «${w.title_it}» e le sue immagini? Non si può annullare.`)) run(w.id, () => purgeWork(w));
                  }}
                >
                  Elimina per sempre
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
