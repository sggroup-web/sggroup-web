import { createHmac, timingSafeEqual } from 'node:crypto';

// Mercado Pago — suscripciones mensuales ("preapproval"). SOLO SERVIDOR.
// MP_ACCESS_TOKEN y MP_WEBHOOK_SECRET viven en las variables de entorno de Vercel, nunca en el código.
const API = process.env.MP_API_URL ?? 'https://api.mercadopago.com';

export const isMercadoPagoConfigured = () => Boolean(process.env.MP_ACCESS_TOKEN);

export type Preapproval = {
  id: string;
  status: 'pending' | 'authorized' | 'paused' | 'cancelled' | string;
  external_reference?: string | null;
  init_point?: string;
  next_payment_date?: string | null;
};

async function mp<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${process.env.MP_ACCESS_TOKEN}`,
      'Content-Type': 'application/json',
      ...init.headers,
    },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = (body && (body.message || body.error)) || res.statusText;
    throw new Error(`Mercado Pago ${res.status}: ${msg}`);
  }
  return body as T;
}

/** Crea la suscripción (mensual o anual) y devuelve el enlace donde el cliente paga. */
export function createPreapproval(input: {
  reason: string;
  amount: number;
  payerEmail: string;
  externalReference: string;
  backUrl: string;
  period: 'month' | 'year';
}) {
  return mp<Preapproval>('/preapproval', {
    method: 'POST',
    body: JSON.stringify({
      reason: input.reason,
      external_reference: input.externalReference,
      payer_email: input.payerEmail,
      back_url: input.backUrl,
      status: 'pending',
      auto_recurring: {
        frequency: input.period === 'year' ? 12 : 1,
        frequency_type: 'months',
        transaction_amount: input.amount,
        currency_id: 'MXN',
      },
    }),
  });
}

export const getPreapproval = (id: string) => mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`);

export const cancelPreapproval = (id: string) =>
  mp<Preapproval>(`/preapproval/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ status: 'cancelled' }) });

export const getAuthorizedPayment = (id: string) => mp<{ preapproval_id?: string }>(`/authorized_payments/${encodeURIComponent(id)}`);

/** "usuario|plan|periodo" → se guarda en Mercado Pago para saber de quién es cada pago. */
export const makeReference = (userId: string, planId: string, period: 'month' | 'year') => `${userId}|${planId}|${period}`;
export function parseReference(ref: string | null | undefined) {
  const m = /^([0-9a-f-]{36})\|([a-z]+)(?:\|(month|year))?$/.exec(ref ?? '');
  return m ? { userId: m[1], planId: m[2], period: (m[3] ?? 'month') as 'month' | 'year' } : null;
}

/**
 * Revisa la firma x-signature del aviso (webhook) de Mercado Pago.
 * Plantilla oficial: "id:<data.id>;request-id:<x-request-id>;ts:<ts>;" firmada con HMAC-SHA256.
 * Aunque la firma esté bien, nunca confiamos en el contenido del aviso: volvemos a consultar a Mercado Pago.
 */
export function verifyWebhookSignature(request: Request, dataId: string): boolean {
  const secret = process.env.MP_WEBHOOK_SECRET;
  if (!secret) return true; // Sin clave configurada no se puede revisar; igual se consulta a Mercado Pago.
  const header = request.headers.get('x-signature') ?? '';
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const [k, ...v] = p.trim().split('=');
      return [k, v.join('=')];
    }),
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const requestId = request.headers.get('x-request-id');
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId;
  let manifest = '';
  if (id) manifest += `id:${id};`;
  if (requestId) manifest += `request-id:${requestId};`;
  manifest += `ts:${ts};`;
  const expected = createHmac('sha256', secret).update(manifest).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(v1);
  return a.length === b.length && timingSafeEqual(a, b);
}
