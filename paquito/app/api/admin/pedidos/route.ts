import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { calendarioToken } from '@/lib/calendario-token';
import { SITE } from '@/lib/site';
import { citaISO, diaSiguiente, type Cita } from '@/lib/entregas';
import { enlaceReagendar, horarioChoca } from '@/lib/pedidos';

export const dynamic = 'force-dynamic';

const ESTADOS = ['pendiente', 'pagado', 'preparando', 'enviado', 'entregado', 'cancelado'];

/** Pedidos de la tienda (solo administradores). Por defecto oculta los que nunca se pagaron. */
export async function GET(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  const db = getServiceSupabase()!;
  const todos = new URL(request.url).searchParams.get('todos') === '1';
  let q = db.from('pedidos').select('*').order('created_at', { ascending: false }).limit(200);
  if (!todos) q = q.neq('status', 'pendiente').neq('status', 'cancelado');
  const { data, error } = await q;
  if (error) return json({ error: error.message }, 500);
  const token = await calendarioToken(true);
  return json({ pedidos: data, calendario: token ? `${SITE.url.replace('https://', 'webcal://')}/api/tienda/calendario/${token}.ics` : null });
}

/** Cambia el estado o guarda la paquetería y el número de guía. */
export async function PATCH(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  const db = getServiceSupabase()!;
  const b = (await request.json().catch(() => ({}))) as { id?: string; status?: string; paqueteria?: string; guia?: string; accion?: string };
  if (!b.id) return json({ error: 'id' }, 400);
  // Aplazar: la cita pasa al día siguiente, mismo lugar y hora (si se puede).
  if (b.accion === 'aplazar') {
    const { data: p } = await db.from('pedidos').select('*').eq('id', b.id).single();
    if (!p?.entrega) return json({ error: 'Este pedido no tiene cita de entrega.' }, 400);
    const nueva = diaSiguiente(p.entrega as Cita);
    const motivo = !nueva
      ? 'Mañana no se entrega a esa hora (sábado antes de las 14:00).'
      : (await horarioChoca(nueva, p.id))
        ? 'Mañana a esa hora (o con menos de 30 min de traslado) ya hay una entrega en otro lugar.'
        : null;
    if (motivo || !nueva) return json({ pedido: p, movido: false, motivo, reagendar: enlaceReagendar(p) });
    const { data, error } = await db
      .from('pedidos')
      .update({ entrega: nueva, entrega_at: citaISO(nueva), aplazado_veces: (p.aplazado_veces ?? 0) + 1, updated_at: new Date().toISOString() })
      .eq('id', b.id)
      .select('*')
      .single();
    if (error) return json({ error: error.message }, 500);
    return json({ pedido: data, movido: true, reagendar: enlaceReagendar(data) });
  }

  const upd: Record<string, string | null> = { updated_at: new Date().toISOString() };
  if (b.status !== undefined) {
    if (!ESTADOS.includes(b.status)) return json({ error: 'status' }, 400);
    upd.status = b.status;
  }
  if (b.paqueteria !== undefined) upd.paqueteria = String(b.paqueteria).slice(0, 40) || null;
  if (b.guia !== undefined) upd.guia = String(b.guia).trim().slice(0, 60) || null;
  const { data, error } = await db.from('pedidos').update(upd).eq('id', b.id).select('*').single();
  if (error) return json({ error: error.message }, 500);
  return json({ pedido: data });
}
