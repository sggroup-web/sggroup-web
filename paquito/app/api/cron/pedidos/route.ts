import { NextResponse, type NextRequest } from 'next/server';
import { getServiceSupabase } from '@/lib/supabase-server';
import { emailLayout, escHtml, isEmailConfigured, sendEmail } from '@/lib/email';
import { correosAdmins, resumenDisenos, type Pedido } from '@/lib/pedidos';
import { hoyMx, punto, sumarDias } from '@/lib/entregas';
import { calendarioICS } from '@/lib/calendario';
import { SITE } from '@/lib/site';
import { notificar } from '@/lib/push';

// Resumen diario de la tienda (Vercel Cron, 7:07 a. m. de Toluca; ver vercel.json):
// entregas de hoy y mañana, envíos por mandar y pedidos por preparar. Llega al correo de los administradores.
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const hora = (iso: string) => new Date(iso).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Mexico_City' });
const dia = (iso: string) => new Date(iso).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'no autorizado' }, { status: 401 });
  }
  const db = getServiceSupabase();
  if (!db) return NextResponse.json({ error: 'Falta SUPABASE_SECRET_KEY' }, { status: 503 });

  const { data } = await db.from('pedidos').select('*').in('status', ['pagado', 'preparando']).order('entrega_at', { nullsFirst: false });
  const pedidos = (data ?? []) as Pedido[];
  if (!pedidos.length) return NextResponse.json({ ok: true, pedidos: 0 });

  const hoy = hoyMx();
  const manana = sumarDias(hoy, 1);
  const linea = (p: Pedido) =>
    `<strong>${escHtml(p.folio)}</strong> · ${escHtml(p.producto)} · ${escHtml(resumenDisenos(p.items))} · ${escHtml(p.cliente_nombre)} (${escHtml(p.cliente_tel)})`;
  const cita = (p: Pedido) => `${hora(p.entrega_at!)} · ${escHtml(punto(p.entrega!.punto)?.nombre ?? '')} · ${linea(p)}`;

  const deHoy = pedidos.filter((p) => p.entrega_at && dia(p.entrega_at) === hoy);
  const deManana = pedidos.filter((p) => p.entrega_at && dia(p.entrega_at) === manana);
  const proximas = pedidos.filter((p) => p.entrega_at && dia(p.entrega_at) > manana);
  const envios = pedidos.filter((p) => p.envio_tipo === 'envio');

  const seccion = (titulo: string, items: string[]) => (items.length ? `<strong>${titulo} (${items.length})</strong><br>${items.join('<br>')}` : '');
  const body = [
    `Tienes <strong>${pedidos.length}</strong> pedido${pedidos.length === 1 ? '' : 's'} pagado${pedidos.length === 1 ? '' : 's'} por entregar.`,
    seccion('📍 Entregas de HOY', deHoy.map(cita)),
    seccion('🗓️ Entregas de mañana (prepáralas hoy)', deManana.map(cita)),
    seccion('📦 Envíos por paquetería', envios.map(linea)),
    seccion(
      'Próximas entregas',
      proximas.map((p) => `${dia(p.entrega_at!)} ${cita(p)}`),
    ),
  ].filter(Boolean);

  await notificar({
    title: `☀️ Hoy: ${deHoy.length} entrega${deHoy.length === 1 ? '' : 's'} · ${pedidos.length} por entregar`,
    body: [
      deHoy.length ? `Hoy: ${deHoy.map((p) => `${hora(p.entrega_at!)} ${punto(p.entrega!.punto)?.nombre ?? ''}`).join(', ')}` : '',
      deManana.length ? `Mañana: ${deManana.length}` : '',
      envios.length ? `Envíos: ${envios.length}` : '',
    ]
      .filter(Boolean)
      .join(' · '),
    tag: 'resumen',
  }).catch((e) => console.error('push resumen', e));
  if (!isEmailConfigured()) return NextResponse.json({ ok: true, pedidos: pedidos.length, correos: 0 });

  const conCita = pedidos.filter((p) => p.entrega_at);
  let enviados = 0;
  for (const to of await correosAdmins()) {
    await sendEmail({
      to,
      subject: `Tus pedidos de hoy: ${deHoy.length} entrega${deHoy.length === 1 ? '' : 's'} · ${pedidos.length} pendiente${pedidos.length === 1 ? '' : 's'}`,
      html: emailLayout({
        title: 'Resumen de pedidos',
        body,
        cta: { label: 'Abrir pedidos', url: `${SITE.url}/admin/pedidos` },
        why: 'Te llega cada mañana porque eres administrador de la tienda.',
      }),
      text: `Tienes ${pedidos.length} pedidos por entregar. ${SITE.url}/admin/pedidos`,
      attachments: conCita.length
        ? [{ filename: 'entregas.ics', content: calendarioICS(conCita, { nombre: 'Entregas Paquito' }), contentType: 'text/calendar' }]
        : undefined,
    });
    enviados++;
  }
  return NextResponse.json({ ok: true, pedidos: pedidos.length, correos: enviados });
}
