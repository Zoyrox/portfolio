'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useLang } from '@/lib/i18n';
import { workCover, workDescription, workTitle, type Work } from '@/lib/data';
import { parseVideo } from '@/lib/video';
import { prefersReducedMotion } from '@/lib/quality';
import ProjScreen from './ProjScreen';

export type ViewAnim = 'first' | 'enter-next' | 'enter-prev' | 'leave-next' | 'leave-prev' | 'none';

interface Props {
  work: Work;
  index: number;
  total: number;
  anim: ViewAnim;
  /** per l'animazione "first": parte solo quando true */
  play: boolean;
  onLeft?: () => void;
}

/** Un lavoro in primo piano: stampa (o schermo da proiezione) + testi. Mai ritagliato. */
export default function WorkView({ work, index, total, anim, play, onLeft }: Props) {
  const { lang, t } = useLang();
  const title = workTitle(work, lang);
  const desc = workDescription(work, lang);
  const imgs = [...work.images].sort((a, b) => a.position - b.position);
  const hasVideo = !!parseVideo(work.video_url);
  const slidesN = (hasVideo ? 1 : 0) + imgs.length;
  const [cur, setCur] = useState(0);
  const sc = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);
  const hidden = anim === 'first' && !play;

  useLayoutEffect(() => {
    const m = media.current;
    const inf = info.current;
    if (!m || !inf) return;
    const kids = inf.children;
    const reduced = prefersReducedMotion();
    const done = anim.startsWith('leave') ? onLeft : undefined;
    gsap.killTweensOf([m, inf, kids]);
    const base = { transformPerspective: 1600, rotationY: 4, rotation: -0.5 };
    if (anim === 'first' && !play) {
      gsap.set(m, { opacity: 0, ...base });
      gsap.set(kids, { opacity: 0 });
      return;
    }
    if (reduced) {
      gsap.set(m, { opacity: anim.startsWith('leave') ? 0 : 1, scale: 1, y: 0, filter: 'none', ...base });
      gsap.set(kids, { opacity: anim.startsWith('leave') ? 0 : 1, y: 0 });
      done?.();
      return;
    }
    const ctx = gsap.context(() => {
      switch (anim) {
        case 'first':
          gsap.fromTo(m, { opacity: 0, scale: 0.58, y: 22, filter: 'blur(10px)', ...base, rotationY: 14, rotation: -5 }, { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', ...base, duration: 1.15, ease: 'power3.out', delay: 0.1 });
          gsap.fromTo(kids, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.75, stagger: 0.09, ease: 'power3.out', delay: 0.55 });
          break;
        case 'enter-next':
        case 'enter-prev': {
          const d = anim === 'enter-next' ? 1 : -1;
          gsap.fromTo(m, { opacity: 0, y: `${14 * d}vh`, scale: 0.94, filter: 'blur(8px)', ...base, rotationY: 12 }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', ...base, duration: 0.95, ease: 'power3.out', delay: 0.18 });
          gsap.fromTo(kids, { opacity: 0, y: 22 * d }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out', delay: 0.42 });
          break;
        }
        case 'leave-next':
        case 'leave-prev': {
          const d = anim === 'leave-next' ? -1 : 1;
          gsap.to(m, { opacity: 0, y: `${12 * d}vh`, scale: 0.95, filter: 'blur(6px)', duration: 0.6, ease: 'power2.in', onComplete: done });
          gsap.to(kids, { opacity: 0, y: 18 * d, duration: 0.4, stagger: 0.04, ease: 'power2.in' });
          break;
        }
        default:
          gsap.set(m, { opacity: 1, ...base });
          gsap.set(kids, { opacity: 1, y: 0 });
      }
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim, play]);

  useEffect(() => {
    setCur(0);
  }, [work.id]);

  const onScroll = () => {
    const el = sc.current;
    if (el) setCur(Math.round(el.scrollLeft / el.clientWidth));
  };
  const go = (i: number) => sc.current?.scrollTo({ left: i * (sc.current?.clientWidth ?? 0), behavior: 'smooth' });
  const label = `${String(index + 1).padStart(2, '0')}A`;

  return (
    <section className="wv" style={hidden ? { opacity: 1 } : undefined} aria-label={title}>
      <div className="wv-media" ref={media}>
        {hasVideo && <div className="wv-beam" aria-hidden="true" />}
        <div className="wv-slides" ref={sc} onScroll={onScroll} data-ui>
          {hasVideo && (
            <div className="wv-slide">
              <ProjScreen url={work.video_url!} cover={workCover(work)} title={title} />
            </div>
          )}
          {imgs.map((im, i) => (
            <div className="wv-slide" key={im.id}>
              <figure className="wv-print">
                {/* mai ritagliata: object-fit contain, dimensioni naturali */}
                <img src={im.url} alt={`${title} — ${t('image')} ${i + 1}`} loading={i === 0 ? 'eager' : 'lazy'} draggable={false} />
                <figcaption>
                  {t('image')} {label}
                </figcaption>
              </figure>
            </div>
          ))}
          {slidesN === 0 && (
            <div className="wv-slide">
              <figure className="wv-print wv-empty-print">
                <span />
              </figure>
            </div>
          )}
        </div>
        {slidesN > 1 && (
          <>
            <div className="wv-badge" data-ui>
              {slidesN} {t('imagesCount')}
            </div>
            <div className="wv-dots" data-ui>
              {Array.from({ length: slidesN }, (_, i) => (
                <button key={i} className={i === cur ? 'on' : ''} onClick={() => go(i)} aria-label={`${t('image')} ${i + 1} ${t('of')} ${slidesN}`} />
              ))}
            </div>
            {cur > 0 && (
              <button className="wv-arrow l" data-ui onClick={() => go(cur - 1)} aria-label="‹">
                ‹
              </button>
            )}
            {cur < slidesN - 1 && (
              <button className="wv-arrow r" data-ui onClick={() => go(cur + 1)} aria-label="›">
                ›
              </button>
            )}
          </>
        )}
      </div>
      <div className="wv-info" ref={info}>
        <div className="k">
          {t(`voice.${work.category}`)}
          {work.year ? ` · ${work.year}` : ''}
        </div>
        <h1 className="serif">{title}</h1>
        {desc && <p>{desc}</p>}
        <div className="wv-meta">
          {hasVideo && <span>{t('video')}</span>}
          {imgs.length > 0 && (
            <span>
              {imgs.length} {imgs.length === 1 ? t('image') : t('imagesCount')}
            </span>
          )}
          <span>
            {index + 1}/{total}
          </span>
        </div>
      </div>
    </section>
  );
}
