'use client';
import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { VOICES } from '@/config/theme';
import { useLang } from '@/lib/i18n';
import { prefersReducedMotion } from '@/lib/quality';

const mod = (i: number) => ((i % 5) + 5) % 5;

/** Titolo della voce centrale con animazione a scorrimento (le voci vicine restano come ombre). */
export default function TitleRoll({ idx, dir }: { idx: number; dir: number }) {
  const { t } = useLang();
  const main = useRef<HTMLDivElement>(null);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    if (!main.current || prefersReducedMotion()) return;
    gsap.fromTo(
      main.current,
      { yPercent: 70 * dir, opacity: 0, filter: 'blur(5px)' },
      { yPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 0.55, ease: 'power3.out' },
    );
  }, [idx, dir]);

  const prev = VOICES[mod(idx - 1)].id;
  const next = VOICES[mod(idx + 1)].id;
  return (
    <div className="title" aria-live="polite">
      <div className="ghost">{t(`voice.${prev}`)}</div>
      <div className="mask">
        <div ref={main} className="main" key="m">
          {t(`voice.${VOICES[idx].id}`)}
        </div>
      </div>
      <div className="ghost">{t(`voice.${next}`)}</div>
    </div>
  );
}
