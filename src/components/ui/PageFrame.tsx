'use client';
import { useEffect, type ReactNode } from 'react';
import { fx } from '@/lib/fx';
import { VOICES, type VoiceId } from '@/config/theme';
import { useLang } from '@/lib/i18n';
import { useTransition } from '@/components/transition/TransitionProvider';
import { LangToggle, MuteButton } from './Controls';

/** Cornice delle pagine interne: colore della voce, barra superiore con ritorno alla home. */
export default function PageFrame({ voice, counter, children, scroll = true }: { voice: VoiceId; counter?: ReactNode; children: ReactNode; scroll?: boolean }) {
  const { t } = useLang();
  const { go } = useTransition();
  const v = VOICES.find((x) => x.id === voice)!;
  const idx = VOICES.indexOf(v);
  useEffect(() => {
    fx.pageReady?.();
  }, []);
  return (
    <div className="pf" style={{ ['--acc' as string]: v.color }}>
      <div className="pf-glow" />
      <header className="pf-bar">
        <button className="back" onClick={() => go(`/?voce=${voice}`, { color: v.color, short: true })} aria-label={t('back')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span>{t('home')}</span>
        </button>
        <div className="pf-title serif">{t(`voice.${voice}`)}</div>
        <div className="pf-right">
          {counter}
          <LangToggle />
          <MuteButton />
        </div>
      </header>
      <div className={scroll ? 'pf-body' : 'pf-body fixed'} data-voice={idx}>
        {children}
      </div>
      <div className="stage-grain" />
    </div>
  );
}
