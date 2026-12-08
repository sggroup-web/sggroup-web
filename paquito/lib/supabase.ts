import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// Son claves PÚBLICAS de Supabase (pensadas para ir en el navegador).
// La seguridad la dan las reglas RLS de supabase/schema.sql, no esconder estas claves.
// Nunca pongas aquí la "service_role" / "secret key".
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key);

let browserClient: SupabaseClient | null = null;

/** Cliente para el panel de administración (guarda la sesión en el navegador). */
export function getBrowserSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  browserClient ??= createClient(url, key);
  return browserClient;
}

/** Cliente sin sesión para el servidor (redirecciones /t/<código>). */
export function getServerSupabase(): SupabaseClient | null {
  if (!url || !key) return null;
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
