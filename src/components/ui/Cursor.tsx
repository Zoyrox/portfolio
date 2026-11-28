'use client';
import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Cursore a mirino (solo con mouse). Si ingrandisce sugli elementi cliccabili; nel pannello admin e' disattivato. */
export default function Cursor() {
  const path = usePathname();
  useEffect(() => {
    if (!matchMedia('(pointer: fine)').matches || path.startsWith('/admin')) return;
    const root = document.documentElement;
    root.classList.add('has-cursor');
    const el = document.createElement('div');
    el.className = 'cur';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<svg class="cur-ring" viewBox="-20 -20 40 40" width="40" height="40"><circle r="13" fill="none" stroke="currentColor" stroke-width="1.2"/><path d="M0 -19v8M0 11v8M-19 0h8M11 0h8" stroke="currentColor" stroke-width="1.4"/></svg><i class="cur-dot"></i>';
    document.body.appendChild(el);
    const ring = el.querySelector('.cur-ring') as SVGElement;
    const dot = el.querySelector('.cur-dot') as HTMLElement;
    let x = -100;
    let y = -100;
    let rx = -100;
    let ry = -100;
    let raf = 0;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX;
      y = e.clientY;
      el.style.opacity = '1';
      const t = e.target as HTMLElement | null;
      el.classList.toggle('hot', !!t?.closest('a,button,[role="button"],input,[data-hover],.wv-proj-btn'));
    };
    const down = () => el.classList.add('down');
    const up = () => el.classList.remove('down');
    const leave = () => (el.style.opacity = '0');
    const loop = () => {
      rx += (x - rx) * 0.22;
      ry += (y - ry) * 0.22;
      ring.style.transform = `translate3d(${rx - 20}px, ${ry - 20}px, 0)`;
      dot.style.transform = `translate3d(${x - 3}px, ${y - 3}px, 0)`;
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.addEventListener('pointerleave', leave);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.removeEventListener('pointerleave', leave);
      root.classList.remove('has-cursor', 'loupe-on');
      el.remove();
    };
  }, [path]);
  return null;
}
