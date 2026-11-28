// Esportazione statica: la cartella "out" funziona su GitHub Pages, Vercel e Tophost.
// NEXT_PUBLIC_BASE_PATH: "/nome-repo" su GitHub Pages, vuoto su Vercel e Tophost (dominio principale).
const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'export',
  trailingSlash: true,
  basePath: base,
  assetPrefix: base || undefined,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
