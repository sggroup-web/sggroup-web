import type { Metadata } from 'next';
import { Subpagina } from '@/components/Subpagina';
import { Resources } from '@/components/Resources';
import { StlTeaser } from '@/components/StlTeaser';
import { MakersTeaser } from '@/components/MakersTeaser';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Material de apoyo para impresión 3D: guías, archivos STL y calculadora | Paquito life 3D',
  description: 'Guías gratis para imprimir mejor, archivos STL para descargar y una calculadora para saber cuánto cobrar por tus impresiones 3D.',
  alternates: { canonical: '/material' },
  openGraph: { title: 'Material de apoyo | Paquito life 3D', url: `${SITE.url}/material` },
};

export default function Material() {
  return (
    <Subpagina>
      <Resources />
      <StlTeaser />
      <MakersTeaser />
    </Subpagina>
  );
}
