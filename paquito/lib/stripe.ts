import { createHmac, timingSafeEqual } from 'node:crypto';
import { getServiceSupabase } from './supabase-server';
import { FIRST_MONTH_OFF } from './plans';

// Stripe — cobro mensual o anual con tarjeta (Stripe Checkout en modo suscripción). SOLO SERVIDOR.
// STRIPE_SECRET_KEY y STRIPE_WEBHOOK_SECRET viven en las variables de entorno de Vercel, nunca en el código.
// Se usa la API directamente (sin librería extra).
const API = process.env.STRIPE_API_URL ?? 'https://api.stripe.com';

export const isStripeConfigured = () => Boolean(process.env.STRIPE_SECRET_KEY);

/** 'test' con claves de prueba (sk_test_ / rk_test_), 'live' con las reales. */
export const stripeMode = () => (/^(sk|rk)_test_/.test(process.env.STRIPE_SECRET_KEY ?? '') ? 'test' : 'live');

/** Aviso (webhook) a donde Stripe manda los cambios de las suscripciones. */
export const WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed',
];

// Lo que crea el botón "Conectar Stripe" se guarda en public.app_settings (privada), por modo (prueba / real).
const settingKey = (name: string) => `stripe_${stripeMode()}_${name}`;

export async function getSetting(name: string): Promise<string | null> {
  const db = getServiceSupabase();
  if (!db) return null;
  const { data } = await db.from('app_settings').select('value').eq('key', settingKey(name)).maybeSingle();
  return (data?.value as string | undefined) ?? null;
}

export async function setSetting(name: string, value: string) {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const { error } = await db
    .from('app_settings')
    .upsert({ key: settingKey(name), value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  if (error) throw new Error(error.message);
}

/** Secreto para revisar la firma de los avisos: el de Vercel si existe, si no el que creó "Conectar Stripe". */
export async function webhookSecret() {
  return process.env.STRIPE_WEBHOOK_SECRET ?? (await getSetting('webhook_secret'));
}

type Params = Record<string, unknown>;

/** { a: { b: 1 }, c: [{ d: 2 }] } → "a[b]=1&c[0][d]=2" (el formato que pide Stripe). */
function encode(params: Params, prefix = '', out = new URLSearchParams()) {
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value))
      value.forEach((v, i) => (typeof v === 'object' ? encode(v as Params, `${name}[${i}]`, out) : out.append(`${name}[${i}]`, String(v))));
    else if (typeof value === 'object') encode(value as Params, name, out);
    else out.append(name, String(value));
  }
  return out;
}

export async function stripe<T = unknown>(method: 'GET' | 'POST' | 'DELETE', path: string, params?: Params): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: params ? encode(params).toString() : undefined,
    cache: 'no-store',
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`Stripe ${res.status}: ${body?.error?.message ?? res.statusText}`);
  return body as T;
}

export type StripeSubscription = {
  id: string;
  status: string;
  customer: string;
  metadata?: { user_id?: string; plan?: string; period?: string };
  current_period_end?: number;
  cancel_at_period_end?: boolean;
  items?: { data?: { current_period_end?: number }[] };
};

/** Página de pago de Stripe para la suscripción (mensual o anual). Devuelve la URL a donde mandar al cliente. */
export async function createCheckout(input: {
  userId: string;
  email: string;
  planId: string;
  planName: string;
  amountMxn: number;
  period: 'month' | 'year';
  successUrl: string;
  cancelUrl: string;
  /** Aplica el descuento de bienvenida (FIRST_MONTH_OFF % en el primer cobro). */
  welcome?: boolean;
}) {
  const metadata = { user_id: input.userId, plan: input.planId, period: input.period };
  const coupon = input.welcome ? await welcomeCoupon() : null;
  const session = await stripe<{ url: string }>('POST', '/v1/checkout/sessions', {
    mode: 'subscription',
    customer_email: input.email,
    client_reference_id: input.userId,
    locale: 'es-419',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'mxn',
          unit_amount: Math.round(input.amountMxn * 100),
          recurring: { interval: input.period },
          product_data: { name: `Plan ${input.planName} · QR editables (${input.period === 'year' ? 'anual' : 'mensual'})` },
        },
      },
    ],
    discounts: coupon ? [{ coupon }] : undefined,
    metadata,
    subscription_data: { metadata },
  });
  return session.url;
}

/**
 * Cupón de bienvenida de Stripe: FIRST_MONTH_OFF % de descuento solo en el primer cobro.
 * Se crea solo la primera vez y se guarda su id (si el porcentaje cambia, se crea uno nuevo).
 */
async function welcomeCoupon(): Promise<string> {
  const name = `welcome_coupon_${FIRST_MONTH_OFF}`;
  const saved = await getSetting(name);
  if (saved) return saved;
  const c = await stripe<{ id: string }>('POST', '/v1/coupons', {
    percent_off: FIRST_MONTH_OFF,
    duration: 'once',
    name: `${FIRST_MONTH_OFF}% en tu primer mes`,
  });
  await setSetting(name, c.id);
  return c.id;
}

