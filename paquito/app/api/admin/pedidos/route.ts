import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { calendarioToken } from '@/lib/calendario-token';
import { SITE } from '@/lib/site';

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
  const b = (await request.json().catch(() => ({}))) as { id?: string; status?: string; paqueteria?: string; guia?: string };
  if (!b.id) return json({ error: 'id' }, 400);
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
