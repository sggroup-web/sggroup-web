import type { Session } from '@supabase/supabase-js';

/** Llama a las rutas /api del sitio con la sesión del cliente. */
export async function api(session: Session, path: string, init: RequestInit = {}) {
  const res = await fetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.access_token}`, ...init.headers },
  });
  const body = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: res.ok, status: res.status, body };
}
