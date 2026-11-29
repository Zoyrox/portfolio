'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { useLang } from '@/lib/i18n';
import { workCover, workDescription, workTitle, type Work } from '@/lib/data';
import { parseVideo } from '@/lib/video';
import { prefersReducedMotion } from '@/lib/quality';
import { sound } from '@/lib/audio';
import ProjScreen from './ProjScreen';

/**
 * Telo del cinema: ha esattamente il formato del contenuto (orizzontale o verticale), quindi l'immagine
 * non viene mai ritagliata. Con il mouse il cursore diventa una lente d'ingrandimento.
 */
function Screen({ src, alt, ar, onDims, children }: { src?: string; alt?: string; ar: number; onDims?: (ar: number) => void; children?: React.ReactNode }) {
  const loupe = useRef<HTMLDivElement>(null);
  const hide = () => {
    if (loupe.current) loupe.current.style.display = 'none';
    document.documentElement.classList.remove('loupe-on');
  };
  const move = (e: React.PointerEvent<HTMLElement>) => {
    const L = loupe.current;
    if (!src || e.pointerType !== 'mouse' || !L) return;
    const img = e.currentTarget.querySelector('img') as HTMLImageElement | null;
    if (!img) return;
    const r = img.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (x < 0 || y < 0 || x > r.width || y > r.height) return hide();
    const fr = e.currentTarget.getBoundingClientRect();
    const size = 170;
    const zoom = 2.4;
    L.style.display = 'block';
    L.style.left = `${e.clientX - fr.left - size / 2}px`;
    L.style.top = `${e.clientY - fr.top - size / 2}px`;
    L.style.backgroundImage = `url("${img.currentSrc || src}")`;
    L.style.backgroundSize = `${r.width * zoom}px ${r.height * zoom}px`;
    L.style.backgroundPosition = `${-(x * zoom - size / 2)}px ${-(y * zoom - size / 2)}px`;
    document.documentElement.classList.add('loupe-on');
  };
  useEffect(() => hide, []);
  return (
    <figure className={`wv-screen ${children ? 'vid' : ''}`} style={{ ['--ar' as string]: ar }} onPointerMove={move} onPointerLeave={hide}>
      {src && (
        <img
          src={src}
          alt={alt ?? ''}
          draggable={false}
          onLoad={(e) => {
            const im = e.currentTarget;
            if (im.naturalWidth && im.naturalHeight) onDims?.(im.naturalWidth / im.naturalHeight);
          }}
        />
      )}
      {children}
      <i className="wv-glass" />
      <div className="wv-loupe" ref={loupe} />
    </figure>
  );
}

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

