'use client';
import { useState } from 'react';
import { CATEGORIES, VOICES, type Category } from '@/config/theme';
import { BASE_PATH } from '@/config/site';
import { STORAGE_LIMIT_BYTES } from '@/lib/supabase';
import { formatBytes } from '@/lib/imageResize';
import { workCover, type Work } from '@/lib/data';
import { useStorageUsed } from './StorageMeter';

const CAT_LABEL: Record<Category, string> = { fotografia: 'Fotografia', cinema: 'Cinema', grafica: 'Grafica' };
const color = (c: Category) => VOICES.find((v) => v.id === c)!.color;

export const ago = (iso?: string) => {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'adesso';
  if (s < 3600) return `${Math.floor(s / 60)} min fa`;
  if (s < 86400) {
    const h = Math.floor(s / 3600);
    return h === 1 ? '1 ora fa' : `${h} ore fa`;
  }
  if (s < 86400 * 7) {
    const d = Math.floor(s / 86400);
    return d === 1 ? 'ieri' : `${d} giorni fa`;
  }
  return new Date(iso).toLocaleDateString('it-IT');
};

interface Props {
  works: Work[]; // gia' senza quelli nel cestino
  trashCount: number;
  refreshKey: number;
  onNew: () => void;
  onEdit: (w: Work) => void;
  onDuplicate: (w: Work) => void;
  onGo: (v: 'works' | 'about' | 'contacts' | 'trash') => void;
}

export default function Dashboard({ works, trashCount, refreshKey, onNew, onEdit, onDuplicate, onGo }: Props) {
  const used = useStorageUsed(refreshKey);
  const [copied, setCopied] = useState(false);
  const pub = works.filter((w) => w.published).length;
  const pct = used === null ? 0 : Math.min(1, used / STORAGE_LIMIT_BYTES);
  const recent = [...works].sort((a, b) => new Date(b.updated_at ?? b.created_at ?? 0).getTime() - new Date(a.updated_at ?? a.created_at ?? 0).getTime()).slice(0, 6);
  const max = Math.max(1, ...CATEGORIES.map((c) => works.filter((w) => w.category === c).length));
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${BASE_PATH}/`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };
  return (
    <div className="dash">
      <div className="dash-top">
        <div>
          <h2 className="serif">Buongiorno, Nikol</h2>
          <div className="muted">Ecco cosa succede nel tuo portfolio</div>
        </div>
        <button className="btn-primary" onClick={onNew}>
          + Nuovo lavoro
        </button>
      </div>

      <div className="stats">
        {[
          ['Lavori totali', works.length],
          ['Pubblicati', pub],
          ['Bozze', works.length - pub],
          ['Nel cestino', trashCount],
        ].map(([t, n]) => (
          <div className="card st" key={String(t)}>
            <span>{t}</span>
            <b className="serif">{n}</b>
          </div>
        ))}
      </div>

      <div className="dash-r2">
        <div className="card">
          <h3>Spazio usato</h3>
          <div className="donut">
            <svg width="120" height="120" viewBox="0 0 120 120" role="img" aria-label={`Spazio usato ${(pct * 100).toFixed(0)}%`}>
              <circle cx="60" cy="60" r="48" fill="none" stroke="rgba(239,224,194,.1)" strokeWidth="12" />
              <circle cx="60" cy="60" r="48" fill="none" stroke={pct > 0.85 ? '#ef4444' : pct > 0.65 ? '#f59e0b' : '#2dd4bf'} strokeWidth="12" strokeLinecap="round" strokeDasharray={`${301.6 * pct} 301.6`} transform="rotate(-90 60 60)" />
              <text x="60" y="58" textAnchor="middle" fontFamily="var(--serif)" fontWeight="700" fontSize="22" fill="#efe0c2">
                {(pct * 100).toFixed(0)}%
              </text>
              <text x="60" y="76" textAnchor="middle" fontSize="10" fill="#9a8f7c">
                di 1 GB
              </text>
            </svg>
            <div className="leg">
              <div>{used === null ? 'Calcolo…' : `${formatBytes(used)} usati`}</div>
              <div className="muted">{used === null ? '' : `${formatBytes(Math.max(0, STORAGE_LIMIT_BYTES - used))} liberi`}</div>
            </div>
          </div>
        </div>
        <div className="card bars">
          <h3>Lavori per categoria</h3>
          {CATEGORIES.map((c) => {
            const n = works.filter((w) => w.category === c).length;
            return (
              <div className="bw" key={c}>
                <div className="t">
                  <span>{CAT_LABEL[c]}</span>
                  <b>{n}</b>
                </div>
                <div className="tr">
                  <i style={{ width: `${(n / max) * 100}%`, background: color(c) }} />
                </div>
              </div>
            );
          })}
        </div>
        <div className="card">
          <h3>Azioni rapide</h3>
          <div className="qa">
            <button className="btn-ghost" onClick={onNew}>
              ＋ Nuovo lavoro
            </button>
            <button className="btn-ghost" onClick={() => onGo('about')}>
              ✎ Modifica «Chi sono»
            </button>
            <button className="btn-ghost" onClick={() => onGo('contacts')}>
              ✉ Modifica i contatti
            </button>
            <button className="btn-ghost" onClick={copy}>
              {copied ? '✓ Link copiato' : '⧉ Copia il link del sito'}
            </button>
          </div>
        </div>
      </div>

      <div className="card list">
        <div className="list-h">
          <h3>Ultime modifiche</h3>
          <button className="link" onClick={() => onGo('works')}>
            Vedi tutti ›
          </button>
        </div>
        {recent.length === 0 && <p className="muted">Ancora nessun lavoro. Premi «Nuovo lavoro» per iniziare.</p>}
        {recent.map((w) => {
          const cv = workCover(w);
          return (
            <div className="rrow" key={w.id}>
              <div className="th">{cv ? <img src={cv} alt="" /> : <span>{w.video_url ? '▶' : '—'}</span>}</div>
              <b className="tt">{w.title_it}</b>
              <span className="chip2" style={{ background: `${color(w.category)}22`, color: color(w.category) }}>
                {CAT_LABEL[w.category]}
              </span>
              <span className={w.published ? 'pill ok' : 'pill'}>{w.published ? 'Pubblicato' : 'Bozza'}</span>
              <span className="muted ago">{ago(w.updated_at ?? w.created_at)}</span>
              <div className="acts">
                <button className="icon-btn" onClick={() => onDuplicate(w)} aria-label="Duplica" title="Duplica">
                  ⧉
                </button>
                <button className="icon-btn" onClick={() => onEdit(w)} aria-label="Modifica" title="Modifica">
                  ✎
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
