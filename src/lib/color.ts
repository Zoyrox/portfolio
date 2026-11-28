// Colore dominante di un'immagine (per far "respirare" il bagliore del portfolio).
const cache = new Map<string, Promise<string | null>>();

const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('');

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) return [l * 255, l * 255, l * 255];
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const f = (t: number) => {
    if (t < 0) t += 1;
    if (t > 1) t -= 1;
    if (t < 1 / 6) return p + (q - p) * 6 * t;
    if (t < 1 / 2) return q;
    if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
    return p;
  };
  return [f(h + 1 / 3) * 255, f(h) * 255, f(h - 1 / 3) * 255];
}

/** Restituisce un colore esadecimale vivace, oppure null (immagine grigia o non leggibile). */
export function dominantColor(url: string | null | undefined): Promise<string | null> {
  if (!url) return Promise.resolve(null);
  const hit = cache.get(url);
  if (hit) return hit;
  const p = new Promise<string | null>((resolve) => {
    const im = new Image();
    if (!url.startsWith('data:')) im.crossOrigin = 'anonymous';
    im.onload = () => {
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 24;
        const g = c.getContext('2d', { willReadFrequently: true })!;
        g.drawImage(im, 0, 0, 24, 24);
        const d = g.getImageData(0, 0, 24, 24).data;
        let R = 0;
        let G = 0;
        let B = 0;
        let W = 0;
        for (let i = 0; i < d.length; i += 4) {
          const [, s, l] = rgbToHsl(d[i], d[i + 1], d[i + 2]);
          const w = Math.pow(s, 1.3) * (0.15 + (1 - Math.abs(2 * l - 1)));
          R += d[i] * w;
          G += d[i + 1] * w;
          B += d[i + 2] * w;
          W += w;
        }
        if (W < 0.8) return resolve(null);
        const [h, s, l] = rgbToHsl(R / W, G / W, B / W);
        const [r, gg, b] = hslToRgb(h, Math.min(1, s * 1.3 + 0.1), Math.min(0.58, Math.max(0.42, l)));
        resolve(toHex(r, gg, b));
      } catch {
        resolve(null); // immagine "tainted" (CORS): si usa il colore della categoria
      }
    };
    im.onerror = () => resolve(null);
    im.src = url;
  });
  cache.set(url, p);
  return p;
}
