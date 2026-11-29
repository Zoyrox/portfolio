'use client';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { CATEGORIES, VOICES } from '@/config/theme';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { workCover } from '@/lib/data';
import { SITE } from '@/config/site';
import { prefersReducedMotion } from '@/lib/quality';
import { useTransition } from '@/components/transition/TransitionProvider';
import FilmShell from './FilmShell';

const pad = (n: number) => String(n).padStart(2, '0');

/** Mostra gli elementi `.rv` quando entrano nella finestra di scorrimento. */
function useReveal(root: React.RefObject<HTMLElement | null>, dep: unknown) {
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const items = el.querySelectorAll('.rv:not(.in)');
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      items.forEach((i) => i.classList.add('in'));
      return;
    }
    const scroller = el.closest('.fs-scroll');
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('in');
            io.unobserve(e.target);
          }
        }),
      { root: scroller, rootMargin: '0px 0px -12% 0px', threshold: 0.12 },
    );
    items.forEach((i) => io.observe(i));
    return () => io.disconnect();
  }, [root, dep]);
}

/** Testo "battuto a macchina" quando entra in vista. */
function Typed({ text }: { text: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      setOn(true);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setOn(true);
          io.disconnect();
        }
      },
      { root: el.closest('.fs-scroll'), threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (!on) return;
    if (prefersReducedMotion()) {
      setN(text.length);
      return;
    }
    setN(0);
    const per = Math.max(2, Math.ceil(text.length / 150));
    const id = setInterval(() => {
      setN((v) => {
        if (v >= text.length) {
          clearInterval(id);
          return v;
        }
        return Math.min(text.length, v + per);
      });
    }, 22);
    return () => clearInterval(id);
  }, [on, text]);
  const done = n >= text.length;
  return (
    <span ref={ref} aria-label={text}>
      <span aria-hidden="true">
        {text.slice(0, n)}
        <i className={`ab-caret ${done ? 'done' : ''}`} />
      </span>
      {/* spazio riservato: il foglio non cambia altezza mentre scrive */}
      <span className="ab-ghost" aria-hidden="true">
        {text.slice(n)}
      </span>
    </span>
  );
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.textContent = pad(0);
    if (prefersReducedMotion() || typeof IntersectionObserver === 'undefined') {
      el.textContent = pad(to);
      return;
    }
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        io.disconnect();
        const o = { v: 0 };
        gsap.to(o, { v: to, duration: 1.2, ease: 'power2.out', onUpdate: () => (el.textContent = pad(Math.round(o.v))) });
      },
      { root: el.closest('.fs-scroll'), threshold: 0.5 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{pad(to)}</span>;
}

