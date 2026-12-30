import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { waLink } from '@/lib/site';
import { getServiceSupabase } from '@/lib/supabase-server';
import { citaTexto, type Cita } from '@/lib/entregas';
import { enlaceReagendar } from '@/lib/pedidos';
import { VaciarCanasta } from '@/components/tienda/VaciarCanasta';

export const metadata: Metadata = { title: 'Gracias por tu pedido | Paquito life 3D', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function Gracias({ searchParams }: { searchParams: Promise<{ folio?: string; s?: string }> }) {
  const { folio: raw, s = '' } = await searchParams;
  const folio = /^PL-[A-Z0-9]{5}$/.test(raw ?? '') ? raw! : null;

  // La cita solo se muestra con el id del pago de Stripe (así nadie la ve adivinando el folio).
  const db = folio && s.startsWith('cs_') ? getServiceSupabase() : null;
  const { data: p } = db
    ? await db.from('pedidos').select('folio, entrega, envio_tipo, reagendar_token').eq('folio', folio!).eq('stripe_session', s).maybeSingle()
    : { data: null };
  const cita = (p?.entrega as Cita | null) ?? null;

  return (
    <main className="tienda__thanks">
      <img src="/brand/paquito.webp" alt="" width={311} height={420} />
      <h1 className="section__title">
        ¡Gracias por tu <span className="hl">pedido</span>!
      </h1>
      {folio && <VaciarCanasta />}
      {folio && (
        <p className="tienda__folio">
          Tu folio: <strong>{folio}</strong>
        </p>
      )}
      {cita && p ? (
        <div className="tienda__cita">
          <p>
            📍 Tu entrega: <strong>{citaTexto(cita)}</strong>
          </p>
          <a className="btn btn--ink" href={`/api/tienda/cita?f=${encodeURIComponent(folio!)}&s=${encodeURIComponent(s)}`}>
            📅 Agregar a mi calendario
          </a>
          <a href={enlaceReagendar(p)}>¿No te queda? Cambiar día u hora</a>
        </div>
      ) : null}
      <p className="tienda__lead">
        Te llega un correo con el resumen{cita ? ' y tu cita' : ''}.{' '}
        {cita ? 'Si hay cualquier cambio te avisamos por WhatsApp.' : 'Cuando salga tu pedido te escribimos por WhatsApp.'}
      </p>
      <a
        className="btn btn--primary btn--lg"
        href={waLink(folio ? `Hola, acabo de hacer el pedido ${folio}` : 'Hola, acabo de hacer un pedido en la tienda')}
        target="_blank"
        rel="noopener noreferrer"
      >
        <Icon name="whatsapp" /> Escríbenos por WhatsApp
      </a>
      <a href="/tienda">Seguir viendo la tienda</a>
    </main>
  );
}
