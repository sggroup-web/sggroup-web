import { getServiceSupabase } from '@/lib/supabase-server';
import { tokenValido } from '@/lib/calendario-token';
import { calendarioICS } from '@/lib/calendario';

export const dynamic = 'force-dynamic';

// Calendario de entregas para suscribirse (iPhone: Ajustes → Calendario → Cuentas → Añadir cuenta → Otra → Calendario suscrito).
// La dirección lleva un código secreto: sin él no se ve nada.
export async function GET(_request: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const clean = token.replace(/\.ics$/, '');
  if (!(await tokenValido(clean))) return new Response('No encontrado', { status: 404 });
  const db = getServiceSupabase()!;
  const desde = new Date(Date.now() - 30 * 24 * 3600 * 1000).toISOString();
  const { data } = await db
    .from('pedidos')
    .select('id, folio, entrega, entrega_at, items, cliente_nombre, cliente_tel, paquete, producto, status')
    .not('entrega_at', 'is', null)
    .gte('entrega_at', desde)
    .in('status', ['pagado', 'preparando', 'entregado', 'enviado', 'cancelado'])
    .order('entrega_at');
  return new Response(calendarioICS(data ?? [], { nombre: 'Entregas Paquito life 3D' }), {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}
