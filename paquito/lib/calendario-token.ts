import { timingSafeEqual } from 'node:crypto';
import { getServiceSupabase } from './supabase-server';

// Enlace secreto del calendario de entregas (para suscribirse desde el iPhone). SOLO SERVIDOR.
const KEY = 'tienda_calendario_token';

export async function calendarioToken(crear = false): Promise<string | null> {
  const db = getServiceSupabase();
  if (!db) return null;
  const { data } = await db.from('app_settings').select('value').eq('key', KEY).maybeSingle();
  if (data?.value) return data.value as string;
  if (!crear) return null;
  const token = Buffer.from(crypto.getRandomValues(new Uint8Array(24))).toString('base64url');
  await db.from('app_settings').upsert({ key: KEY, value: token, updated_at: new Date().toISOString() }, { onConflict: 'key' });
  return token;
}

export async function tokenValido(t: string) {
  const real = await calendarioToken();
  if (!real || t.length !== real.length) return false;
  return timingSafeEqual(Buffer.from(t), Buffer.from(real));
}
