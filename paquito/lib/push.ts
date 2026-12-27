import webpush from 'web-push';
import { getServiceSupabase } from './supabase-server';
import { SITE } from './site';

// Notificaciones push al celular de los administradores. SOLO SERVIDOR.
// Las llaves VAPID se crean solas la primera vez y se guardan en app_settings (tabla privada), nunca en el código.

async function llaves() {
  const db = getServiceSupabase();
  if (!db) return null;
  const { data } = await db.from('app_settings').select('key, value').in('key', ['push_vapid_public', 'push_vapid_private']);
  const m = Object.fromEntries((data ?? []).map((r) => [r.key, r.value as string]));
  if (m.push_vapid_public && m.push_vapid_private) return { publicKey: m.push_vapid_public, privateKey: m.push_vapid_private };
  const k = webpush.generateVAPIDKeys();
  const now = new Date().toISOString();
  await db.from('app_settings').upsert(
    [
      { key: 'push_vapid_public', value: k.publicKey, updated_at: now },
      { key: 'push_vapid_private', value: k.privateKey, updated_at: now },
    ],
    { onConflict: 'key' },
  );
  return k;
}

export async function pushPublicKey() {
  return (await llaves())?.publicKey ?? null;
}

/** Manda una notificación a todos los celulares registrados. Borra los que ya no existen. */
export async function notificar(msg: { title: string; body: string; url?: string; tag?: string }) {
  const db = getServiceSupabase();
  const k = await llaves();
  if (!db || !k) return 0;
  const { data: subs } = await db.from('push_subs').select('endpoint, keys');
  let ok = 0;
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint as string, keys: s.keys as { p256dh: string; auth: string } }, JSON.stringify(msg), {
        vapidDetails: { subject: `${SITE.url}`, publicKey: k.publicKey, privateKey: k.privateKey },
        TTL: 60 * 60 * 24,
        urgency: 'high',
      });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('push_subs').delete().eq('endpoint', s.endpoint);
      else console.error('push', code, (e as Error).message);
    }
  }
  return ok;
}
