'use client';
import { useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { SITE } from '@/config/site';
import { sound } from '@/lib/audio';
import { prefersReducedMotion } from '@/lib/quality';
import FilmShell from './FilmShell';

const ensureUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

function ContactsContent({ play }: { play: boolean }) {
  const { contacts } = useSite();
  const { t, lang } = useLang();
  const stick = useRef<HTMLDivElement>(null);
  const board = useRef<HTMLDivElement>(null);
  const links = useRef<HTMLUListElement>(null);
  const done = useRef(false);

  // nessun modulo: solo link; quelli vuoti vengono nascosti
  const items = [
    contacts.email.trim() && { label: t('email'), text: contacts.email.trim(), href: `mailto:${contacts.email.trim()}` },
    contacts.instagram.trim() && { label: t('instagram'), text: contacts.instagram.trim().replace(/^https?:\/\/(www\.)?/, ''), href: ensureUrl(contacts.instagram.trim()) },
    contacts.video.trim() && { label: t('video'), text: contacts.video.trim().replace(/^https?:\/\/(www\.)?/, ''), href: ensureUrl(contacts.video.trim()) },
  ].filter(Boolean) as { label: string; text: string; href: string }[];

  useLayoutEffect(() => {
    const s = stick.current;
    const b = board.current;
    const l = links.current;
    if (!s || !b || !l) return;
    if (!play) {
      gsap.set(b, { opacity: 0 });
      gsap.set(s, { rotation: -24, transformOrigin: '0% 100%' });
      gsap.set(l.children, { opacity: 0 });
      return;
    }
    if (prefersReducedMotion()) {
      gsap.set(b, { opacity: 1, y: 0 });
      gsap.set(s, { rotation: 0, transformOrigin: '0% 100%' });
      gsap.set(l.children, { opacity: 1, y: 0 });
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(b, { opacity: 0, y: 40, scale: 0.92, filter: 'blur(8px)' }, { opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', duration: 0.9, ease: 'power3.out', delay: 0.1 });
      gsap.fromTo(s, { rotation: -24, transformOrigin: '0% 100%' }, {
        rotation: 0, duration: 0.42, ease: 'power3.in', delay: 0.85,
        onComplete: () => {
          if (!done.current) {
            done.current = true;
            sound.clap();
          }
        },
      });
      gsap.fromTo(l.children, { opacity: 0, y: 22 }, { opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out', delay: 1.3 });
    });
    return () => ctx.revert();
  }, [play, items.length]);

  return (
    <article className="fs-contacts">
      <div className="ciak" ref={board}>
        <div className="ciak-top">
          <div className="ciak-stick" ref={stick} />
          <div className="ciak-base" />
        </div>
        <dl className="ciak-board">
          <div>
            <dt>{t('name')}</dt>
            <dd className="serif">{SITE.name}</dd>
          </div>
          <div>
            <dt>{lang === 'it' ? 'Titolo' : 'Title'}</dt>
            <dd className="serif">{lang === 'it' ? 'Parliamone' : 'Let’s talk'}</dd>
          </div>
          <div>
            <dt>{lang === 'it' ? 'Genere' : 'Genre'}</dt>
            <dd>Cinema · Grafica · Fotografia</dd>
          </div>
          <div className="ciak-take">
            <span>SCENA 1</span>
            <span>RIPRESA 1</span>
            <span>24 FPS</span>
          </div>
        </dl>
      </div>
      {items.length > 0 && (
        <ul className="fs-links" ref={links}>
          {items.map((l) => (
            <li key={l.label}>
              <a href={l.href} target={l.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer" data-hover>
                <span>{l.label}</span>
                <b>{l.text}</b>
              </a>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

export default function ContactsPage() {
  return <FilmShell voice="contatti" covers={[]}>{(play) => <ContactsContent play={play} />}</FilmShell>;
}
