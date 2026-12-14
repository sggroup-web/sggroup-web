import { getServiceSupabase } from './supabase-server';
import { cancelPreapproval, isMercadoPagoConfigured } from './mercadopago';
import { cancelSubscription, isStripeConfigured } from './stripe';
import { sendGraceNotices } from './billing-emails';

// Lo común a Stripe y Mercado Pago. SOLO SERVIDOR.
export type Provider = 'stripe' | 'mercadopago';

export const providersAvailable = () => ({ stripe: isStripeConfigured(), mercadopago: isMercadoPagoConfigured() });

/** Cancela una suscripción en quien la cobra. */
export async function cancelExternal(provider: Provider, id: string) {
  if (provider === 'stripe' && isStripeConfigured()) await cancelSubscription(id);
  if (provider === 'mercadopago' && isMercadoPagoConfigured()) await cancelPreapproval(id);
}

/**
 * Guarda el estado real de una suscripción. Si el cliente cambió de plan o de forma de pago,
 * cancela la suscripción anterior para que no se le cobre doble.
 */
export async function syncSubscription(input: {
  userId: string;
  planId: string;
  provider: Provider;
  externalId: string;
  status: 'authorized' | 'paused' | 'cancelled' | 'pending' | string;
  nextPaymentAt: string | null;
  /** 'month' o 'year'. */
  period?: 'month' | 'year';
  /** Ya pidió cancelar: sigue activo hasta el final de lo pagado. */
  cancelAtPeriodEnd?: boolean;
}) {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const { data, error } = await db.rpc('sync_subscription', {
    p_user: input.userId,
    p_plan: input.planId,
    p_provider: input.provider,
    p_external: input.externalId,
    p_status: input.status,
    p_next: input.nextPaymentAt,
    p_period: input.period ?? 'month',
    p_cancel_end: input.cancelAtPeriodEnd ?? false,
  });
  if (error) throw new Error(error.message);
  const old = Array.isArray(data) ? (data[0] as { old_provider: Provider; old_external: string } | undefined) : undefined;
  if (old?.old_external && !(old.old_provider === input.provider && old.old_external === input.externalId)) {
    await cancelExternal(old.old_provider, old.old_external).catch((e) => console.error('cancelar suscripción anterior', e));
  }
  // Cobro fallido: si acaban de empezar sus días de gracia, le avisamos por correo.
  if (input.status === 'paused') await sendGraceNotices(db).catch((e) => console.error('aviso de cobro fallido', e));
}