/** Pago único de un pedido de la tienda. Devuelve la URL de la página de pago de Stripe. */
export async function createOrderCheckout(input: {
  pedidoId: string;
  folio: string;
  email: string;
  lineas: { nombre: string; cantidad: number; precioMxn: number }[];
  pedirDireccion: boolean;
  successUrl: string;
  cancelUrl: string;
}) {
  const metadata = { pedido: input.pedidoId, folio: input.folio };
  const session = await stripe<{ id: string; url: string }>('POST', '/v1/checkout/sessions', {
    mode: 'payment',
    customer_email: input.email,
    client_reference_id: input.pedidoId,
    locale: 'es-419',
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    line_items: input.lineas
      .filter((l) => l.precioMxn > 0)
      .map((l) => ({
        quantity: l.cantidad,
        price_data: { currency: 'mxn', unit_amount: Math.round(l.precioMxn * 100), product_data: { name: l.nombre } },
      })),
    shipping_address_collection: input.pedirDireccion ? { allowed_countries: ['MX'] } : undefined,
    metadata,
    payment_intent_data: { metadata, description: `Pedido ${input.folio}` },
  });
  return session;
}

export type StripeCheckoutSession = {
  id: string;
  payment_status: string;
  status: string;
  amount_total: number | null;
  metadata?: { pedido?: string; folio?: string };
  customer_details?: { name?: string | null; email?: string | null; phone?: string | null } | null;
  shipping_details?: { name?: string | null; address?: Record<string, string | null> | null } | null;
  collected_information?: { shipping_details?: { name?: string | null; address?: Record<string, string | null> | null } | null } | null;
};

export const getCheckoutSession = (id: string) => stripe<StripeCheckoutSession>('GET', `/v1/checkout/sessions/${encodeURIComponent(id)}`);

export const getSubscription = (id: string) => stripe<StripeSubscription>('GET', `/v1/subscriptions/${encodeURIComponent(id)}`);

export const cancelSubscription = (id: string) => stripe<StripeSubscription>('DELETE', `/v1/subscriptions/${encodeURIComponent(id)}`);

/** El cliente cancela: ya no se le vuelve a cobrar, pero conserva su plan hasta el final de lo que pagó. */
export const cancelAtPeriodEnd = (id: string) =>
  stripe<StripeSubscription>('POST', `/v1/subscriptions/${encodeURIComponent(id)}`, { cancel_at_period_end: true });

/** Página de Stripe donde el cliente cambia su tarjeta o ve sus recibos. */
export async function billingPortal(customer: string, returnUrl: string) {
  const configuration = (await getSetting('portal_config')) ?? undefined;
  const s = await stripe<{ url: string }>('POST', '/v1/billing_portal/sessions', { customer, return_url: returnUrl, configuration });
  return s.url;
}

/**
 * Configura Stripe solo (botón "Conectar Stripe" del panel):
 * 1) crea el aviso (webhook) hacia nuestra página y guarda su secreto;
 * 2) crea la página de "Cambiar mi tarjeta" (portal de clientes).
 * Se puede volver a presionar sin problema: reemplaza lo que había creado antes.
 */
export async function setupStripe(siteUrl: string) {
  const url = `${siteUrl}/api/stripe/webhook`;
  const list = await stripe<{ data: { id: string; url: string }[] }>('GET', '/v1/webhook_endpoints?limit=100');
  for (const w of list.data.filter((w) => w.url === url)) await stripe('DELETE', `/v1/webhook_endpoints/${w.id}`);
  const hook = await stripe<{ id: string; secret: string }>('POST', '/v1/webhook_endpoints', {
    url,
    enabled_events: WEBHOOK_EVENTS,
    description: 'Planes de QR de la página (se creó con el botón Conectar Stripe)',
  });
  await setSetting('webhook_secret', hook.secret);
  await setSetting('webhook_id', hook.id);

  const portal = await stripe<{ id: string }>('POST', '/v1/billing_portal/configurations', {
    business_profile: { headline: 'Paquito life 3D · tu plan de QR' },
    default_return_url: `${siteUrl}/?cuenta=1`,
    features: {
      payment_method_update: { enabled: true },
      invoice_history: { enabled: true },
      customer_update: { enabled: true, allowed_updates: ['email', 'name'] },
    },
  });
  await setSetting('portal_config', portal.id);
  return { mode: stripeMode(), webhook: hook.id, portal: portal.id };
}

/** Estado de Stripe → estado de nuestra tabla. */
export function mapStatus(status: string): 'authorized' | 'paused' | 'cancelled' | 'pending' {
  if (status === 'active' || status === 'trialing') return 'authorized';
  if (status === 'past_due' || status === 'unpaid' || status === 'paused') return 'paused';
  if (status === 'canceled' || status === 'incomplete_expired') return 'cancelled';
  return 'pending';
}

export function nextPayment(sub: StripeSubscription): string | null {
  const ts = sub.current_period_end ?? sub.items?.data?.[0]?.current_period_end;
  return ts ? new Date(ts * 1000).toISOString() : null;
}

/**
 * Revisa la firma "Stripe-Signature" (t=…,v1=…) del aviso: HMAC-SHA256 de "<t>.<cuerpo>" con STRIPE_WEBHOOK_SECRET.
 * Rechaza avisos de hace más de 5 minutos. Aun así, el estado real siempre se vuelve a consultar a Stripe.
 */
export function verifyStripeSignature(payload: string, header: string | null, secret: string | null): boolean {
  if (!secret || !header) return false;
  const parts = header.split(',').map((p) => p.trim().split('='));
  const t = parts.find(([k]) => k === 't')?.[1];
  const signatures = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const expected = Buffer.from(createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex'));
  return signatures.some((sig) => {
    const b = Buffer.from(sig);
    return b.length === expected.length && timingSafeEqual(b, expected);
  });
}
