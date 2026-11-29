'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Lang = 'it' | 'en';

const DICT = {
  it: {
    'voice.fotografia': 'Fotografia',
    'voice.cinema': 'Cinema',
    'voice.grafica': 'Grafica',
    'voice.chi-sono': 'Chi sono',
    'voice.contatti': 'Contatti',
    scroll: 'Scorri per scoprire',
    back: 'Indietro',
    home: 'Home',
    mute: 'Disattiva audio',
    unmute: 'Attiva audio',
    emptyTitle: 'Presto qui ci saranno nuovi lavori',
    emptyText: 'Questa sezione è ancora in preparazione. Torna a trovarmi presto.',
    play: 'Riproduci video',
    image: 'Immagine',
    of: 'di',
    swipeHint: 'Scorri di lato per altre immagini',
    imagesCount: 'immagini',
    soundSettings: 'Impostazioni audio',
    volume: 'Volume',
    ambient: 'Ronzio del proiettore',
    leaderTitle: 'Portfolio 35 mm',
    nextHint: 'Scorri per il prossimo lavoro',
    cineMode: 'Modalità cinema (F)',
    soon: 'Prossimamente',
    prevHint: 'Scorri su per tornare indietro',
    about: 'Chi sono',
    path: 'Percorso',
    software: 'Programmi usati',
    contacts: 'Contatti',
    name: 'Nome e cognome',
    school: 'Scuola',
    study: 'Indirizzo di studio',
    email: 'Email',
    instagram: 'Instagram',
    video: 'YouTube / Vimeo',
    demo: 'Modalità demo: contenuti di esempio',
    noWebgl: 'Versione semplificata (WebGL non disponibile)',
    loading: 'Caricamento…',
  },
  en: {
    'voice.fotografia': 'Photography',
    'voice.cinema': 'Film',
    'voice.grafica': 'Graphic design',
    'voice.chi-sono': 'About me',
    'voice.contatti': 'Contact',
    scroll: 'Scroll to discover',
    back: 'Back',
    home: 'Home',
    mute: 'Mute sound',
    unmute: 'Unmute sound',
    emptyTitle: 'New work coming soon',
    emptyText: 'This section is still being prepared. Please come back soon.',
    play: 'Play video',
    image: 'Image',
    of: 'of',
    swipeHint: 'Swipe sideways for more images',
    imagesCount: 'images',
    soundSettings: 'Sound settings',
    volume: 'Volume',
    ambient: 'Projector hum',
    leaderTitle: '35 mm portfolio',
    nextHint: 'Scroll for the next work',
    cineMode: 'Cinema mode (F)',
    soon: 'Coming soon',
    prevHint: 'Scroll up to go back',
    about: 'About me',
    path: 'Background',
    software: 'Software used',
    contacts: 'Contact',
    name: 'Full name',
    school: 'School',
    study: 'Field of study',
    email: 'Email',
    instagram: 'Instagram',
    video: 'YouTube / Vimeo',
    demo: 'Demo mode: sample content',
    noWebgl: 'Simplified version (WebGL not available)',
    loading: 'Loading…',
  },
} as const;

export type Key = keyof (typeof DICT)['it'];

interface Ctx {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (k: Key) => string;
  /** Sceglie il testo nella lingua corrente; se manca la traduzione mostra l'italiano. */
  pick: (it: string | null | undefined, en: string | null | undefined) => string;
}

const LangCtx = createContext<Ctx | null>(null);
const STORE = 'portfolio:lang';

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>('it');

  useEffect(() => {
    try {
      const s = localStorage.getItem(STORE);
      if (s === 'en' || s === 'it') setLangState(s);
    } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(STORE, l);
    } catch {}
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang,
      t: (k) => DICT[lang][k] ?? DICT.it[k],
      pick: (it, en) => (lang === 'en' && en && en.trim() ? en : it ?? ''),
    }),
    [lang, setLang],
  );
  return <LangCtx.Provider value={value}>{children}</LangCtx.Provider>;
}

export const useLang = () => {
  const c = useContext(LangCtx);
  if (!c) throw new Error('LangProvider mancante');
  return c;
};
