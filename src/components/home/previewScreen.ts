import * as THREE from 'three';
import { VOICES } from '@/config/theme';
import { iconSvg } from '@/icons/icons';

export interface PreviewData {
  /** copertine per le 3 categorie (indici 0..2 delle voci) */
  covers: string[][];
  aboutPhoto: string | null;
  name: string;
  school: string;
  study: string;
  emptyText: string;
}

const SLIDE_SECONDS = 2.6;
const FADE = 0.45;

/** Schermo del portatile: anteprima della voce centrale, disegnata su canvas e usata come texture. */
export class PreviewScreen {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private cache = new Map<string, HTMLImageElement | 'err' | 'load'>();
  private lastKey = '';
  private lastDraw = 0;

  constructor(private w = 1280, private h = 800) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = w;
    this.canvas.height = h;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = 4;
  }

  private img(url: string): HTMLImageElement | null {
    const c = this.cache.get(url);
    if (c instanceof HTMLImageElement) return c;
    if (c) return null;
    this.cache.set(url, 'load');
    const im = new Image();
    if (!url.startsWith('data:')) im.crossOrigin = 'anonymous';
    im.onload = () => {
      this.cache.set(url, im);
      this.lastKey = ''; // forza il ridisegno
    };
    im.onerror = () => this.cache.set(url, 'err');
    im.src = url;
    return null;
  }

  private contain(im: HTMLImageElement, alpha: number) {
    const { ctx, w, h } = this;
    const pad = 36;
    const s = Math.min((w - pad * 2) / im.width, (h - pad * 2) / im.height);
    const dw = im.width * s;
    const dh = im.height * s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(im, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.globalAlpha = 1;
  }

  update(index: number, time: number, d: PreviewData) {
    const v = VOICES[index];
    const isCat = index <= 2;
    const covers = isCat ? d.covers[index] ?? [] : [];
    const slide = covers.length ? Math.floor(time / SLIDE_SECONDS) % covers.length : 0;
    const key = `${index}|${slide}|${covers.length}|${d.aboutPhoto ?? ''}|${d.name}`;
    const phase = covers.length > 1 ? (time % SLIDE_SECONDS) / SLIDE_SECONDS : 0;
    const fading = covers.length > 1 && phase > 1 - FADE / SLIDE_SECONDS;
    // ridisegno: al cambio di contenuto, durante la dissolvenza, oppure ogni 250 ms per la grana
    const now = performance.now();
    if (key === this.lastKey && !fading && now - this.lastDraw < 250) return false;
    this.lastKey = key;
    this.lastDraw = now;

    const { ctx, w, h } = this;
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, v.color + 'aa');
    bg.addColorStop(1, '#070504');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    if (isCat) {
      if (!covers.length) {
        ctx.fillStyle = 'rgba(255,240,215,.75)';
        ctx.textAlign = 'center';
        ctx.font = '600 44px serif';
        ctx.fillText(d.emptyText, w / 2, h / 2 + 10);
      } else {
        const a = this.img(covers[slide]);
        if (a) this.contain(a, 1);
        if (fading) {
          const b = this.img(covers[(slide + 1) % covers.length]);
          if (b) this.contain(b, (phase - (1 - FADE / SLIDE_SECONDS)) / (FADE / SLIDE_SECONDS));
        }
      }
    } else if (index === 3) {
      const a = d.aboutPhoto ? this.img(d.aboutPhoto) : null;
      if (a) this.contain(a, 1);
      else {
        ctx.fillStyle = 'rgba(235,225,255,.8)';
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.38, h * 0.16, 0, 7);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(w * 0.3, h);
        ctx.bezierCurveTo(w * 0.3, h * 0.62, w * 0.7, h * 0.62, w * 0.7, h);
        ctx.fill();
      }
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.font = '700 92px "Playfair Display", serif';
      ctx.fillText(d.name, w / 2, h * 0.42);
      ctx.fillStyle = 'rgba(220,255,248,.9)';
      ctx.font = '500 52px "Playfair Display", serif';
      ctx.fillText(d.school, w / 2, h * 0.6);
      ctx.fillText(d.study, w / 2, h * 0.72);
    }

    // effetto schermo: linee di scansione, vignetta e grana leggera
    ctx.fillStyle = 'rgba(0,0,0,.07)';
    for (let y = 0; y < h; y += 4) ctx.fillRect(0, y, w, 1);
    const vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.85);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,.45)');
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = `rgba(255,255,255,${Math.random() * 0.08})`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    this.texture.needsUpdate = true;
    return true;
  }

  dispose() {
    this.texture.dispose();
  }
}

// utilita' per l'anteprima 2D (fallback senza WebGL)
export const voiceIconSvg = (i: number, c: string, k: string, size: number) => iconSvg(VOICES[i].icon, c, k, size);
