'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { VOICES, type Category } from '@/config/theme';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import PageFrame from '@/components/ui/PageFrame';
import { iconSvg } from '@/icons/icons';
import WorkScreen from './WorkScreen';

/** Pagina di categoria: un lavoro per schermata, scorrimento verticale con aggancio, contatore "2/8". */
export default function CategoryPage({ categoria }: { categoria: Category }) {
  const { works, loading } = useSite();
  const { t } = useLang();
  const list = useMemo(() => works.filter((w) => w.category === categoria).sort((a, b) => a.position - b.position), [works, categoria]);
  const voice = VOICES.find((v) => v.id === categoria)!;
  const [cur, setCur] = useState(1);
  const body = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = body.current?.querySelector('.pf-body');
    if (!root || !list.length) return;
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((e) => {
          if (e.isIntersecting && e.intersectionRatio > 0.55) setCur(Number((e.target as HTMLElement).dataset.i) + 1);
        });
      },
      { root, threshold: [0.55] },
    );
    root.querySelectorAll('.work-holder').forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, [list]);

  // frecce su/giu' per passare da un lavoro all'altro
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const root = body.current?.querySelector('.pf-body') as HTMLElement | null;
      if (!root || (e.target as HTMLElement)?.closest?.('input,textarea,iframe')) return;
      if (e.key === 'ArrowDown' || e.key === 'PageDown') {
        e.preventDefault();
        root.scrollBy({ top: root.clientHeight, behavior: 'smooth' });
      } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
        e.preventDefault();
        root.scrollBy({ top: -root.clientHeight, behavior: 'smooth' });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const counter = list.length ? (
    <span className="counter" aria-label={`${cur} ${t('of')} ${list.length}`}>
      {Math.min(cur, list.length)}/{list.length}
    </span>
  ) : null;

  return (
    <div ref={body} style={{ display: 'contents' }}>
      <PageFrame voice={categoria} counter={counter}>
        {list.length === 0 ? (
          <div className="empty">
            <div className="empty-icon" dangerouslySetInnerHTML={{ __html: iconSvg(voice.icon, 'currentColor', 'transparent', 84) }} />
            <h2 className="serif">{loading ? t('loading') : t('emptyTitle')}</h2>
            {!loading && <p>{t('emptyText')}</p>}
          </div>
        ) : (
          list.map((w, i) => (
            <div key={w.id} className="work-holder" data-i={i}>
              <WorkScreen work={w} />
            </div>
          ))
        )}
      </PageFrame>
    </div>
  );
}
