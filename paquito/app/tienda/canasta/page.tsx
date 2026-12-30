import type { Metadata } from 'next';
import { Canasta } from '@/components/tienda/Canasta';

export const metadata: Metadata = {
  title: 'Tu canasta | Tienda Paquito life 3D',
  robots: { index: false, follow: false },
  alternates: { canonical: '/tienda/canasta' },
};

export default function CanastaPage() {
  return (
    <main className="tienda__section">
      <p className="eyebrow">Tienda en línea</p>
      <h1 className="section__title">
        Tu <span className="hl">canasta</span>
      </h1>
      <Canasta />
    </main>
  );
}
