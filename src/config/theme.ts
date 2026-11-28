// ===========================================================================
// UNICO FILE DI CONFIGURAZIONE DI COLORI E VOCI DELLA HOME
// Modifica qui i colori del bagliore (hex) e la resa "vintage" della scena 3D.
// ===========================================================================

export type VoiceId = 'fotografia' | 'cinema' | 'grafica' | 'chi-sono' | 'contatti';
export type IconId = 'foto' | 'cinema' | 'grafica' | 'chi' | 'contatti';

export interface Voice {
  id: VoiceId;
  icon: IconId;
  /** colore del bagliore e della pagina */
  color: string;
  /** percorso della pagina */
  href: string;
}

/** Ordine dei 5 fotogrammi sulla pellicola (loop infinito). */
export const VOICES: Voice[] = [
  { id: 'fotografia', icon: 'foto', color: '#3B82F6', href: '/fotografia/' },
  { id: 'cinema', icon: 'cinema', color: '#F59E0B', href: '/cinema/' },
  { id: 'grafica', icon: 'grafica', color: '#EC4899', href: '/grafica/' },
  { id: 'chi-sono', icon: 'chi', color: '#8B5CF6', href: '/chi-sono/' },
  { id: 'contatti', icon: 'contatti', color: '#2DD4BF', href: '/contatti/' },
];

export const CATEGORIES = ['fotografia', 'cinema', 'grafica'] as const;
export type Category = (typeof CATEGORIES)[number];

export const THEME = {
  background: '#000000',
  /** colore "carta" dei testi (crema, non bianco puro) */
  paper: '#efe0c2',
  /** geometria della pellicola 3D (unita' arbitrarie di scena) */
  film: { R: 46, A: 1.6, k: 0.2, ph: 0.5, tilt: -0.04, y: 12, z: 3.5, TH: 1.45, height: 12, pitch: 11.2 },
  /** palette della pellicola: ambra semitrasparente */
  filmPalette: {
    base: '#20130a',
    sheen: 'rgba(120,70,30,.35)',
    w0: 'rgba(214,150,58,.80)',
    w1: 'rgba(176,108,34,.74)',
    w2: 'rgba(130,72,22,.78)',
    icon: '#150b05',
    hole: '#c9872c',
    print1: 'rgba(255,170,70,.85)',
    print2: 'rgba(235,150,50,.7)',
  },
  /** grading vintage applicato a tutta la scena */
  grade: {
    saturation: 0.78, // 1 = colori pieni
    fade: 0.1, // neri "alzati"
    grain: 0.11, // grana della pellicola
    leak: 0.35, // sbavature di luce ai bordi
    vignette: 0.45, // 1 = nessuna vignettatura, 0 = molto scura
    shadowTint: [0.9, 1.0, 1.04] as [number, number, number],
    highlightTint: [1.1, 1.0, 0.82] as [number, number, number],
    leakColor: [1.0, 0.42, 0.12] as [number, number, number],
  },
  /** faro teatrale bianco a piombo sulla voce centrale */
  spotlight: { opacity: 0.12, pool: 0.3 },
  /** intensita' del bagliore colorato in basso (0..1) */
  glow: 0.55,
};

export const hexToRgb = (hex: string): [number, number, number] => {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
