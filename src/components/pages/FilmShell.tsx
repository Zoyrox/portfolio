'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import dynamic from 'next/dynamic';
import gsap from 'gsap';
import { VOICES, hexToRgb, type VoiceId } from '@/config/theme';
import { useLang } from '@/lib/i18n';
import { fx } from '@/lib/fx';
import { detectQuality, hasWebGL, prefersReducedMotion, type Quality } from '@/lib/quality';
import { useTransition } from '@/components/transition/TransitionProvider';
import { LangToggle, MuteButton } from '@/components/ui/Controls';
import Leader from '@/components/ui/Leader';
import type { PortNav } from '@/components/work/PortScene';

const PortScene = dynamic(() => import('@/components/work/PortScene'), { ssr: false });

interface Props {
  voice: VoiceId;
  /** immagini da mostrare sui fotogrammi di sfondo */
  covers: (string | null)[];
  /** il contenuto riceve `play`: true quando l'ingresso animato puo' iniziare */
  children: (play: boolean) => ReactNode;
}

/** Cornice delle pagine "Chi sono" e "Contatti": pellicola 3D sfocata, bagliore, intestazione e ingresso animato. */
export default function FilmShell({ voice, covers, children }: Props) {
  const { t } = useLang();
  const { go } = useTransition();
  const v = VOICES.find((x) => x.id === voice)!;
  const rgb = hexToRgb(v.color);
  const nav = useRef<PortNav>({ pos: 0, enter: 0, acc: [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255] }).current;
  const [play, setPlay] = useState(false);
  const [quality, setQuality] = useState<Quality | null>(null);
  const [webgl, setWebgl] = useState(true);
  const [done, setDone] = useState(false);
  const began = useRef(false);
  const via = useRef(false);
  const forcedQ = useRef(false);

  const begin = useCallback(() => {
    if (began.current) return;
    began.current = true;
    setPlay(true);
    if (prefersReducedMotion()) nav.enter = 1;
    else gsap.to(nav, { enter: 1, duration: 1.3, ease: 'power2.out' });
  }, [nav]);

  useEffect(() => {
    forcedQ.current = new URLSearchParams(location.search).has('q');
    const gl = hasWebGL();
    setWebgl(gl);
    setQuality(detectQuality());
    via.current = fx.entering;
    if (via.current) fx.startEnter = begin;
    if (!gl) {
      setDone(true);
      fx.pageReady?.();
      if (!via.current) begin();
    }
    return () => {
      if (fx.startEnter === begin) fx.startEnter = null;
    };
  }, [begin]);

  const sceneReady = () => {
    setDone(true);
    fx.pageReady?.();
    if (!via.current) begin();
  };

  return (
    <div className={`ps fs ${play ? 'is-play' : ''}`} style={{ ['--acc' as string]: v.color }}>
      <div className="ps-bg">
        {quality && webgl && (
          <PortScene
            key={quality}
            covers={covers}
            accent={v.color}
            quality={quality}
            nav={nav}
            watchFps={!forcedQ.current}
            onLowFps={() => setQuality('low')}
            onReady={sceneReady}
          />
        )}
        {!webgl && <div className="ps-bg-fallback" />}
      </div>
      <div className="ps-dim fs-dim" />
      <div className="ps-glow" />
      <Leader done={done} />

      <header className="pf-bar ps-bar">
        <button className="back" data-ui onClick={() => go(`/?voce=${voice}`, { color: v.color, short: true })} aria-label={t('back')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span>{t('home')}</span>
        </button>
        <div className="pf-title serif">{t(`voice.${voice}`)}</div>
        <div className="pf-right">
          <LangToggle />
          <MuteButton />
        </div>
      </header>

      <div className="fs-scroll">{children(play)}</div>
      <div className="vig" />
      <div className="stage-grain" />
    </div>
  );
}
