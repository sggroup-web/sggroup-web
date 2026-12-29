import type { Metadata } from 'next';
import { Catalogo, Ventajas } from '@/components/tienda/Catalogo';
import { SITE } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Tienda | Paquito life 3D',
  description:
    'Productos impresos en 3D listos para comprar en línea: llaveros NFC, llaveros de Spotify y más. Pago con tarjeta, entrega en Toluca y Metepec o envío a todo México.',
  alternates: { canonical: '/tienda' },
  openGraph: {
    title: 'Tienda Paquito life 3D',
    description: 'Productos impresos en 3D listos para comprar en línea.',
    url: `${SITE.url}/tienda`,
    images: [{ url: '/tienda/clicker-coleccion-960.webp', width: 960, height: 1280, alt: 'Llaveros NFC clicker de colores' }],
  },
};

export default function TiendaPage() {
  return (
    <main className="tienda__section">
      <p className="eyebrow">Tienda en línea</p>
      <h1 className="section__title">
        Compra tus piezas <span className="hl">impresas en 3D</span>
      </h1>
      <p className="tienda__lead">
        Pagas con tarjeta y te lo entregamos gratis en Toluca o Metepec, o te lo enviamos a todo México. Cada pieza la imprimimos nosotros.
      </p>

      <Ventajas />
      <Catalogo titulo="h3" />
    </main>
  );
}