function AboutContent({ play }: { play: boolean }) {
  const { about, works, loading } = useSite();
  const { t, lang, pick } = useLang();
  const { go } = useTransition();
  const photo = useRef<HTMLElement>(null);
  const hero = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLElement>(null);
  const bio = pick(about.bio_it, about.bio_en).trim();
  const it = lang === 'it';

  const L = {
    kicker: it ? 'Dietro la macchina da presa' : 'Behind the camera',
    scroll: it ? 'Scorri' : 'Scroll',
    scene: it ? 'SCENA 1' : 'SCENE 1',
    int: it ? 'INT.' : 'INT.',
    day: it ? 'GIORNO' : 'DAY',
    frame: it ? 'FOTOGRAMMA' : 'FRAME',
    credits: it ? 'Titoli di coda' : 'End credits',
    tools: it ? 'Strumenti' : 'Tools',
    by: it ? 'Scritto, girato e montato da' : 'Written, shot and edited by',
    numbers: it ? 'I numeri' : 'By the numbers',
    sheet: it ? 'Provini' : 'Contact sheet',
    sheetSub: it ? 'Un assaggio per ogni voce: tocca per entrare.' : 'A taste of each voice: tap to step in.',
    cta: it ? 'Hai un’idea? Parliamone.' : 'Got an idea? Let’s talk.',
    ctaBtn: it ? 'Scrivimi' : 'Get in touch',
    unit: { fotografia: it ? ['fotografia', 'fotografie'] : ['photo', 'photos'], cinema: it ? ['film', 'film'] : ['film', 'films'], grafica: it ? ['grafica', 'grafiche'] : ['design', 'designs'] } as Record<string, string[]>,
    empty: it ? '[Segnaposto] Biografia non ancora inserita.' : '[Placeholder] Biography not yet added.',
  };

  const byCat = CATEGORIES.map((c) => {
    const v = VOICES.find((x) => x.id === c)!;
    const ws = works.filter((w) => w.category === c).sort((a, b) => a.position - b.position);
    return { c, v, ws, covers: ws.map((w) => workCover(w)).filter(Boolean).slice(0, 4) as string[] };
  });

  useLayoutEffect(() => {
    const p = photo.current;
    const tx = hero.current;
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
  }, [play, about.photo_url, loading]);

  useReveal(root, `${play}-${about.path.length}-${about.software.length}-${works.length}-${lang}`);

  return (
    <article className="ab" ref={root}>
      {/* 1. apertura: foto e nome */}
      <section className="ab-hero">
        <figure className="wv-print fs-photo" ref={photo}>
          {about.photo_url ? <img src={about.photo_url} alt={SITE.name} draggable={false} /> : <div className="ph-person" aria-hidden="true" />}
          <figcaption>FOTO 01A</figcaption>
        </figure>
        <div className="ab-head" ref={hero}>
          <div className="k">{L.kicker}</div>
          <h1 className="serif">{SITE.name}</h1>
          <p className="ab-roles">
            {byCat.map(({ c, v }, i) => (
              <span key={c} style={{ color: v.color }}>
                {t(`voice.${c}`)}
                {i < 2 && <em> / </em>}
              </span>
            ))}
          </p>
          <div className="ab-scroll" aria-hidden="true">
            <span>{L.scroll}</span>
            <i />
          </div>
        </div>
      </section>

      {/* 2. sceneggiatura: la biografia */}
      <section className="ab-script rv">
        <div className="ab-page">
          <div className="ab-slug">
            {L.scene} — {L.int} {SITE.school.toUpperCase()} — {L.day}
          </div>
          <div className="ab-char">NIKOL (V.O.)</div>
          <p className={`ab-line ${bio ? '' : 'muted'}`}>{loading && !bio ? t('loading') : bio ? <Typed text={bio} /> : L.empty}</p>
          <div className="ab-cut">{it ? 'TAGLIO SU:' : 'CUT TO:'}</div>
        </div>
      </section>

      {/* 3. percorso: una pellicola verticale */}
      {about.path.length > 0 && (
        <section className="ab-path">
          <h2 className="ab-h rv">{t('path')}</h2>
          <ol className="ab-strip">
            {about.path.map((p, i) => (
              <li key={i} className={`rv ${i % 2 ? 'r' : 'l'}`}>
                <span className="ab-fno">
                  {L.frame} {pad(i + 1)}
                </span>
                <p>{pick(p.it, p.en)}</p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {/* 4. numeri */}
      <section className="ab-nums rv">
        <h2 className="ab-h">{L.numbers}</h2>
        <div className="ab-numrow">
          {byCat.map(({ c, v, ws }) => (
            <div key={c} style={{ ['--c' as string]: v.color }}>
              <b className="serif">
                <CountUp to={ws.length} />
              </b>
              <span>{L.unit[c][ws.length === 1 ? 0 : 1]}</span>
            </div>
          ))}
        </div>
      </section>

      {/* 5. provini: ingressi alle tre sezioni */}
      <section className="ab-sheet">
        <h2 className="ab-h rv">{L.sheet}</h2>
        <p className="ab-sub rv">{L.sheetSub}</p>
        <div className="ab-rows">
          {byCat.map(({ c, v, covers }) => (
            <button key={c} className="ab-row rv" style={{ ['--c' as string]: v.color }} onClick={() => go(`/${c}/`, { color: v.color })} data-hover>
              <span className="ab-rowname serif">{t(`voice.${c}`)}</span>
              <span className="ab-frames">
                {[0, 1, 2, 3].map((i) => (
                  <i key={i} className={covers[i] ? '' : 'blank'}>
                    {covers[i] && <img src={covers[i]} alt="" loading="lazy" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} />}
                  </i>
                ))}
              </span>
              <span className="ab-go">→</span>
            </button>
          ))}
        </div>
      </section>

      {/* 6. titoli di coda: strumenti */}
      <section className="ab-credits rv">
        <h2 className="ab-h">{L.credits}</h2>
        <div className="ab-cr">
          <small>{L.by}</small>
          <b className="serif">{SITE.name}</b>
        </div>
        {about.software.length > 0 && (
          <div className="ab-cr">
            <small>{L.tools}</small>
            <ul>
              {about.software.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* 7. invito a scrivere */}
      <section className="ab-end rv">
        <p className="serif">{L.cta}</p>
        <button className="ab-btn" onClick={() => go('/contatti/', { color: VOICES.find((v) => v.id === 'contatti')!.color })} data-hover>
          {L.ctaBtn} →
        </button>
      </section>
    </article>
  );
}

export default function AboutPage() {
  const { about, works } = useSite();
  const covers = [about.photo_url, ...works.map((w) => workCover(w)).slice(0, 4)];
  return <FilmShell voice="chi-sono" covers={covers}>{(play) => <AboutContent play={play} />}</FilmShell>;
}
