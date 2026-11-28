'use client';
import PageFrame from '@/components/ui/PageFrame';
import { useSite } from '@/lib/DataProvider';
import { useLang } from '@/lib/i18n';
import { SITE } from '@/config/site';

const ensureUrl = (v: string) => (/^https?:\/\//i.test(v) ? v : `https://${v}`);

export default function ContactsPage() {
  const { contacts } = useSite();
  const { t } = useLang();
  // nessun modulo: solo link; quelli vuoti vengono nascosti
  const links = [
    contacts.email.trim() && { label: t('email'), text: contacts.email.trim(), href: `mailto:${contacts.email.trim()}` },
    contacts.instagram.trim() && { label: t('instagram'), text: contacts.instagram.trim().replace(/^https?:\/\/(www\.)?/, ''), href: ensureUrl(contacts.instagram.trim()) },
    contacts.video.trim() && { label: t('video'), text: contacts.video.trim().replace(/^https?:\/\/(www\.)?/, ''), href: ensureUrl(contacts.video.trim()) },
  ].filter(Boolean) as { label: string; text: string; href: string }[];
  return (
    <PageFrame voice="contatti">
      <article className="contacts">
        <dl className="card">
          <div>
            <dt>{t('name')}</dt>
            <dd className="serif">{SITE.name}</dd>
          </div>
          <div>
            <dt>{t('school')}</dt>
            <dd>{SITE.school}</dd>
          </div>
          <div>
            <dt>{t('study')}</dt>
            <dd>{SITE.study}</dd>
          </div>
        </dl>
        {links.length > 0 && (
          <ul className="links">
            {links.map((l) => (
              <li key={l.label}>
                <a href={l.href} target={l.href.startsWith('mailto:') ? undefined : '_blank'} rel="noopener noreferrer">
                  <span>{l.label}</span>
                  <b>{l.text}</b>
                </a>
              </li>
            ))}
          </ul>
        )}
      </article>
    </PageFrame>
  );
}
