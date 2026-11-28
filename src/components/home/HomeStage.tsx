'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { THEME, VOICES, hexToRgb } from '@/config/theme';
import { SITE } from '@/config/site';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { sound } from '@/lib/audio';
import { fx, resetFx } from '@/lib/fx';
import { detectQuality, hasWebGL, type Quality } from '@/lib/quality';
import { useTransition } from '@/components/transition/TransitionProvider';
import { LangToggle, MuteButton } from '@/components/ui/Controls';
import { Carousel } from './carousel';
import Leader from '@/components/ui/Leader';
import TitleRoll from './TitleRoll';
import Fallback2D from './Fallback2D';

const Scene = dynamic(() => import('./Scene'), { ssr: false });

const mix = (a: string, b: string, f: number) => {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * f)).join(',')})`;
};
const mod5 = (i: number) => ((i % 5) + 5) % 5;

export default function HomeStage() {
  const { demo } = useSite();
  const { t } = useLang();
  const { go } = useTransition();
  const stage = useRef<HTMLDivElement>(null);
  const car = useMemo(() => new Carousel(0), []);
  const [idx, setIdx] = useState(0);
  const dir = useRef(1);
  const idxRef = useRef(0);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [webgl, setWebgl] = useState(true);
  const forcedQ = useRef(false);
  const [ready, setReady] = useState(false);

  // inizializzazione lato client: qualita', WebGL, voce di ritorno
  useEffect(() => {
    resetFx();
    car.speed = 0;
    const qs = new URLSearchParams(location.search);
    forcedQ.current = qs.has('q');
    const gl = hasWebGL();
    setWebgl(gl);
    setQuality(detectQuality());
    if (!gl) fx.pageReady?.();
    const i = VOICES.findIndex((v) => v.id === qs.get('voce'));
    if (i >= 0) {
      car.reset(i);
      setIdx(i);
    }
  }, [car]);

  // input + ciclo di aggiornamento
  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    car.onIndex = (i) => {
      const prev = idxRef.current;
      dir.current = mod5(i - prev) === 1 ? 1 : mod5(prev - i) === 1 ? -1 : 1;
      idxRef.current = i;
      setIdx(i);
    };
    car.onStep = () => sound.tick();
    car.onOpen = (i) => {
      const v = VOICES[i];
      go(v.href, { color: v.color });
    };
    const detach = car.attach(el);
    let raf = 0;
    let last = performance.now();
    let lastColor = '';
    const loop = (now: number) => {
      const dt = Math.min(0.25, (now - last) / 1000);
      last = now;
      car.speed = fx.speed;
      car.update(dt);
      const i0 = Math.floor(car.pos);
      const c = mix(VOICES[mod5(i0)].color, VOICES[mod5(i0 + 1)].color, car.pos - i0);
      if (c !== lastColor) {
        lastColor = c;
        el.style.setProperty('--acc', c);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      detach();
      car.onIndex = car.onStep = car.onOpen = undefined;
    };
  }, [car, go]);

  return (
    <div
      ref={stage}
      className={`stage ${quality === 'low' ? 'q-low' : ''} ${ready || !webgl ? 'is-ready' : ''}`}
      style={{ ['--acc' as string]: VOICES[idx].color, ['--glow' as string]: THEME.glow }}
    >
      <div className="stage-glow" />
      <div className="stage-canvas">
        {quality && webgl && (
          <Scene
            key={quality}
            car={car}
            quality={quality}
            watchFps={!forcedQ.current}
            onLowFps={() => setQuality('low')}
            onReady={() => {
              setReady(true);
              fx.pageReady?.();
            }}
          />
        )}
        {quality && !webgl && <Fallback2D car={car} />}
      </div>
      <Leader done={ready || !webgl} />
      <div className="stage-vig" />
      <div className="stage-grain" />

      <header className="topbar">
        <Link href="/" className="logo" data-ui>
          {SITE.name}
        </Link>
        <div className="topbar-right">
          <LangToggle />
          <MuteButton />
        </div>
      </header>

      <div className="stage-bottom">
        <TitleRoll idx={idx} dir={dir.current} />
        <div className="glowbar" aria-hidden="true">
          <i className="line" />
          {VOICES.map((_, i) => (
            <i key={i} className={`tick ${i === idx ? 'on' : ''}`} style={{ left: `${10 + i * 20}%` }} />
          ))}
          <i className="knob" style={{ left: `${10 + idx * 20}%` }} />
        </div>
        <p className="hint">{t('scroll')}</p>
      </div>
      {demo && <div className="badge">{t('demo')}</div>}
      {!webgl && quality && <div className="badge top">{t('noWebgl')}</div>}
    </div>
  );
}
