'use client';
import { useState } from 'react';
import { parseVideo } from '@/lib/video';
import { useLang } from '@/lib/i18n';

/** Miniatura con pulsante; il player (YouTube/Vimeo) si carica solo al clic. */
export default function VideoEmbed({ url, cover, title }: { url: string; cover: string | null; title: string }) {
  const { t } = useLang();
  const info = parseVideo(url);
  const [on, setOn] = useState(false);
  const [bad, setBad] = useState(false);
  if (!info) return null;
  const thumb = cover || info.thumb;
  return (
    <div className="video">
      {on ? (
        <iframe
          src={info.embed}
          title={title}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
        />
      ) : (
        <button className="video-thumb" onClick={() => setOn(true)} aria-label={`${t('play')}: ${title}`}>
          {thumb && !bad ? <img src={thumb} alt="" loading="lazy" onError={() => setBad(true)} /> : <span className="video-ph" />}
          <span className="play">
            <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </button>
      )}
    </div>
  );
}
