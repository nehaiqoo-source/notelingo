import type { Metadata } from 'next';
import MinaPortfolio from '@/components/portfolio/MinaPortfolio';

export const metadata: Metadata = {
  title: 'Mina -- 3D Creator',
  description:
    'Mina — a 3D creator driven by crafting striking and unforgettable projects. Interactive living portrait, services and selected work.',
};

export default function Page() {
  return <MinaPortfolio />;
}
