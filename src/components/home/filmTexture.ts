import * as THREE from 'three';
import { THEME, VOICES } from '@/config/theme';
import { loadIconImage } from '@/icons/icons';

const { height: HF, pitch: PF } = THEME.film;
const PPU = 92; // pixel per unita' di scena
export const FRAME_COUNT = VOICES.length;

/** Disegna un periodo della pellicola (5 fotogrammi, uno per voce) con perforazioni trasparenti. */
export async function paintFilmTexture(maxAniso = 8, small = false): Promise<THREE.CanvasTexture> {
  const ppu = small ? 56 : PPU;
  const P = THEME.filmPalette;
  const cw = Math.round(FRAME_COUNT * PF * ppu);
  const ch = Math.round(HF * ppu);
  const cv = document.createElement('canvas');
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext('2d')!;
  g.fillStyle = P.base;
  g.fillRect(0, 0, cw, ch);
  const bg = g.createLinearGradient(0, 0, 0, ch);
  bg.addColorStop(0, P.sheen);
  bg.addColorStop(0.5, 'rgba(0,0,0,0)');
  bg.addColorStop(1, P.sheen);
  g.fillStyle = bg;
  g.fillRect(0, 0, cw, ch);

  const icons = await Promise.all(VOICES.map((v) => loadIconImage(v.icon, P.icon, P.hole)));

  for (let i = 0; i < FRAME_COUNT; i++) {
    const x0 = i * PF * ppu;
    const fx = x0 + 0.42 * ppu;
    const fw = (PF - 0.84) * ppu;
    const fy = 2.55 * ppu;
    const fh = (HF - 5.1) * ppu;
    // finestra del fotogramma: trasparente + ambra semitrasparente
    g.save();
    g.globalCompositeOperation = 'destination-out';
    g.beginPath();
    g.roundRect(fx, fy, fw, fh, 10);
    g.fill();
    g.restore();
    const gr = g.createLinearGradient(fx, fy, fx + fw, fy + fh);
    gr.addColorStop(0, P.w0);
    gr.addColorStop(0.55, P.w1);
    gr.addColorStop(1, P.w2);
    g.fillStyle = gr;
    g.beginPath();
    g.roundRect(fx, fy, fw, fh, 10);
    g.fill();
    // fantasma di fotografia sfocata
    g.save();
    g.beginPath();
    g.roundRect(fx, fy, fw, fh, 10);
    g.clip();
    g.filter = 'blur(14px)';
    g.fillStyle = 'rgba(40,20,6,.35)';
    g.beginPath();
    g.moveTo(fx, fy + fh);
    g.lineTo(fx + fw * (0.25 + 0.1 * i), fy + fh * 0.35);
    g.lineTo(fx + fw * 0.7, fy + fh * 0.75);
    g.lineTo(fx + fw, fy + fh * (0.3 + 0.1 * (i % 3)));
    g.lineTo(fx + fw, fy + fh);
    g.fill();
    g.restore();
    // icona
    const isz = fh * 0.74;
    g.save();
    g.shadowColor = 'rgba(255,200,120,.35)';
    g.shadowBlur = 18;
    g.drawImage(icons[i], fx + fw / 2 - isz / 2, fy + fh / 2 - isz / 2, isz, isz);
    g.restore();
    // numero di fotogramma e stampa di bordo
    g.fillStyle = P.print1;
    g.font = `700 ${Math.round(0.28 * ppu)}px monospace`;
    g.fillText(String(i + 1).padStart(2, '0') + '▸', fx + 14, fy + 0.37 * ppu);
    g.fillStyle = P.print2;
    g.font = `700 ${Math.round(0.22 * ppu)}px monospace`;
    g.fillText('SAFETY FILM  ' + (5063 + i) + '   ▸' + (i + 1) + 'A', x0 + 1.0 * ppu, 2.25 * ppu);
    g.fillText('▸' + (i + 1) + '   ◂' + (i + 1), x0 + 3.5 * ppu, HF * ppu - 1.8 * ppu + 8);
    // perforazioni
    g.save();
    g.globalCompositeOperation = 'destination-out';
    for (let p = 0; p < 4; p++) {
      const px = x0 + (p + 0.5) * (PF / 4) * ppu - 0.7 * ppu;
      for (const py of [0.55 * ppu, (HF - 0.55 - 1.15) * ppu]) {
        g.beginPath();
        g.roundRect(px, py, 1.4 * ppu, 1.15 * ppu, 0.3 * ppu);
        g.fill();
      }
    }
    g.restore();
  }
  // graffi e polvere
  for (let i = 0; i < 90; i++) {
    g.strokeStyle = `rgba(255,235,200,${Math.random() * 0.22})`;
    g.lineWidth = Math.random() * 2 + 0.5;
    const x = Math.random() * cw;
    g.beginPath();
    g.moveTo(x, Math.random() * ch * 0.4);
    g.lineTo(x + (Math.random() - 0.5) * 8, ch * (0.5 + Math.random() * 0.5));
    g.stroke();
  }
  for (let i = 0; i < 700; i++) {
    g.fillStyle = `rgba(255,225,170,${Math.random() * 0.35})`;
    g.fillRect(Math.random() * cw, Math.random() * ch, Math.random() * 3 + 1, Math.random() * 3 + 1);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}
