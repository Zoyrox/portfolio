import type { AboutData, ContactsData, Work, WorkImage } from '@/lib/data';
import type { Category } from '@/config/theme';

// DATI DI ESEMPIO: servono solo in modalita' demo (Supabase non configurato).
// Sono segnaposto evidenti, non contenuti reali di Nikol.

const placeholder = (label: string, hue: number, w = 1600, h = 1067) => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},45%,38%)"/><stop offset="1" stop-color="hsl(${(hue + 40) % 360},40%,12%)"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<g fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3"><rect x="${w * 0.08}" y="${h * 0.1}" width="${w * 0.84}" height="${h * 0.8}" rx="8"/><path d="M${w * 0.08} ${h * 0.9} L${w * 0.38} ${h * 0.5} L${w * 0.58} ${h * 0.72} L${w * 0.74} ${h * 0.45} L${w * 0.92} ${h * 0.9}"/></g>
<text x="50%" y="46%" text-anchor="middle" font-family="Georgia,serif" font-size="${h * 0.07}" fill="rgba(255,255,255,.85)" letter-spacing="6">SEGNAPOSTO</text>
<text x="50%" y="56%" text-anchor="middle" font-family="Georgia,serif" font-size="${h * 0.04}" fill="rgba(255,255,255,.6)">${label}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};

const img = (id: string, label: string, hue: number, pos: number, w = 1600, h = 1067): WorkImage => ({
  id,
  url: placeholder(label, hue, w, h),
  path: null,
  size_bytes: null,
  position: pos,
  width: w,
  height: h,
});

const work = (
  id: string,
  category: Category,
  position: number,
  title: string,
  titleEn: string,
  year: number,
  images: WorkImage[],
  video_url: string | null = null,
): Work => ({
  id,
  category,
  title_it: title,
  title_en: titleEn,
  description_it: 'Descrizione di esempio: qui vanno il contesto del progetto, gli strumenti usati e il tuo ruolo.',
  description_en: titleEn === '' ? '' : 'Sample description: project context, tools used and your role go here.',
  year,
  video_url,
  cover_url: null,
  published: true,
  position,
  images,
});

export const SAMPLE_WORKS: Work[] = [
  work('s-f1', 'fotografia', 0, 'Fotografia di esempio 1', 'Sample photo 1', 2025, [img('s-f1a', 'Foto 1', 210, 0), img('s-f1b', 'Foto 1 - dettaglio', 200, 1, 1067, 1600)]),
  work('s-f2', 'fotografia', 1, 'Fotografia di esempio 2', 'Sample photo 2', 2025, [img('s-f2a', 'Foto 2', 190, 0, 1067, 1600)]),
  work('s-f3', 'fotografia', 2, 'Fotografia di esempio 3', 'Sample photo 3', 2024, [img('s-f3a', 'Foto 3', 225, 0)]),
  work('s-c1', 'cinema', 0, 'Cortometraggio di esempio', 'Sample short film', 2025, [], 'https://www.youtube.com/watch?v=aqz-KE-bpKQ'),
  work('s-c2', 'cinema', 1, 'Backstage di esempio', 'Sample behind the scenes', 2024, [img('s-c2a', 'Cinema - fotogramma', 35, 0, 1600, 900)]),
  work('s-g1', 'grafica', 0, 'Locandina di esempio', 'Sample poster', 2025, [img('s-g1a', 'Grafica - locandina', 330, 0, 1067, 1600)]),
  work('s-g2', 'grafica', 1, 'Identità visiva di esempio', 'Sample visual identity', 2024, [img('s-g2a', 'Grafica - logo', 320, 0, 1200, 1200), img('s-g2b', 'Grafica - mockup', 310, 1)]),
];

export const SAMPLE_ABOUT: AboutData = {
  photo_url: placeholder('Foto di Nikol', 270, 900, 1200),
  photo_path: null,
  photo_size: 0,
  bio_it: '[Segnaposto] Qui andrà la tua biografia. Si modifica dal pannello /admin, sezione "Chi sono".',
  bio_en: '[Placeholder] Your biography goes here. Edit it from the /admin panel, "About" section.',
  path: [
    { it: '[Segnaposto] Tappa del percorso 1', en: '[Placeholder] Milestone 1' },
    { it: '[Segnaposto] Tappa del percorso 2', en: '[Placeholder] Milestone 2' },
  ],
  software: ['[Programma 1]', '[Programma 2]', '[Programma 3]'],
};

export const SAMPLE_CONTACTS: ContactsData = {
  email: 'nome@esempio.it',
  instagram: 'https://instagram.com/',
  video: 'https://youtube.com/',
};
