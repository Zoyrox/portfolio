import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/playfair-display';
import '@fontsource-variable/inter';
import './globals.css';
import Providers from '@/components/Providers';
import { SITE, asset } from '@/config/site';

export const metadata: Metadata = {
  title: { default: `${SITE.name} — Portfolio`, template: `%s — ${SITE.name}` },
  description: `Portfolio di ${SITE.name}: cinema, grafica e fotografia.`,
  icons: { icon: asset('/favicon.svg') },
  openGraph: { title: `${SITE.name} — Portfolio`, description: 'Cinema, grafica, fotografia.', type: 'website' },
};

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
