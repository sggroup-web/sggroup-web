import type { SupabaseClient } from '@supabase/supabase-js';
import { isEmailConfigured, sendEmail } from './email';
import { graceEmail } from './notify';

/**
 * Manda el correo de «no pudimos cobrar» a quien acaba de entrar a sus días de gracia (una vez por cada fallo).
 * Se llama al recibir el aviso de Stripe / Mercado Pago y, de respaldo, en el aviso diario. SOLO SERVIDOR.
 */
export async function sendGraceNotices(db: SupabaseClient) {
  if (!isEmailConfigured()) return 0;
  const { data, error } = await db.rpc('pending_grace_notices');
  if (error) {
    console.error('pending_grace_notices', error.message);
    return 0;
  }
  let sent = 0;
  for (const g of (data ?? []) as { user_id: string; email: string; plan_name: string; grace_until: string; provider: string | null }[]) {
    try {
      await sendEmail({ to: g.email, ...graceEmail({ planName: g.plan_name, until: g.grace_until, provider: g.provider }) });
      await db.rpc('mark_grace_notified', { p_user: g.user_id });
      sent++;
    } catch (e) {
      console.error('correo de cobro fallido', (e as Error).message);
    }
  }
  return sent;
}
