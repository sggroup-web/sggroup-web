import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { Services } from '@/components/Services';
import { Gallery } from '@/components/Gallery';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Impresión 3D a tu medida y trabajos | Paquito life 3D',
  description:
    'Regalos personalizados, exhibidores con NFC y QR para tu negocio, logos en relieve y trofeos impresos en 3D. Mira nuestros trabajos reales y cotiza por WhatsApp.',
  alternates: { canonical: '/a-tu-medida' },
  openGraph: { title: 'Impresión 3D a tu medida | Paquito life 3D', url: `${SITE.url}/a-tu-medida` },
};

export default function ATuMedida() {
  return (
    <Subpagina>
      <Services />
      <Gallery />
    </Subpagina>
  );
}