/** Un lavoro nella sala: telo adattato al formato + sottotitoli. Il cambio lavoro scorre come la pellicola. */
export default function WorkView({ work, index, total, anim, play, onLeft }: Props) {
  const { lang, t } = useLang();
  const title = workTitle(work, lang);
  const desc = workDescription(work, lang);
  const imgs = [...work.images].sort((a, b) => a.position - b.position);
  const hasVideo = !!parseVideo(work.video_url);
  const slidesN = (hasVideo ? 1 : 0) + imgs.length;
  const [cur, setCur] = useState(0);
  const [ars, setArs] = useState<Record<string, number>>({});
  const sc = useRef<HTMLDivElement>(null);
  const flashEl = useRef<HTMLDivElement>(null);
  const prevCur = useRef(0);
  const root = useRef<HTMLElement>(null);
  const reel = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const info = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = root.current;
    const r = reel.current;
    const m = media.current;
    const inf = info.current;
    if (!el || !r || !m || !inf) return;
    const kids = inf.children;
    const reduced = prefersReducedMotion();
    const leaving = anim.startsWith('leave');
    gsap.killTweensOf([r, m, inf, kids]);
    if (anim === 'first' && !play) {
      gsap.set(m, { opacity: 0 });
      gsap.set(kids, { opacity: 0 });
      return;
    }
    if (reduced) {
      gsap.set(r, { y: 0, opacity: leaving ? 0 : 1, filter: 'none' });
      gsap.set([m, kids], { opacity: 1, y: 0, filter: 'none', scale: 1 });
      if (leaving) onLeft?.();
      return;
    }
    const H = (el.parentElement?.clientHeight ?? window.innerHeight) + 40;
    const ctx = gsap.context(() => {
      if (anim === 'first') {
        // il proiettore si accende: lampo di luce sul telo che si assesta
        gsap.fromTo(m, { opacity: 0, scale: 0.965, filter: 'brightness(2.6) blur(10px)' }, { opacity: 1, scale: 1, filter: 'brightness(1) blur(0px)', duration: 1.3, ease: 'power2.out', delay: 0.15 });
        gsap.fromTo(kids, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.8, stagger: 0.09, ease: 'power3.out', delay: 0.7 });
      } else if (anim === 'enter-next' || anim === 'enter-prev' || leaving) {
        // scorrimento di pellicola: i fotogrammi salgono (o scendono) con la riga nera in mezzo
        const d = anim.endsWith('next') ? 1 : -1; // verso "avanti": il contenuto sale
        el.classList.add('rolling');
        const done = () => {
          el.classList.remove('rolling');
          if (leaving) onLeft?.();
        };
        if (leaving) {
          gsap.to(r, { y: -d * H, duration: 0.95, ease: 'power3.inOut', onComplete: done });
        } else {
          gsap.fromTo(r, { y: d * H }, { y: 0, duration: 0.95, ease: 'power3.inOut', onComplete: done });
        }
        // leggera sfocatura da movimento nel punto di massima velocita'
        gsap.fromTo(r, { filter: 'blur(0px)' }, { keyframes: [{ filter: 'blur(3.5px)', duration: 0.42 }, { filter: 'blur(0px)', duration: 0.53 }], ease: 'none' });
        gsap.set([m, kids], { opacity: 1, y: 0, scale: 1 });
      } else {
        gsap.set(r, { y: 0 });
        gsap.set([m, kids], { opacity: 1, y: 0, scale: 1 });
      }
    });
    return () => ctx.revert();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anim, play]);

  useEffect(() => {
    setCur(0);
    prevCur.current = 0;
  }, [work.id]);

  // scatto di diapositiva: suono, lampo e zoom quando si passa a un'altra immagine dello stesso lavoro
  useEffect(() => {
    if (prevCur.current === cur) return;
    prevCur.current = cur;
    sound.slide();
    if (prefersReducedMotion()) return;
    const tgt = sc.current?.children[cur]?.querySelector('.wv-screen');
    if (tgt) gsap.fromTo(tgt, { scale: 0.94, opacity: 0.55 }, { scale: 1, opacity: 1, duration: 0.45, ease: 'power3.out' });
    if (flashEl.current) gsap.fromTo(flashEl.current, { opacity: 0 }, { opacity: 0.35, duration: 0.08, yoyo: true, repeat: 1 });
  }, [cur]);

  const onScroll = () => {
    const el = sc.current;
    if (el) setCur(Math.round(el.scrollLeft / el.clientWidth));
  };
  const go = (i: number) => sc.current?.scrollTo({ left: i * (sc.current?.clientWidth ?? 0), behavior: 'smooth' });
  const arOf = (im: { id: string; width: number | null; height: number | null }) => (im.width && im.height ? im.width / im.height : ars[im.id] ?? 1.5);

  const first = hasVideo ? 16 / 9 : imgs[0] ? arOf(imgs[0]) : 1.5;
  const portrait = first < 0.95;
  return (
    <section className="wv" ref={root} aria-label={title} data-p={portrait ? 1 : 0}>
      <div className="wv-reel" ref={reel}>
        <div className="wv-media" ref={media}>
          <div className="wv-beam" aria-hidden="true" />
          <div className="wv-flash" ref={flashEl} aria-hidden="true" />
          <div className="wv-slides" ref={sc} onScroll={onScroll} data-ui>
            {hasVideo && (
              <div className="wv-slide">
                <Screen ar={16 / 9}>
                  <ProjScreen url={work.video_url!} cover={workCover(work)} title={title} />
                </Screen>
              </div>
            )}
            {imgs.map((im, i) => (
              <div className="wv-slide" key={im.id}>
                <Screen src={im.url} alt={`${title} — ${t('image')} ${i + 1}`} ar={arOf(im)} onDims={(a) => setArs((s) => (s[im.id] === a ? s : { ...s, [im.id]: a }))} />
              </div>
            ))}
            {slidesN === 0 && (
              <div className="wv-slide">
                <Screen ar={1.5}>
                  <span className="wv-proj-ph wv-soon">
                    <i />
                    <b className="serif">{lang === 'it' ? 'Prossimamente' : 'Coming soon'}</b>
                  </span>
                </Screen>
              </div>
            )}
          </div>
          {slidesN > 1 && (
            <>
              <div className="wv-multi" data-ui>
                <span className="wv-badge">
                  {cur + 1}/{slidesN} {t('imagesCount')} · ‹ ›
                </span>
                <span className="wv-dots">
                  {Array.from({ length: slidesN }, (_, i) => (
                    <button key={i} className={i === cur ? 'on' : ''} onClick={() => go(i)} aria-label={`${t('image')} ${i + 1} ${t('of')} ${slidesN}`} />
                  ))}
                </span>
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
      </div>
    </section>
  );
}
