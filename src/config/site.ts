// Dati fissi del sito. Email/Instagram/Video si modificano dal pannello /admin.
export const SITE = {
  name: 'Nikol Inozemtseva',
  school: 'ITSOS Albe Steiner',
  study: 'Cinema',
};

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || '';
/** Prefisso per file statici in /public (rispetta il basePath di GitHub Pages). */
export const asset = (p: string) => `${BASE_PATH}${p.startsWith('/') ? p : '/' + p}`;
