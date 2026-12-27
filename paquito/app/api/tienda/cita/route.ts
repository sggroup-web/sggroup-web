import { getServiceSupabase } from '@/lib/supabase-server';
import { calendarioICS } from '@/lib/calendario';
import { SITE } from '@/lib/site';

export const dynamic = 'force-dynamic';

/** La cita del cliente en .ics ("Agregar a mi calendario"). Pide el folio y el id del pago de Stripe. */
export async function GET(request: Request) {
  const u = new URL(request.url);
  const f = u.searchParams.get('f') ?? '';
  const s = u.searchParams.get('s') ?? '';
  const db = getServiceSupabase();
  if (!db || !f || !s.startsWith('cs_')) return new Response('No encontrado', { status: 404 });
  const { data: p } = await db.from('pedidos').select('*').eq('folio', f).eq('stripe_session', s).maybeSingle();
  if (!p?.entrega) return new Response('No encontrado', { status: 404 });
  return new Response(calendarioICS([p], { nombre: SITE.name, cliente: true }), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `inline; filename="entrega-${f}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
