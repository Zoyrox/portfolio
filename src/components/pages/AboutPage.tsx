'use client';
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { SITE } from '@/config/site';
import { prefersReducedMotion } from '@/lib/quality';
import FilmShell from './FilmShell';

function AboutContent({ play }: { play: boolean }) {
  const { about, loading } = useSite();
  const { t, pick } = useLang();
  const photo = useRef<HTMLElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const bio = pick(about.bio_it, about.bio_en);

  useLayoutEffect(() => {
    const p = photo.current;
    const tx = text.current;
    if (!p || !tx) return;
    const kids = tx.children;
    const base = { transformPerspective: 1600, rotationY: 4, rotation: -1.4 };
    if (!play) {
      gsap.set(p, { opacity: 0, ...base });
      gsap.set(kids, { opacity: 0 });
      return;
    }
    if (prefersReducedMotion()) {
      gsap.set(p, { opacity: 1, ...base });
      gsap.set(kids, { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(p, { opacity: 0, scale: 0.6, y: 24, filter: 'blur(10px)', ...base, rotationY: 14, rotation: -6 }, { opacity: 1, scale: 1, y: 0, filter: 'blur(0px)', ...base, duration: 1.15, ease: 'power3.out', delay: 0.1 });
      gsap.fromTo(kids, { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: 0.75, stagger: 0.09, ease: 'power3.out', delay: 0.5 });
    });
    return () => ctx.revert();
  }, [play, about.photo_url, bio, loading]);

  return (
    <article className="fs-about">
      <figure className="wv-print fs-photo" ref={photo}>
        {about.photo_url ? <img src={about.photo_url} alt={SITE.name} draggable={false} /> : <div className="ph-person" aria-hidden="true" />}
        <figcaption>FOTO 01A</figcaption>
      </figure>
      <div className="fs-text" ref={text}>
        <div className="k">{t('about')}</div>
        <h1 className="serif">{SITE.name}</h1>
        <p className="sub">
          {SITE.school} · {SITE.study}
        </p>
        {loading && !bio ? <p>{t('loading')}</p> : bio ? <p className="bio">{bio}</p> : <p className="bio muted">[Segnaposto] Biografia non ancora inserita.</p>}
        {about.path.length > 0 && (
          <div>
            <h3>{t('path')}</h3>
            <ul className="fs-reel">
              {about.path.map((p, i) => (
                <li key={i}>
                  <span className="fs-no">{String(i + 1).padStart(2, '0')}</span>
                  {pick(p.it, p.en)}
                </li>
              ))}
            </ul>
          </div>
        )}
        {about.software.length > 0 && (
          <div>
            <h3>{t('software')}</h3>
            <ul className="chips">
              {about.software.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}

export default function AboutPage() {
  const { about } = useSite();
  return <FilmShell voice="chi-sono" covers={[about.photo_url]}>{(play) => <AboutContent play={play} />}</FilmShell>;
}
