export type Quality = 'high' | 'low';

export function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

/** Sceglie la qualita' iniziale. Si puo' forzare con ?q=low o ?q=high. */
export function detectQuality(): Quality {
  const forced = new URLSearchParams(location.search).get('q');
  if (forced === 'low' || forced === 'high') return forced;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const coarse = matchMedia('(pointer: coarse)').matches || innerWidth < 768;
  const weak = (nav.hardwareConcurrency ?? 8) <= 4 || (nav.deviceMemory ?? 8) <= 3;
  return coarse && weak ? 'low' : 'high';
}

export const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
