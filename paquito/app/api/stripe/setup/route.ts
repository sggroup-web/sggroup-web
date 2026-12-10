import { SITE } from '@/lib/site';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import { getSetting, isStripeConfigured, setupStripe, stripeMode } from '@/lib/stripe';
import { isMercadoPagoConfigured } from '@/lib/mercadopago';
import { isVercelDomainsConfigured } from '@/lib/vercel-domains';

export const dynamic = 'force-dynamic';

/** Solo el administrador. */
async function requireAdmin(request: Request) {
  const user = await getRequestUser(request);
  const db = getServiceSupabase();
  if (!user || !db) return null;
  const { data } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return data ? user : null;
}

// GET → qué está configurado (para el cuadro "Pagos" del panel).
export async function GET(request: Request) {
  const serverKey = Boolean(getServiceSupabase());
  if (serverKey && !(await requireAdmin(request))) return json({ error: 'auth' }, 403);
  const stripe = isStripeConfigured();
  return json({
    serverKey,
    stripe,
    stripeMode: stripe ? stripeMode() : null,
    stripeConnected: stripe && serverKey ? Boolean(process.env.STRIPE_WEBHOOK_SECRET || (await getSetting('webhook_secret'))) : false,
    mercadopago: isMercadoPagoConfigured(),
    domains: isVercelDomainsConfigured(),
  });
}

// POST → "Conectar Stripe": crea el aviso de pagos y la página de cambiar tarjeta.
export async function POST(request: Request) {
  if (!getServiceSupabase()) return json({ error: 'server_key' }, 503);
  if (!(await requireAdmin(request))) return json({ error: 'auth' }, 403);
  if (!isStripeConfigured()) return json({ error: 'stripe_key' }, 503);
  try {
    return json(await setupStripe(SITE.url));
  } catch (e) {
    console.error('conectar stripe', e);
    return json({ error: 'stripe', message: e instanceof Error ? e.message : 'error' }, 502);
  }
}
