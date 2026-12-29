import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { Resources } from '@/components/Resources';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Material de apoyo: guías gratis de impresión 3D | Paquito life 3D',
  description: 'Guías gratis para imprimir mejor: temperaturas, retracción y ajustes para PLA, PETG, TPU, ABS y ASA.',
  alternates: { canonical: '/material' },
  openGraph: { title: 'Material de apoyo | Paquito life 3D', url: `${SITE.url}/material` },
};

export default function Material() {
  return (
    <Subpagina>
      <Resources />
    </Subpagina>
  );
}
