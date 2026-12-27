import { getServiceSupabase, json } from '@/lib/supabase-server';
import { citaISO, validarCita, type Cita } from '@/lib/entregas';
import { avisarCambioCita, horarioChoca, type Pedido } from '@/lib/pedidos';

export const dynamic = 'force-dynamic';

/** El cliente elige un nuevo día/hora/lugar con el enlace secreto que le mandamos por WhatsApp. */
export async function POST(request: Request) {
  const db = getServiceSupabase();
  if (!db) return json({ error: 'No disponible por ahora.' }, 503);
  const b = (await request.json().catch(() => ({}))) as { f?: string; k?: string; cita?: unknown };
  const { data: p } = await db
    .from('pedidos')
    .select('*')
    .eq('folio', String(b.f ?? ''))
    .maybeSingle();
  if (!p || !b.k || p.reagendar_token !== b.k) return json({ error: 'Este enlace no es válido.' }, 404);
  if (!['pagado', 'preparando'].includes(p.status) || p.envio_tipo !== 'entrega')
    return json({ error: 'Este pedido ya no se puede reagendar. Escríbenos por WhatsApp.' }, 409);

  const r = validarCita(b.cita, null);
  if ('error' in r) return json({ error: r.error }, 400);
  if (await horarioChoca(r.cita, p.id))
    return json(
      { error: 'A esa hora estamos entregando en otro lugar (necesitamos 30 min para trasladarnos). Elige otra hora o ese mismo punto.' },
      409,
    );

  const antes = p.entrega as Cita | null;
  const { data, error } = await db
    .from('pedidos')
    .update({ entrega: r.cita, entrega_at: citaISO(r.cita), updated_at: new Date().toISOString() })
    .eq('id', p.id)
    .select('*')
    .single();
  if (error || !data) return json({ error: 'No se pudo guardar. Intenta de nuevo.' }, 500);
  await avisarCambioCita(data as Pedido, antes).catch((e) => console.error('aviso cita', e));
  return json({ ok: true, cita: r.cita });
}
