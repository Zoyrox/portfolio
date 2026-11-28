import { notFound } from 'next/navigation';
import { CATEGORIES, type Category } from '@/config/theme';
import PortfolioStage from '@/components/work/PortfolioStage';

export const dynamicParams = false;

export function generateStaticParams() {
  return CATEGORIES.map((categoria) => ({ categoria }));
}

export default async function Page({ params }: { params: Promise<{ categoria: string }> }) {
  const { categoria } = await params;
  if (!(CATEGORIES as readonly string[]).includes(categoria)) notFound();
  return <PortfolioStage categoria={categoria as Category} />;
}
