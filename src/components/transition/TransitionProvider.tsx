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
      const reduced = prefersReducedMotion();
      const r = root.current;
      gsap.set(r, { display: 'block', opacity: 1 });
      gsap.set(fill.current, { backgroundColor: reduced ? '#000' : '#fff4de', opacity: 0 });
      gsap.set([beam.current, grain.current, flash.current], { opacity: 0 });

      // attende il cambio di pagina e che la nuova scena sia pronta (con un limite di sicurezza)
      const navigated = new Promise<void>((res) => {
        waiter.current = res;
        setTimeout(res, 2500);
      });
      const ready = new Promise<void>((res) => {
        fx.pageReady = res;
        setTimeout(res, 3500);
      });
      const finish = async () => {
        await ready;
        fx.pageReady = null;
        fx.startEnter?.();
        fx.startEnter = null;
        gsap.to(r, {
          opacity: 0,
          duration: reduced ? 0.25 : 0.5,
          ease: 'power1.out',
          onComplete: () => {
            gsap.set(r, { display: 'none', opacity: 1 });
            resetFx();
            fx.entering = false;
            busy.current = false;
          },
        });
      };
      const push = () => {
        router.push(href);
        navigated.then(finish);
      };

      if (reduced) {
        fx.entering = false;
        gsap.to(fill.current, { opacity: 1, duration: 0.25, onComplete: push });
        return;
      }

      const tl = gsap.timeline();
      if (opts.short) {
        // ritorno alla home: versione breve (~0,5 s), un solo lampo morbido
        fx.entering = false;
        sound.startProjector();
        tl.to(grain.current, { opacity: 0.6, duration: 0.2 }, 0)
          .to(flash.current, { opacity: 0.7, duration: 0.08 }, 0.2)
          .to(fill.current, { opacity: 1, duration: 0.12 }, 0.22)
          .call(() => {
            sound.stopProjector(0.15);
            push();
          }, [], 0.3)
          .to(flash.current, { opacity: 0, duration: 0.2 }, 0.3);
        return;
      }

      // versione completa (~1,2 s): la pellicola gira veloce, lampo, poi il portfolio
      fx.entering = true;
      sound.startProjector();
      // la pellicola accelera e gira veloce (il bagliore cambia colore voce dopo voce), con una lieve spinta in avanti
      tl.to(fx, { speed: 18, duration: 0.8, ease: 'power2.in' }, 0)
        .to(fx, { dolly: 0.6, duration: 1.0, ease: 'none' }, 0)
        .to(fx, { boost: 1, duration: 1.0, ease: 'power1.in' }, 0)
        // 2 sfarfallii leggeri + 1 lampo finale = al massimo 3 eventi luminosi al secondo
        .to(fx, { flicker: 0.6, duration: 0.05 }, 0.25)
        .to(fx, { flicker: 0, duration: 0.18 }, 0.3)
        .to(fx, { flicker: 0.6, duration: 0.05 }, 0.6)
        .to(fx, { flicker: 0, duration: 0.18 }, 0.65)
        .to(grain.current, { opacity: 0.6, duration: 0.5 }, 0.4)
        .call(() => sound.flash(), [], 0.9)
        .to(flash.current, { opacity: 0.95, duration: 0.08 }, 0.92)
        .to(fill.current, { opacity: 1, duration: 0.1 }, 1.0)
        .call(() => {
          sound.stopProjector(0.2);
          push();
        }, [], 1.08)
        .to(flash.current, { opacity: 0, duration: 0.2 }, 1.1);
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
