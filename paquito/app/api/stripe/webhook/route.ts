import { json } from '@/lib/supabase-server';
import { syncSubscription } from '@/lib/billing';
import { confirmarPago } from '@/lib/pedidos';
import { confirmarCompra } from '@/lib/compras';
import { getSubscription, isStripeConfigured, mapStatus, nextPayment, verifyStripeSignature, webhookSecret } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

// Stripe avisa aquí cada cambio de una suscripción. Se configura solo con el botón "Conectar Stripe"
// del panel /admin (o a mano en Stripe → Desarrolladores → Webhooks, con los eventos de WEBHOOK_EVENTS).
export async function POST(request: Request) {
  const payload = await request.text();
  if (!verifyStripeSignature(payload, request.headers.get('stripe-signature'), await webhookSecret())) {
    return json({ error: 'signature' }, 400);
  }
  if (!isStripeConfigured()) return json({ error: 'payments_off' }, 503);

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(payload);
  } catch {
    return json({ error: 'json' }, 400);
  }
  const obj = event.data?.object ?? {};

  // Pedido de la tienda (pago único): se confirma con Stripe y se marca como pagado.
  if (event.type === 'checkout.session.completed' && (obj.metadata as { pedido?: string } | undefined)?.pedido) {
    try {
      return json(await confirmarPago(String(obj.id)));
    } catch (e) {
      console.error('webhook pedido', e);
      return json({ error: 'retry' }, 500);
    }
  }

  // Compra de un archivo de la biblioteca: se marca pagada y se le manda el enlace de descarga.
  if (event.type === 'checkout.session.completed' && (obj.metadata as { compra?: string } | undefined)?.compra) {
    try {
      await confirmarCompra(String(obj.id));
      return json({ ok: true });
    } catch (e) {
      console.error('webhook compra', e);
      return json({ error: 'retry' }, 500);
    }
  }

  // Sacamos el id de la suscripción según el tipo de aviso.
  let subId: string | null = null;
  if (event.type?.startsWith('customer.subscription.')) subId = String(obj.id ?? '');
  else if (event.type === 'checkout.session.completed') subId = typeof obj.subscription === 'string' ? obj.subscription : null;
  else if (event.type?.startsWith('invoice.')) {
    const parent = obj.parent as { subscription_details?: { subscription?: string } } | undefined;
    subId = (typeof obj.subscription === 'string' ? obj.subscription : null) ?? parent?.subscription_details?.subscription ?? null;
  }
  if (!subId) return json({ ignored: true });

  try {
    // Nunca confiamos en el contenido del aviso: preguntamos a Stripe el estado real.
    const sub = await getSubscription(subId);
    const userId = sub.metadata?.user_id;
    const planId = sub.metadata?.plan;
    if (!userId || !planId) return json({ ignored: true });
    await syncSubscription({
      userId,
      planId,
      provider: 'stripe',
      externalId: sub.id,
      status: mapStatus(sub.status),
      nextPaymentAt: nextPayment(sub),
      period: sub.metadata?.period === 'year' ? 'year' : 'month',
      cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
    });
    return json({ ok: true });
  } catch (e) {
    console.error('webhook stripe', e);
    return json({ error: 'retry' }, 500); // Stripe vuelve a intentar más tarde.
  }
}
