import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { notificar, pushPublicKey } from '@/lib/push';

export const dynamic = 'force-dynamic';

/** Llave pública para activar notificaciones (solo administradores). */
export async function GET(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  return json({ publicKey: await pushPublicKey() });
}

/** Registra este celular ({ subscription }) o manda una prueba ({ prueba: true }). */
export async function POST(request: Request) {
  const admin = await getRequestAdmin(request);
  if (!admin) return json({ error: 'forbidden' }, 403);
  const db = getServiceSupabase()!;
  const b = (await request.json().catch(() => ({}))) as {
    subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
    prueba?: boolean;
    etiqueta?: string;
  };
  if (b.prueba) {
    const n = await notificar({ title: '🔔 Notificaciones activadas', body: 'Así te van a llegar los pedidos nuevos.', tag: 'prueba' });
    return json({ enviadas: n });
  }
  const s = b.subscription;
  if (!s?.endpoint?.startsWith('https://') || !s.keys?.p256dh || !s.keys?.auth) return json({ error: 'subscription' }, 400);
  await db
    .from('push_subs')
    .upsert(
      {
        endpoint: s.endpoint,
        keys: { p256dh: s.keys.p256dh, auth: s.keys.auth },
        user_id: admin.id,
        etiqueta: String(b.etiqueta ?? '').slice(0, 80),
      },
      { onConflict: 'endpoint' },
    );
  return json({ ok: true });
}

export async function DELETE(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  const b = (await request.json().catch(() => ({}))) as { endpoint?: string };
  if (b.endpoint) await getServiceSupabase()!.from('push_subs').delete().eq('endpoint', b.endpoint);
  return json({ ok: true });
}
