import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { waLink } from '@/lib/site';
import '../tienda.css';

export const metadata: Metadata = { title: 'Gracias por tu pedido | Paquito life 3D', robots: { index: false, follow: false } };

export default async function Gracias({ searchParams }: { searchParams: Promise<{ folio?: string }> }) {
  const { folio: raw } = await searchParams;
  const folio = /^PL-[A-Z0-9]{5}$/.test(raw ?? '') ? raw! : null;
  return (
    <div className="tienda">
      <main className="tienda__thanks">
        <img src="/brand/paquito.webp" alt="" width={311} height={420} />
        <h1 className="section__title">
          ¡Gracias por tu <span className="hl">pedido</span>!
        </h1>
        {folio && (
          <p className="tienda__folio">
            Tu folio: <strong>{folio}</strong>
          </p>
        )}
        <p className="tienda__lead">
          Te llega un correo con el resumen y tu recibo. En cuanto esté listo te escribimos por WhatsApp para la entrega o para mandarte la guía de
          rastreo.
        </p>
        <a
          className="btn btn--primary btn--lg"
          href={waLink(folio ? `Hola, acabo de hacer el pedido ${folio}` : 'Hola, acabo de hacer un pedido en la tienda')}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="whatsapp" /> Escríbenos por WhatsApp
        </a>
        <a href="/">Volver al inicio</a>
      </main>
    </div>
  );
}
