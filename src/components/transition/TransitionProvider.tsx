'use client';
import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import gsap from 'gsap';
import { fx, resetFx } from '@/lib/fx';
import { sound } from '@/lib/audio';
import { prefersReducedMotion } from '@/lib/quality';

interface GoOptions {
  /** colore della pagina di destinazione (per la dissolvenza) */
  color?: string;
  /** versione breve (ritorno alla home) */
  short?: boolean;
}

interface Ctx {
  go: (href: string, opts?: GoOptions) => void;
}

const TransCtx = createContext<Ctx | null>(null);

/**
 * Transizione "proiettore" (~1,2 s): la pellicola accelera, lo schermo sfarfalla, compaiono grana,
 * fascio di luce e un lampo, poi si apre la pagina con il suo colore.
 * Lampi (sfarfallii + lampo finale): al massimo 3 al secondo. Con prefers-reduced-motion: solo dissolvenza.
 */
export function TransitionProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const root = useRef<HTMLDivElement>(null);
  const fill = useRef<HTMLDivElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const grain = useRef<HTMLDivElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const busy = useRef(false);
  const waiter = useRef<(() => void) | null>(null);
  const lastPath = useRef(pathname);

  useEffect(() => {
    if (pathname !== lastPath.current) {
      lastPath.current = pathname;
      waiter.current?.();
      waiter.current = null;
    }
  }, [pathname]);

  const go = useCallback(
    (href: string, opts: GoOptions = {}) => {
      if (busy.current || !root.current) return;
      busy.current = true;
      const color = opts.color ?? '#F59E0B';
      const reduced = prefersReducedMotion();
      const r = root.current;
      gsap.set(r, { display: 'block' });
      gsap.set(fill.current, { backgroundColor: color, opacity: 0 });
      gsap.set([beam.current, grain.current, flash.current], { opacity: 0 });

      // attende il cambio di pagina (con un limite di sicurezza)
      const navigated = new Promise<void>((res) => {
        waiter.current = res;
        setTimeout(res, 2500);
      });
      const finish = () => {
        gsap.to(r, {
          opacity: 0,
          duration: reduced ? 0.25 : 0.45,
          ease: 'power1.out',
          onComplete: () => {
            gsap.set(r, { display: 'none', opacity: 1 });
            resetFx();
            busy.current = false;
          },
        });
      };

      if (reduced) {
        gsap.set(r, { opacity: 1 });
        gsap.to(fill.current, {
          opacity: 1,
          duration: 0.25,
          onComplete: () => {
            router.push(href);
            navigated.then(finish);
          },
        });
        return;
      }

      const tl = gsap.timeline();
      if (opts.short) {
        // ritorno: versione breve (~0,5 s), un solo lampo morbido
        sound.startProjector();
        tl.to(grain.current, { opacity: 0.6, duration: 0.2 }, 0)
          .to(beam.current, { opacity: 0.7, scale: 1.2, duration: 0.25, ease: 'power1.in' }, 0)
          .to(flash.current, { opacity: 0.55, duration: 0.07 }, 0.2)
          .to(fill.current, { opacity: 1, duration: 0.12 }, 0.22)
          .call(() => {
            sound.stopProjector(0.15);
            router.push(href);
            navigated.then(finish);
          }, [], 0.3)
          .to(flash.current, { opacity: 0, duration: 0.2 }, 0.3);
        return;
      }

      // versione completa (~1,2 s)
      sound.startProjector();
      tl.to(fx, { speed: 16, duration: 0.7, ease: 'power2.in' }, 0)
        .to(fx, { boost: 1, duration: 0.7, ease: 'power1.in' }, 0)
        // sfarfallio dello schermo: 2 dip + 1 lampo finale = 3 eventi luminosi al secondo al massimo
        .to(fx, { flicker: 0.6, duration: 0.05 }, 0.25)
        .to(fx, { flicker: 0, duration: 0.18 }, 0.3)
        .to(fx, { flicker: 0.6, duration: 0.05 }, 0.6)
        .to(fx, { flicker: 0, duration: 0.18 }, 0.65)
        .to(grain.current, { opacity: 0.75, duration: 0.4 }, 0.35)
        .to(beam.current, { opacity: 0.9, scale: 1.4, duration: 0.55, ease: 'power2.in' }, 0.4)
        .call(() => sound.flash(), [], 0.92)
        .to(flash.current, { opacity: 0.9, duration: 0.08 }, 0.95)
        .to(fill.current, { opacity: 1, duration: 0.12 }, 1.0)
        .call(() => {
          sound.stopProjector(0.2);
          router.push(href);
          navigated.then(finish);
        }, [], 1.1)
        .to(flash.current, { opacity: 0, duration: 0.25 }, 1.1);
    },
    [router],
  );

  return (
    <TransCtx.Provider value={{ go }}>
      {children}
      <div ref={root} className="trans" aria-hidden="true" style={{ display: 'none' }}>
        <div ref={fill} className="trans-fill" />
        <div ref={grain} className="trans-grain" />
        <div ref={beam} className="trans-beam" />
        <div ref={flash} className="trans-flash" />
      </div>
    </TransCtx.Provider>
  );
}

export const useTransition = () => {
  const c = useContext(TransCtx);
  if (!c) throw new Error('TransitionProvider mancante');
  return c;
};
