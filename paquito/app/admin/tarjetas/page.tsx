import type { Metadata } from 'next';
import { PrintCards } from '@/components/admin/PrintCards';

export const metadata: Metadata = {
  title: 'Tarjetitas para imprimir | Paquito life 3D',
  robots: { index: false, follow: false },
};

export default function TarjetasPage() {
  return <PrintCards />;
}
