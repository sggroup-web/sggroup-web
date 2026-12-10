import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { getServerSupabase } from './supabase';

// SOLO PARA EL SERVIDOR (rutas /api). La "secret key" de Supabase salta las reglas RLS:
// vive únicamente en las variables de entorno de Vercel, nunca en el código ni en el navegador.
export function getServiceSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY ?? process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Usuario que hace la petición, a partir del token de sesión que manda la página (Authorization: Bearer …). */
export async function getRequestUser(request: Request): Promise<User | null> {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  const supabase = getServerSupabase();
  if (!token || !supabase) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data.user;
}

export function json(data: unknown, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

/** El usuario de la petición, solo si es administrador (tabla admins). */
export async function getRequestAdmin(request: Request) {
  const user = await getRequestUser(request);
  const db = getServiceSupabase();
  if (!user || !db) return null;
  const { data } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  return data ? user : null;
}
