import { SITE } from '@/lib/site';
import { FIRST_MONTH_OFF, isPeriod } from '@/lib/plans';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import { createPreapproval, makeReference } from '@/lib/mercadopago';
import { cancelAtPeriodEnd, createCheckout, mapStatus, nextPayment } from '@/lib/stripe';
import { cancelExternal, providersAvailable, syncSubscription, type Provider } from '@/lib/billing';

export const dynamic = 'force-dynamic';

// GET → qué formas de pago están activadas (para mostrar los botones correctos).
export function GET() {
  return json(providersAvailable());
}

// POST { plan, provider, period } → crea la suscripción (mensual o anual) y devuelve { url } para pagar.
export async function POST(request: Request) {
  const user = await getRequestUser(request);
  if (!user?.email) return json({ error: 'auth' }, 401);

  const { plan, provider, period: rawPeriod } = (await request.json().catch(() => ({}))) as { plan?: string; provider?: Provider; period?: string };
  const period = isPeriod(rawPeriod) ? rawPeriod : 'month';
  const available = providersAvailable();
  if (provider !== 'stripe' && provider !== 'mercadopago') return json({ error: 'provider' }, 400);
  const db = getServiceSupabase();
  if (!available[provider] || !db) return json({ error: 'payments_off' }, 503);

  // El precio sale de la base de datos, no de lo que mande la página.
  const { data: row } = await db
    .from('plans')
    .select('id, name, price_mxn, price_year_mxn')
    .eq('id', plan ?? '')
    .maybeSingle();
  if (!row) return json({ error: 'plan' }, 400);
  const amount = period === 'year' ? row.price_year_mxn : row.price_mxn;
  if (!amount) return json({ error: 'plan' }, 400);

  const { data: current } = await db
    .from('subscriptions')
    .select('plan_id, status, period, cancel_at_period_end')
    .eq('user_id', user.id)
    .maybeSingle();
  if (current?.status === 'authorized' && current.plan_id === row.id && current.period === period && !current.cancel_at_period_end)
    return json({ error: 'same_plan' }, 409);

  try {
    const url =
      provider === 'stripe'
        ? await createCheckout({
            userId: user.id,
            email: user.email,
            planId: row.id,
            planName: row.name,
            amountMxn: amount,
            period,
            successUrl: `${SITE.url}/?pago=1`,
            cancelUrl: `${SITE.url}/?cuenta=1`,
            // Descuento de bienvenida: solo plan mensual y solo si nunca ha tenido un plan.
            welcome: period === 'month' && FIRST_MONTH_OFF > 0 && !current,
          })
        : (
            await createPreapproval({
              reason: `${SITE.name} · Plan ${row.name} (QR, ${period === 'year' ? 'anual' : 'mensual'})`,
              amount,
              period,
              payerEmail: user.email,
              externalReference: makeReference(user.id, row.id, period),
              backUrl: `${SITE.url}/?pago=1`,
            })
          ).init_point;
    if (!url) throw new Error('El proveedor de pago no devolvió el enlace');
    return json({ url });
  } catch (e) {
    console.error('crear suscripción', provider, e);
    return json({ error: 'provider_error' }, 502);
  }
}

// DELETE → cancela la suscripción actual. Con tarjeta (Stripe) ya no se vuelve a cobrar y el plan sigue activo
// hasta el final de lo que pagó; con Mercado Pago se cancela al momento.
export async function DELETE(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return json({ error: 'auth' }, 401);
  const db = getServiceSupabase();
  if (!db) return json({ error: 'payments_off' }, 503);

  const { data: sub } = await db.from('subscriptions').select('*').eq('user_id', user.id).maybeSingle();
  if (!sub || sub.status === 'cancelled') return json({ ok: true });
  if (!sub.provider || !sub.external_id) return json({ error: 'manual' }, 409); // activado a mano: lo cancela el administrador

  try {
    if (sub.provider === 'stripe') {
      const s = await cancelAtPeriodEnd(sub.external_id);
      await syncSubscription({
        userId: user.id,
        planId: sub.plan_id,
        provider: 'stripe',
        externalId: s.id,
        status: mapStatus(s.status),
        nextPaymentAt: nextPayment(s),
        period: sub.period,
        cancelAtPeriodEnd: true,
      });
      return json({ ok: true, until: nextPayment(s) });
    }
    await cancelExternal(sub.provider, sub.external_id);
    await syncSubscription({
      userId: user.id,
      planId: sub.plan_id,
      provider: sub.provider,
      externalId: sub.external_id,
      status: 'cancelled',
      nextPaymentAt: null,
    });
    return json({ ok: true });
  } catch (e) {
    console.error('cancelar suscripción', e);
    return json({ error: 'provider_error' }, 502);
  }
}
