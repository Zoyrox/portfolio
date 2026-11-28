import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="page-center">
      <h1 className="serif big">404</h1>
      <p>Pagina non trovata.</p>
      <Link href="/" className="btn">
        Torna alla home
      </Link>
    </main>
  );
}
