import { SITE } from '@/lib/site';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import {
  cancelPreapproval,
  createPreapproval,
  isMercadoPagoConfigured,
  makeReference,
} from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

// POST { plan } → crea la suscripción mensual en Mercado Pago y devuelve { url } para pagar.
export async function POST(request: Request) {
  const user = await getRequestUser(request);
  if (!user?.email) return json({ error: 'auth' }, 401);
  if (!isMercadoPagoConfigured()) return json({ error: 'payments_off' }, 503);

  const { plan } = (await request.json().catch(() => ({}))) as { plan?: string };
  const db = getServiceSupabase();
  if (!db) return json({ error: 'payments_off' }, 503);

  // El precio sale de la base de datos, no de lo que mande la página.
  const { data: row } = await db.from('plans').select('id, name, price_mxn').eq('id', plan ?? '').maybeSingle();
  if (!row) return json({ error: 'plan' }, 400);

  const { data: current } = await db.from('subscriptions').select('plan_id, status').eq('user_id', user.id).maybeSingle();
  if (current?.status === 'authorized' && current.plan_id === row.id) return json({ error: 'same_plan' }, 409);

  try {
    const pre = await createPreapproval({
      reason: `${SITE.name} · Plan ${row.name} (QR)`,
      amount: row.price_mxn,
      payerEmail: user.email,
      externalReference: makeReference(user.id, row.id),
      backUrl: `${SITE.url}/mi-cuenta?pago=1`,
    });
    if (!pre.init_point) throw new Error('Mercado Pago no devolvió init_point');
    return json({ url: pre.init_point });
  } catch (e) {
    console.error('crear suscripción', e);
    return json({ error: 'mp' }, 502);
  }
}

// DELETE → cancela la suscripción actual (deja de cobrarse y sus QR dejan de funcionar).
export async function DELETE(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return json({ error: 'auth' }, 401);
  const db = getServiceSupabase();
  if (!db) return json({ error: 'payments_off' }, 503);

  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
  if (!sub || sub.status === 'cancelled') return json({ ok: true });
  if (!sub.mp_preapproval_id) return json({ error: 'manual' }, 409); // activado a mano: lo cancela el administrador

  try {
    if (isMercadoPagoConfigured()) await cancelPreapproval(sub.mp_preapproval_id);
    const { error } = await db.rpc('mp_sync_subscription', {
      p_user: user.id,
      p_plan: sub.plan_id,
      p_preapproval: sub.mp_preapproval_id,
      p_status: 'cancelled',
      p_next: null,
    });
    if (error) throw error;
    return json({ ok: true });
  } catch (e) {
    console.error('cancelar suscripción', e);
    return json({ error: 'mp' }, 502);
  }
}
