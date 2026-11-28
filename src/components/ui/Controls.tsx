'use client';
import { useSyncExternalStore } from 'react';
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
  const muted = useSyncExternalStore(
    (cb) => sound.subscribe(cb),
    () => sound.muted,
    () => false,
  );
  return (
    <button className="mute" data-ui onClick={() => sound.setMuted(!muted)} aria-label={muted ? t('unmute') : t('mute')} title={muted ? t('unmute') : t('mute')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 9h3.5L12 5v14l-4.5-4H4z" fill="currentColor" stroke="none" />
        {muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 8.5c1.6 1.8 1.6 5.2 0 7M19 6c3 3.3 3 8.7 0 12" />}
      </svg>
    </button>
  );
}
