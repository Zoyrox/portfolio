'use client';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLang } from '@/lib/i18n';
import { sound } from '@/lib/audio';

export function LangToggle() {
  const { lang, setLang } = useLang();
  return (
    <div className="lang" data-ui role="group" aria-label="Lingua / Language">
      <button className={lang === 'it' ? 'on' : ''} onClick={() => setLang('it')} aria-pressed={lang === 'it'}>
        IT
      </button>
      <button className={lang === 'en' ? 'on' : ''} onClick={() => setLang('en')} aria-pressed={lang === 'en'}>
        EN
      </button>
    </div>
  );
}

export function MuteButton() {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const muted = useSyncExternalStore(
    (cb) => sound.subscribe(cb),
    () => sound.muted,
    () => false,
  );
  const volume = useSyncExternalStore(
    (cb) => sound.subscribe(cb),
    () => sound.volume,
    () => 0.85,
  );
  const ambient = useSyncExternalStore(
    (cb) => sound.subscribe(cb),
    () => sound.ambient,
    () => true,
  );
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', close);
    return () => window.removeEventListener('pointerdown', close);
  }, [open]);
  return (
    <div className="snd" data-ui ref={box}>
      <button className="mute" onClick={() => sound.setMuted(!muted)} aria-label={muted ? t('unmute') : t('mute')} title={muted ? t('unmute') : t('mute')}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor" stroke="none" />
          {muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 8.5c1.6 1.8 1.6 5.2 0 7M19 6c3 3.3 3 8.7 0 12" />}
        </svg>
      </button>
      <button className="snd-more" onClick={() => setOpen((o) => !o)} aria-label={t('soundSettings')} aria-expanded={open} title={t('soundSettings')}>
        <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 4l3 3 3-3" />
        </svg>
      </button>
      {open && (
        <div className="snd-pop" role="dialog" aria-label={t('soundSettings')}>
          <label>
            <span>{t('volume')}</span>
            <input type="range" min="0" max="100" value={Math.round(volume * 100)} onChange={(e) => sound.setVolume(Number(e.target.value) / 100)} aria-label={t('volume')} />
          </label>
          <label className="snd-check">
            <input type="checkbox" checked={ambient} onChange={(e) => sound.setAmbient(e.target.checked)} />
            <span>{t('ambient')}</span>
          </label>
        </div>
      )}
    </div>
  );
}
