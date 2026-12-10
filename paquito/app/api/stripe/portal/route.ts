import { SITE } from '@/lib/site';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import { billingPortal, getSubscription, isStripeConfigured } from '@/lib/stripe';

export const dynamic = 'force-dynamic';

// POST → enlace a la página de Stripe para cambiar la tarjeta o ver recibos.
export async function POST(request: Request) {
  const user = await getRequestUser(request);
  if (!user) return json({ error: 'auth' }, 401);
  const db = getServiceSupabase();
  if (!db || !isStripeConfigured()) return json({ error: 'payments_off' }, 503);

  const { data: sub } = await db.from('subscriptions').select('provider, external_id').eq('user_id', user.id).maybeSingle();
  if (sub?.provider !== 'stripe' || !sub.external_id) return json({ error: 'not_stripe' }, 409);
  try {
    const s = await getSubscription(sub.external_id);
    return json({ url: await billingPortal(s.customer, `${SITE.url}/?cuenta=1`) });
  } catch (e) {
    console.error('portal stripe', e);
    return json({ error: 'stripe' }, 502);
  }
}
