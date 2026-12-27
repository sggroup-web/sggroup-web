import type { Metadata } from 'next';
import { getServiceSupabase } from '@/lib/supabase-server';
import { citaTexto, type Cita } from '@/lib/entregas';
import { waLink } from '@/lib/site';
import { Reagendar } from '@/components/tienda/Reagendar';

export const metadata: Metadata = { title: 'Cambiar mi entrega | Paquito life 3D', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function ReagendarPage({ searchParams }: { searchParams: Promise<{ f?: string; k?: string }> }) {
  const { f = '', k = '' } = await searchParams;
  const db = getServiceSupabase();
  const { data: p } = db
    ? await db.from('pedidos').select('folio, status, envio_tipo, entrega, entrega_at, reagendar_token, cliente_nombre').eq('folio', f).maybeSingle()
    : { data: null };
  const valido = p && k && p.reagendar_token === k;
  const activo = valido && ['pagado', 'preparando'].includes(p.status) && p.envio_tipo === 'entrega';

  return (
    <main className="tienda__section reagendar">
      <h1 className="section__title">
        Cambiar mi <span className="hl">entrega</span>
      </h1>
      {!valido ? (
        <p className="tienda__lead">Este enlace no es válido. Escríbenos por WhatsApp y con gusto te ayudamos.</p>
      ) : !activo ? (
        <p className="tienda__lead">
          El pedido {p.folio} ya no se puede reagendar desde aquí.{' '}
          <a href={waLink(`Hola, quiero cambiar la entrega del pedido ${p.folio}`)} target="_blank" rel="noopener noreferrer">
            Escríbenos por WhatsApp
          </a>
          .
        </p>
      ) : (
        <>
          <p className="tienda__lead">
            Hola {String(p.cliente_nombre).split(' ')[0]}, tu pedido <strong>{p.folio}</strong> está agendado para{' '}
            <strong>{p.entrega ? citaTexto(p.entrega as Cita) : 'sin fecha'}</strong>. Si no te queda, elige otro lugar, día y hora:
          </p>
          <Reagendar folio={p.folio} k={k} actual={p.entrega as Cita | null} actualAt={p.entrega_at as string | null} />
        </>
      )}
    </main>
  );
}
