'use client';
import PageFrame from '@/components/ui/PageFrame';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { SITE } from '@/config/site';

export default function AboutPage() {
  const { about, loading } = useSite();
  const { t, pick } = useLang();
  const bio = pick(about.bio_it, about.bio_en);
  return (
    <PageFrame voice="chi-sono">
      <article className="about">
        <div className="about-photo">
          {about.photo_url ? <img src={about.photo_url} alt={SITE.name} /> : <div className="ph-person" aria-hidden="true" />}
        </div>
        <div className="about-text">
          <h1 className="serif">{SITE.name}</h1>
          <p className="sub">
            {SITE.school} · {SITE.study}
          </p>
          {loading && !bio ? <p>{t('loading')}</p> : bio ? <p className="bio">{bio}</p> : <p className="bio muted">[Segnaposto] Biografia non ancora inserita.</p>}
          {about.path.length > 0 && (
            <>
              <h3>{t('path')}</h3>
              <ul className="timeline">
                {about.path.map((p, i) => (
                  <li key={i}>{pick(p.it, p.en)}</li>
                ))}
              </ul>
            </>
          )}
          {about.software.length > 0 && (
            <>
              <h3>{t('software')}</h3>
              <ul className="chips">
                {about.software.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </article>
    </PageFrame>
  );
}
