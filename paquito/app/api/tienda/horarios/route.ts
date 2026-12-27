import { getServiceSupabase, json } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

/**
 * Horarios de entrega ya apartados: solo el momento y el punto (sin datos del cliente).
 * A una misma hora solo se puede entregar en un lugar: la tienda bloquea esa hora para los demás puntos.
 */
export async function GET() {
  const db = getServiceSupabase();
  if (!db) return json({ ocupados: [] });
  const { data } = await db
    .from('pedidos')
    .select('entrega_at, entrega')
    .in('status', ['pagado', 'preparando'])
    .gte('entrega_at', new Date().toISOString());
  return json({ ocupados: (data ?? []).map((r) => ({ at: r.entrega_at as string, punto: (r.entrega as { punto?: string } | null)?.punto ?? '' })) });
}
