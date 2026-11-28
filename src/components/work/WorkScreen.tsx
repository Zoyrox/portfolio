'use client';
import { useRef, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { workCover, workDescription, workTitle, type Work } from '@/lib/data';
import VideoEmbed from './VideoEmbed';

/** Una schermata a tutto schermo per lavoro: media (scorrimento orizzontale se piu' immagini) + testi. */
export default function WorkScreen({ work }: { work: Work }) {
  const { lang, t } = useLang();
  const title = workTitle(work, lang);
  const desc = workDescription(work, lang);
  const imgs = [...work.images].sort((a, b) => a.position - b.position);
  const hasVideo = !!work.video_url;
  const slides = (hasVideo ? 1 : 0) + imgs.length;
  const [cur, setCur] = useState(0);
  const sc = useRef<HTMLDivElement>(null);

  const onScroll = () => {
    const el = sc.current;
    if (!el) return;
    setCur(Math.round(el.scrollLeft / el.clientWidth));
  };
  const goTo = (i: number) => sc.current?.scrollTo({ left: i * (sc.current?.clientWidth ?? 0), behavior: 'smooth' });

  return (
    <section className="work" data-work={work.id}>
      <div className="work-media">
        <div className="slides" ref={sc} onScroll={onScroll}>
          {hasVideo && (
            <div className="slide">
              <VideoEmbed url={work.video_url!} cover={workCover(work)} title={title} />
            </div>
          )}
          {imgs.map((im, i) => (
            <div className="slide" key={im.id}>
              {/* mai ritagliata: object-fit: contain */}
              <img src={im.url} alt={`${title} — ${t('image')} ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} draggable={false} />
            </div>
          ))}
          {slides === 0 && <div className="slide"><span className="video-ph" /></div>}
        </div>
        {slides > 1 && (
          <>
            <div className="dots" role="tablist">
              {Array.from({ length: slides }, (_, i) => (
                <button key={i} className={i === cur ? 'on' : ''} onClick={() => goTo(i)} aria-label={`${t('image')} ${i + 1} ${t('of')} ${slides}`} />
              ))}
            </div>
            {cur > 0 && (
              <button className="arrow l" onClick={() => goTo(cur - 1)} aria-label="‹">
                ‹
              </button>
            )}
            {cur < slides - 1 && (
              <button className="arrow r" onClick={() => goTo(cur + 1)} aria-label="›">
                ›
              </button>
            )}
          </>
        )}
      </div>
      <div className="work-info">
        <div className="meta">
          {work.year ? <span className="year">{work.year}</span> : null}
        </div>
        <h2 className="serif">{title}</h2>
        {desc && <p>{desc}</p>}
      </div>
    </section>
  );
}
