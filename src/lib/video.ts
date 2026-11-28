export interface VideoInfo {
  provider: 'youtube' | 'vimeo';
  id: string;
  embed: string;
  /** miniatura calcolabile senza chiamate (solo YouTube) */
  thumb: string | null;
}

/** Riconosce solo link YouTube o Vimeo. Restituisce null per qualsiasi altro indirizzo. */
export function parseVideo(raw: string | null | undefined): VideoInfo | null {
  if (!raw) return null;
  let u: URL;
  try {
    u = new URL(raw.trim());
  } catch {
    return null;
  }
  const host = u.hostname.replace(/^www\./, '');
  if (host === 'youtu.be') {
    const id = u.pathname.slice(1).split('/')[0];
    return id ? yt(id) : null;
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
    if (u.pathname === '/watch') {
      const id = u.searchParams.get('v');
      return id ? yt(id) : null;
    }
    const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{6,})/);
    return m ? yt(m[2]) : null;
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const m = u.pathname.match(/(\d{5,})/);
    if (!m) return null;
    const h = u.searchParams.get('h') || u.pathname.split('/').filter(Boolean)[1];
    const hash = h && !/^\d+$/.test(h) ? `?h=${h}&autoplay=1` : '?autoplay=1';
    return { provider: 'vimeo', id: m[1], embed: `https://player.vimeo.com/video/${m[1]}${hash}`, thumb: null };
  }
  return null;
}

const yt = (id: string): VideoInfo => ({
  provider: 'youtube',
  id,
  embed: `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`,
  thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`,
});

/** Miniatura Vimeo tramite oEmbed (CORS abilitato). Da usare nel pannello admin al salvataggio. */
export async function fetchVimeoThumb(url: string): Promise<string | null> {
  try {
    const r = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`);
    if (!r.ok) return null;
    const j = await r.json();
    return (j.thumbnail_url as string) || null;
  } catch {
    return null;
  }
}
