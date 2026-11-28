'use client';
import { useEffect, useRef } from 'react';
import { VOICES } from '@/config/theme';
import { iconSvg } from '@/icons/icons';
import { Carousel } from './carousel';

const FW = 150; // larghezza di un fotogramma in px

/** Versione 2D senza WebGL: pellicola piatta con le stesse icone e gli stessi comandi. */
export default function Fallback2D({ car }: { car: Carousel }) {
  const strip = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      if (strip.current) {
        const w = FW * 5;
        const x = -(((car.pos % 5) + 5) % 5) * FW;
        strip.current.style.transform = `translateX(${x - w}px)`;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    car.hit = (cx, cy) => {
      const r = wrap.current?.getBoundingClientRect();
      if (!r || cy < r.top || cy > r.bottom) return null;
      const d = Math.round((cx - (r.left + r.width / 2)) / FW);
      return Math.abs(d) <= 3 ? d : null;
    };
    return () => {
      cancelAnimationFrame(raf);
      car.hit = undefined;
    };
  }, [car]);

  const frames = Array.from({ length: 15 }, (_, i) => VOICES[i % 5]);
  return (
    <div ref={wrap} className="fb-wrap">
      <div ref={strip} className="fb-strip" style={{ width: FW * 15 }}>
        {frames.map((v, i) => (
          <div key={i} className="fb-frame" style={{ width: FW }} dangerouslySetInnerHTML={{ __html: `<div class="fb-inner">${iconSvg(v.icon, '#150b05', '#c9872c', 88)}</div>` }} />
        ))}
      </div>
    </div>
  );
}
