'use client';
import { useEffect, useRef, useState } from 'react';
import { SITE } from '@/config/site';
import { prefersReducedMotion } from '@/lib/quality';

const KEY = 'portfolio:leader';

/**
 * Conto alla rovescia da pellicola (5-4-3-2-1) mostrato mentre la scena 3D si prepara.
 * Compare una sola volta per sessione; sparisce con una dissolvenza quando `done` diventa true.
 */
export default function Leader({ done }: { done: boolean }) {
  const [state, setState] = useState<'init' | 'show' | 'fade' | 'gone'>('init');
  const [n, setN] = useState(5);
  const t0 = useRef(0);
  const reduced = useRef(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem(KEY) === '1';
      sessionStorage.setItem(KEY, '1');
    } catch {}
    reduced.current = prefersReducedMotion();
    if (seen) setState('gone');
    else {
      t0.current = performance.now();
      setState('show');
    }
  }, []);

  useEffect(() => {
    if (state !== 'show' || reduced.current) return;
    const id = setInterval(() => setN((x) => (x > 1 ? x - 1 : 1)), 620);
    return () => clearInterval(id);
  }, [state]);

  useEffect(() => {
    if (state !== 'show' || !done) return;
    const wait = Math.max(0, 1800 - (performance.now() - t0.current));
    const a = setTimeout(() => setState('fade'), wait);
    return () => clearTimeout(a);
  }, [state, done]);

  useEffect(() => {
    if (state !== 'fade') return;
    const b = setTimeout(() => setState('gone'), 700);
    return () => clearTimeout(b);
  }, [state]);

  if (state === 'init' || state === 'gone') return null;
  return (
    <div className={`leader ${state === 'fade' ? 'out' : ''}`} aria-hidden="true">
      <div className="ld-scratch s1" />
      <div className="ld-scratch s2" />
      <div className="ld-scratch s3" />
      <div className="ld-disc">
        <div className="ld-sweep" />
        <svg viewBox="-100 -100 200 200" className="ld-svg">
          <circle r="86" fill="none" stroke="currentColor" strokeWidth="1.2" />
          <circle r="64" fill="none" stroke="currentColor" strokeWidth="0.8" />
          <path d="M-100 0H100M0 -100V100" stroke="currentColor" strokeWidth="0.8" />
          <path d="M-96 0h14M82 0h14M0 -96v14M0 82v14" stroke="currentColor" strokeWidth="3" />
        </svg>
        <div className="ld-num serif" key={n}>
          {n}
        </div>
      </div>
      <div className="ld-cap">
        <b className="serif">{SITE.name}</b>
        <span>35 MM · 24 FPS</span>
      </div>
    </div>
  );
}
