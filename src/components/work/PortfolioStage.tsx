'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { VOICES, hexToRgb, type Category } from '@/config/theme';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { workCover, type Work } from '@/lib/data';
import { sound } from '@/lib/audio';
import { dominantColor } from '@/lib/color';
import { tilt } from '@/lib/tilt';
import Leader from '@/components/ui/Leader';
import { fx } from '@/lib/fx';
import { detectQuality, hasWebGL, prefersReducedMotion, type Quality } from '@/lib/quality';
import { iconSvg } from '@/icons/icons';
import { useTransition } from '@/components/transition/TransitionProvider';
import { LangToggle, MuteButton } from '@/components/ui/Controls';
import WorkView, { type ViewAnim } from './WorkView';
import type { PortNav } from './PortScene';

const PortScene = dynamic(() => import('./PortScene'), { ssr: false });
const pad = (n: number) => String(n).padStart(2, '0');
const preloaded = new Set<string>();

/** Portfolio di una categoria: pellicola 3D sfocata sullo sfondo, lavoro in primo piano, navigazione animata. */
export default function PortfolioStage({ categoria }: { categoria: Category }) {
  const { works, loading } = useSite();
  const { t } = useLang();
  const { go } = useTransition();
  const voice = VOICES.find((v) => v.id === categoria)!;
  const list = useMemo(() => works.filter((w) => w.category === categoria).sort((a, b) => a.position - b.position), [works, categoria]);
  const covers = useMemo(() => list.slice(0, 5).map(workCover), [list]);

  const stage = useRef<HTMLDivElement>(null);
  const nav = useRef<PortNav>({ pos: 0, enter: 0, acc: [0.23, 0.51, 0.96] }).current;
  const layer = useRef<HTMLDivElement>(null);
  const accObj = useRef({ r: 0, g: 0, b: 0 });
  const [view, setView] = useState<{ cur: number; prev: number | null; dir: 1 | -1 }>({ cur: 0, prev: null, dir: 1 });
  const [play, setPlay] = useState(false);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [webgl, setWebgl] = useState(true);
  const forcedQ = useRef(false);
  const stepped = useRef(false);
  const lock = useRef(false);
  const curRef = useRef(0);
  const playRef = useRef(false);
  const via = useRef(false);
  const began = useRef(false);
  const listLen = useRef(0);
  listLen.current = list.length;

  const begin = useCallback(() => {
    if (began.current) return;
    began.current = true;
    playRef.current = true;
    setPlay(true);
    if (categoria === 'fotografia') sound.shutter();
    else if (categoria === 'cinema') sound.clap();
    else sound.slide();
    if (prefersReducedMotion()) nav.enter = 1;
    else gsap.to(nav, { enter: 1, duration: 1.3, ease: 'power2.out' });
  }, [nav, categoria]);

  useEffect(() => {
    const qs = new URLSearchParams(location.search);
    forcedQ.current = qs.has('q');
    const gl = hasWebGL();
    setWebgl(gl);
    setQuality(detectQuality());
    via.current = fx.entering;
    if (via.current) fx.startEnter = begin;
    if (!gl) {
      setSceneDone(true);
      fx.pageReady?.();
      if (!via.current) begin();
    }
    return () => {
      if (fx.startEnter === begin) fx.startEnter = null;
    };
  }, [begin]);

  const step = useCallback(
    (to: number) => {
      const n = listLen.current;
      const next = Math.max(0, Math.min(n - 1, to));
      if (lock.current || !playRef.current || next === curRef.current) return;
      lock.current = true;
      if (categoria === 'fotografia') sound.shutter();
      else if (categoria === 'grafica') sound.slide();
      else sound.tick();
      stepped.current = true;
      const d = next > curRef.current ? 1 : -1;
      setView((v) => ({ cur: next, prev: v.cur, dir: d }));
      curRef.current = next;
      gsap.to(nav, { pos: next, duration: 1, ease: 'power3.inOut' });
      setTimeout(() => (lock.current = false), 850);
    },
    [nav, categoria],
  );

  // rotella, swipe verticale, tastiera
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      const t = e.target as HTMLElement;
      if (t.closest('.wv-slides') && Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      if (Math.abs(e.deltaY) < 10) return;
      step(curRef.current + (e.deltaY > 0 ? 1 : -1));
    };
    let y0 = 0;
    let x0 = 0;
    let down = false;
    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest('button,a,iframe,.wv-proj')) return;
      down = true;
      x0 = e.clientX;
      y0 = e.clientY;
    };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      down = false;
      const dy = e.clientY - y0;
      const dx = e.clientX - x0;
      if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx) * 1.3) step(curRef.current + (dy < 0 ? 1 : -1));
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input,textarea')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown' || (e.key === ' ' && !(e.target as HTMLElement)?.closest?.('button'))) {
        e.preventDefault();
        step(curRef.current + 1);
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        step(curRef.current - 1);
      } else if (e.key === 'Home') step(0);
      else if (e.key === 'End') step(listLen.current - 1);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', () => (down = false));
    window.addEventListener('keydown', onKey);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointerup', onUp);
      window.removeEventListener('keydown', onKey);
    };
  }, [step]);

  // con l'arrivo diretto (senza transizione) l'ingresso parte appena la scena e' pronta
  const [sceneDone, setSceneDone] = useState(false);
  const sceneReady = () => {
    setSceneDone(true);
    fx.pageReady?.();
    if (!via.current) begin();
  };
  // senza lavori o senza 3D non c'e' nulla da attendere
  useEffect(() => {
    if (!loading && list.length === 0 && quality) {
      setSceneDone(true);
      fx.pageReady?.();
      if (!via.current) begin();
    }
  }, [loading, list.length, quality, begin]);

  const cur = Math.min(view.cur, Math.max(0, list.length - 1));

  // bagliore: il colore della categoria si mescola con quello dominante dell'immagine corrente
  useEffect(() => {
    const base = hexToRgb(voice.color);
    const apply = () => {
      stage.current?.style.setProperty('--acc', `rgb(${Math.round(accObj.current.r)},${Math.round(accObj.current.g)},${Math.round(accObj.current.b)})`);
      nav.acc = [accObj.current.r / 255, accObj.current.g / 255, accObj.current.b / 255];
    };
    let alive = true;
    const w = list[cur];
    const go2 = (hex: string | null) => {
      if (!alive) return;
      const dom = hex ? hexToRgb(hex) : base;
      const mix = hex ? 0.65 : 0;
      const t = [0, 1, 2].map((i) => base[i] + (dom[i] - base[i]) * mix);
      if (accObj.current.r === 0 && accObj.current.g === 0 && accObj.current.b === 0) {
        accObj.current = { r: t[0], g: t[1], b: t[2] };
        apply();
      } else gsap.to(accObj.current, { r: t[0], g: t[1], b: t[2], duration: 1.2, ease: 'power2.inOut', onUpdate: apply });
    };
    if (!w) go2(null);
    else dominantColor(workCover(w)).then(go2);
    return () => {
      alive = false;
    };
  }, [cur, list, voice.color, nav]);

  // pre-caricamento del lavoro successivo e del precedente
  useEffect(() => {
    [cur + 1, cur + 2, cur - 1].forEach((i) => {
      const w = list[i];
      if (!w) return;
      const urls = [workCover(w), ...w.images.slice(0, 2).map((im) => im.url)];
      urls.forEach((u) => {
        if (!u || u.startsWith('data:') || preloaded.has(u)) return;
        preloaded.add(u);
        const im = new Image();
        im.decoding = 'async';
        im.src = u;
      });
    });
  }, [cur, list]);

  // parallasse del primo piano (puntatore o inclinazione del telefono)
  useEffect(() => {
    const el = layer.current;
    if (!el || prefersReducedMotion()) return;
    const p = { x: 0, y: 0, sx: 0, sy: 0 };
    const mv = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      p.x = (e.clientX / innerWidth) * 2 - 1;
      p.y = (e.clientY / innerHeight) * 2 - 1;
    };
    window.addEventListener('pointermove', mv);
    let raf = 0;
    const loop = () => {
      const tx = tilt.active ? tilt.x : p.x;
      const ty = tilt.active ? tilt.y : p.y;
      p.sx += (tx - p.sx) * 0.08;
      p.sy += (ty - p.sy) * 0.08;
      el.style.transform = `translate3d(${(-p.sx * 9).toFixed(2)}px, ${(-p.sy * 6).toFixed(2)}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', mv);
    };
  }, []);
  const kind: ViewAnim = !stepped.current ? 'first' : view.dir > 0 ? 'enter-next' : 'enter-prev';

  return (
    <div ref={stage} className={`ps ${play ? 'is-play' : ''}`} style={{ ['--acc' as string]: voice.color }}>
      <div className="ps-bg">
        {quality && webgl && !loading && (
          <PortScene
            key={quality + covers.join('|').length}
            covers={covers}
            accent={voice.color}
            quality={quality}
            nav={nav}
            watchFps={!forcedQ.current}
            onLowFps={() => setQuality('low')}
            onReady={sceneReady}
          />
        )}
        {!webgl && <div className="ps-bg-fallback" />}
      </div>
      <div className="ps-dim" />
      <div className="ps-glow" />
      <Leader done={sceneDone} />

      <header className="pf-bar ps-bar">
        <button className="back" data-ui onClick={() => go(`/?voce=${categoria}`, { color: voice.color, short: true })} aria-label={t('back')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span>{t('home')}</span>
        </button>
        <div className="pf-title serif">{t(`voice.${categoria}`)}</div>
        <div className="pf-right">
          <LangToggle />
          <MuteButton />
        </div>
      </header>

      <div className="ps-stage" ref={layer}>
        {list.length === 0 ? (
          <div className="ps-empty">
            <div className="empty-icon" dangerouslySetInnerHTML={{ __html: iconSvg(voice.icon, 'currentColor', 'transparent', 84) }} />
            <h2 className="serif">{loading ? t('loading') : t('emptyTitle')}</h2>
            {!loading && <p>{t('emptyText')}</p>}
          </div>
        ) : (
          <>
            {view.prev !== null && list[view.prev] && (
              <WorkView
                key={`${list[view.prev].id}-prev`}
                work={list[view.prev]}
                index={view.prev}
                total={list.length}
                anim={view.dir > 0 ? 'leave-next' : 'leave-prev'}
                play
                onLeft={() => setView((v) => ({ ...v, prev: null }))}
              />
            )}
            <WorkView key={list[cur].id} work={list[cur]} index={cur} total={list.length} anim={kind} play={play} />
          </>
        )}
      </div>

      {list.length > 0 && (
        <>
          <div className="ps-count" key={cur} aria-label={`${cur + 1} ${t('of')} ${list.length}`}>
            {pad(cur + 1)}
            <small>/ {pad(list.length)}</small>
          </div>
          <Timeline list={list} cur={cur} onSelect={step} />
          {list.length > 1 && <div className="ps-hint">{t('nextHint')}</div>}
        </>
      )}
      <div className="vig" />
      <div className="stage-grain" />
    </div>
  );
}

function Timeline({ list, cur, onSelect }: { list: Work[]; cur: number; onSelect: (i: number) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const b = box.current?.children[cur] as HTMLElement | undefined;
    b?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [cur]);
  return (
    <div className="ps-tl" data-ui>
      <div className="ps-tl-in" ref={box}>
        {list.map((w, i) => {
          const c = workCover(w);
          return (
            <button key={w.id} className={i === cur ? 'on' : ''} onClick={() => onSelect(i)} aria-label={`${i + 1}`} aria-current={i === cur}>
              {c ? <img src={c} alt="" loading="lazy" draggable={false} onError={(e) => (e.currentTarget.style.visibility = 'hidden')} /> : <span />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
