import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { isEmailConfigured, sendEmail } from '@/lib/email';
import { graceEmail, milestoneEmail, weeklyEmail } from '@/lib/notify';

export const dynamic = 'force-dynamic';

// Cuadro "Correos" del panel de administrador.
// GET → qué está configurado. POST → manda al correo del administrador un ejemplo de cada aviso.

export async function GET(request: Request) {
  if (!getServiceSupabase()) return json({ error: 'server_key' }, 503);
  if (!(await getRequestAdmin(request))) return json({ error: 'auth' }, 403);
  return json({ email: isEmailConfigured(), cron: Boolean(process.env.CRON_SECRET) });
}

export async function POST(request: Request) {
  const db = getServiceSupabase();
  if (!db) return json({ error: 'server_key' }, 503);
  const admin = await getRequestAdmin(request);
  if (!admin?.email) return json({ error: 'auth' }, 403);
  if (!isEmailConfigured()) return json({ error: 'email_key', message: 'Falta RESEND_API_KEY en Vercel (y hacer Redeploy).' }, 503);

  // Token real del administrador, para que el enlace «Ya no quiero estos correos» funcione también en la prueba.
  await db.from('notify_prefs').upsert({ user_id: admin.id }, { onConflict: 'user_id', ignoreDuplicates: true });
  const { data: prefs } = await db.from('notify_prefs').select('token').eq('user_id', admin.id).maybeSingle();
  const token = (prefs as { token: string } | null)?.token;
  if (!token) return json({ error: 'prefs', message: 'No pudimos preparar la prueba. Intenta de nuevo.' }, 500);

  const weekly = weeklyEmail(
    {
      total: 37,
      prev: 29,
      clicks: 14,
      top_link: { title: 'Menú (ejemplo)', n: 21 },
      top_place: { city: 'Guadalajara', region: 'JAL', n: 9 },
      top_button: { label: 'WhatsApp', n: 8 },
      best_day: 4,
    },
    token,
  );
  const milestone = milestoneEmail({ title: 'Menú (ejemplo)', milestone: 100, paid: true, token });
  try {
    await sendEmail({ to: admin.email, ...weekly, subject: `[Prueba] ${weekly.subject}` });
    await sendEmail({ to: admin.email, ...milestone, subject: `[Prueba] ${milestone.subject}` });
    const grace = graceEmail({ planName: 'Básico', until: new Date(Date.now() + 7 * 864e5).toISOString(), provider: 'stripe' });
    await sendEmail({ to: admin.email, ...grace, subject: `[Prueba] ${grace.subject}` });
  } catch (e) {
    console.error('correo de prueba', (e as Error).message);
    return json({ error: 'send', message: (e as Error).message }, 502);
  }
  return json({ ok: true, to: admin.email });
}
