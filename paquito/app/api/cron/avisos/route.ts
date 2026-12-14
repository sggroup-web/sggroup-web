import { NextResponse, type NextRequest } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase-server';
import { isEmailConfigured, sendEmail } from '@/lib/email';
import { milestoneEmail, weeklyEmail, type WeeklyData } from '@/lib/notify';
import { sendGraceNotices } from '@/lib/billing-emails';

// Aviso diario (Vercel Cron, ver vercel.json): termina los días de gracia vencidos, manda correos de logros y, los lunes, el resumen semanal.
// Solo responde a Vercel: pide la variable CRON_SECRET (Vercel la manda como "Authorization: Bearer …").
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  }
  const db = getServiceSupabase();
  if (!db) return NextResponse.json({ error: 'Falta SUPABASE_SECRET_KEY' }, { status: 503 });

  const out = { milestones: 0, weekly: 0, errors: 0, grace_ended: 0, grace_notices: 0 };

  // 0) Se acabaron los 7 días de gracia sin pagar: el plan queda en pausa (siguen sus 2 primeros QR).
  const { data: ended, error: gErr } = await db.rpc('expire_grace');
  if (gErr) console.error('expire_grace', gErr.message);
  out.grace_ended = typeof ended === 'number' ? ended : 0;

  if (!isEmailConfigured()) return NextResponse.json({ ...out, error: 'Falta RESEND_API_KEY' }, { status: 503 });

  // Respaldo: correos de «no pudimos cobrar» que no salieron al recibir el aviso del pago.
  out.grace_notices = await sendGraceNotices(db);

  // 1) Logros: el más alto nuevo de cada QR.
  const { data: ms, error: msErr } = await db.rpc('collect_milestones');
  if (msErr) console.error('collect_milestones', msErr.message);
  const done: string[] = [];
  for (const m of (ms ?? []) as { link_id: string; milestone: number; title: string; email: string; token: string; paid: boolean }[]) {
    try {
      await sendEmail({ to: m.email, ...milestoneEmail(m) });
      done.push(m.link_id);
      out.milestones++;
    } catch (e) {
      out.errors++;
      console.error('correo de logro', (e as Error).message);
    }
  }
  if (done.length) await db.rpc('mark_milestones_notified', { p_links: done });

  // 2) Resumen semanal: los lunes (hora del centro de México).
  const weekday = new Intl.DateTimeFormat('en-US', { weekday: 'short', timeZone: 'America/Mexico_City' }).format(new Date());
  if (weekday === 'Mon' || request.nextUrl.searchParams.get('semanal') === '1') {
    const { data: ws, error: wErr } = await db.rpc('weekly_digests');
    if (wErr) console.error('weekly_digests', wErr.message);
    for (const w of (ws ?? []) as { user_id: string; email: string; token: string; data: WeeklyData }[]) {
      try {
        await sendEmail({ to: w.email, ...weeklyEmail(w.data, w.token) });
        await db.rpc('mark_weekly_sent', { p_user: w.user_id });
        out.weekly++;
      } catch (e) {
        out.errors++;
        console.error('resumen semanal', (e as Error).message);
      }
    }
  }

  return NextResponse.json(out);
}
