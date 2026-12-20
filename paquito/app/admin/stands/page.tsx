import type { Metadata } from 'next';
import { StandGenerator } from '@/components/admin/StandGenerator';

export const metadata: Metadata = {
  title: 'Generador de stands | Paquito life 3D',
  robots: { index: false, follow: false },
};

export default function StandsPage() {
  return <StandGenerator />;
}
