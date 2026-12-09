import { getServiceSupabase, json } from '@/lib/supabase-server';
import {
  cancelPreapproval,
  getAuthorizedPayment,
  getPreapproval,
  isMercadoPagoConfigured,
  parseReference,
  verifyWebhookSignature,
} from '@/lib/mercadopago';

export const dynamic = 'force-dynamic';

// Mercado Pago avisa aquí cada vez que una suscripción cambia (pagada, pausada, cancelada)
// o se cobra una mensualidad. Configúralo en Mercado Pago → Tus integraciones → Webhooks:
//   https://paquitolife3d.com.mx/api/mercadopago/webhook  (eventos: Planes y suscripciones)
export async function POST(request: Request) {
  const url = new URL(request.url);
  const body = (await request.json().catch(() => ({}))) as { type?: string; topic?: string; data?: { id?: string | number } };
  const type = body.type ?? body.topic ?? url.searchParams.get('type') ?? url.searchParams.get('topic') ?? '';
  const dataId = String(url.searchParams.get('data.id') ?? body.data?.id ?? url.searchParams.get('id') ?? '');

  if (!dataId) return json({ ignored: true });
  if (!verifyWebhookSignature(request, dataId)) return json({ error: 'signature' }, 401);
  if (!isMercadoPagoConfigured()) return json({ error: 'payments_off' }, 503);
  const db = getServiceSupabase();
  if (!db) return json({ error: 'db_off' }, 503);

  try {
    let preapprovalId: string | null = null;
    if (type === 'subscription_preapproval' || type === 'preapproval') preapprovalId = dataId;
    else if (type === 'subscription_authorized_payment' || type === 'authorized_payment') {
      preapprovalId = (await getAuthorizedPayment(dataId)).preapproval_id ?? null;
    }
    if (!preapprovalId) return json({ ignored: true });

    // Nunca confiamos en lo que trae el aviso: preguntamos a Mercado Pago el estado real.
    const pre = await getPreapproval(preapprovalId);
    const ref = parseReference(pre.external_reference);
    if (!ref) return json({ ignored: true });

    const { data: oldId, error } = await db.rpc('mp_sync_subscription', {
      p_user: ref.userId,
      p_plan: ref.planId,
      p_preapproval: pre.id,
      p_status: pre.status,
      p_next: pre.next_payment_date ?? null,
    });
    if (error) throw error;

    // El cliente cambió de plan: se cancela la suscripción anterior para no cobrarle doble.
    if (typeof oldId === 'string' && oldId && oldId !== pre.id) {
      await cancelPreapproval(oldId).catch((e) => console.error('cancelar plan anterior', e));
    }
    return json({ ok: true });
  } catch (e) {
    console.error('webhook mercadopago', e);
    // 500 → Mercado Pago vuelve a intentar más tarde.
    return json({ error: 'retry' }, 500);
  }
}
