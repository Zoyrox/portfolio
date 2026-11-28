import type { IconId } from '@/config/theme';

// Icone SVG originali (box 100x100). c = colore principale, k = colore dei dettagli/fori.
const P: Record<IconId, (c: string, k: string) => string> = {
  // mani che tengono una fotocamera
  foto: (c, k) =>
    `<rect x="22" y="38" width="56" height="32" rx="6" fill="${c}"/><rect x="40" y="30" width="20" height="9" rx="3" fill="${c}"/><circle cx="50" cy="54" r="13" fill="${k}"/><circle cx="50" cy="54" r="7" fill="${c}"/><path d="M6 62 C10 50 24 46 30 52 L34 70 C28 82 12 84 6 74 Z" fill="${c}"/><path d="M94 62 C90 50 76 46 70 52 L66 70 C72 82 88 84 94 74 Z" fill="${c}"/>`,
  // cinepresa vintage con due bobine
  cinema: (c, k) =>
    `<circle cx="38" cy="30" r="17" fill="${c}"/><circle cx="38" cy="30" r="6" fill="${k}"/><circle cx="68" cy="30" r="17" fill="${c}"/><circle cx="68" cy="30" r="6" fill="${k}"/><rect x="30" y="46" width="48" height="36" rx="4" fill="${c}"/><rect x="40" y="54" width="18" height="16" rx="2" fill="${k}"/><path d="M30 56 L10 52 L10 78 L30 74 Z" fill="${c}"/><circle cx="68" cy="64" r="5" fill="${k}"/>`,
  // strumento penna con curva di Bezier
  grafica: (c, k) =>
    `<path d="M50 26 L68 56 L60 82 L40 82 L32 56 Z" fill="${c}"/><circle cx="50" cy="56" r="5" fill="${k}"/><path d="M50 61 L50 82" stroke="${k}" stroke-width="3"/><path d="M10 72 C10 8 90 8 90 72" fill="none" stroke="${c}" stroke-width="3"/><rect x="4" y="66" width="12" height="12" fill="${c}"/><rect x="84" y="66" width="12" height="12" fill="${c}"/><path d="M10 72 L10 36 M90 72 L90 36" stroke="${c}" stroke-width="2"/><circle cx="10" cy="34" r="4" fill="${c}"/><circle cx="90" cy="34" r="4" fill="${c}"/>`,
  // persona
  chi: (c) => `<circle cx="50" cy="34" r="17" fill="${c}"/><path d="M16 86 C16 56 84 56 84 86 Z" fill="${c}"/>`,
  // busta
  contatti: (c, k) =>
    `<rect x="12" y="26" width="76" height="50" rx="5" fill="${c}"/><path d="M14 30 L50 58 L86 30" fill="none" stroke="${k}" stroke-width="4" stroke-linejoin="round"/><path d="M14 74 L38 50 M86 74 L62 50" stroke="${k}" stroke-width="3"/>`,
};

export const iconInner = (id: IconId, c: string, k: string) => P[id](c, k);

export const iconSvg = (id: IconId, c: string, k: string, size = 120) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="${size}" height="${size}">${P[id](c, k)}</svg>`;

/** Carica un'icona come immagine (per disegnarla su canvas / texture 3D). */
export const loadIconImage = (id: IconId, c: string, k: string, size = 300): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(iconSvg(id, c, k, size));
  });
