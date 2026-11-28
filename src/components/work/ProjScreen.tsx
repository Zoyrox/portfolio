'use client';
import { useState } from 'react';
import { parseVideo } from '@/lib/video';
import { useLang } from '@/lib/i18n';

/** Schermo da proiezione: miniatura, tasto play con anello da pellicola; il player parte solo al clic. */
export default function ProjScreen({ url, cover, title }: { url: string; cover: string | null; title: string }) {
  const { t } = useLang();
  const info = parseVideo(url);
  const [on, setOn] = useState(false);
  const [bad, setBad] = useState(false);
  if (!info) return null;
  const thumb = cover || info.thumb;
  return (
    <div className="wv-proj">
      {on ? (
        <iframe
          src={info.embed}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button className="wv-proj-btn" onClick={() => setOn(true)} aria-label={`${t('play')}: ${title}`} data-ui>
          {thumb && !bad ? <img src={thumb} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="wv-proj-ph" />}
          <span className="wv-leader" />
          <span className="wv-play">
            <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
          <span className="wv-prov">▶ {info.provider === 'youtube' ? 'YouTube' : 'Vimeo'}</span>
        </button>
      )}
    </div>
  );
}
