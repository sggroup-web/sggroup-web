import { getServiceSupabase } from './supabase-server';
import { getCheckoutSession } from './stripe';
import { emailLayout, escHtml, isEmailConfigured, sendEmail } from './email';
import { DISENOS, ENVIOS, mxn, type ItemPedido } from './tienda';
import { SITE, waLink } from './site';

// Pedidos de la tienda. SOLO SERVIDOR.

export type Pedido = {
  id: string;
  folio: string;
  created_at: string;
  status: string;
  producto: string;
  paquete: string;
  cantidad: number;
  subtotal_mxn: number;
  envio_tipo: 'entrega' | 'envio';
  envio_mxn: number;
  total_mxn: number;
  configurados: boolean;
  items: ItemPedido[];
  cliente_nombre: string;
  cliente_email: string;
  cliente_tel: string;
  direccion: Record<string, string | null> | null;
  notas: string | null;
  stripe_session: string | null;
  paid_at: string | null;
};

/** Folio corto y fácil de dictar por teléfono: PL-7K3Q9 (sin 0/O ni 1/I). */
export function nuevoFolio() {
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return `PL-${Array.from(bytes, (b) => abc[b % abc.length]).join('')}`;
}

const nombreDiseno = (id: string) => DISENOS.find((d) => d.id === id)?.nombre ?? id;

/** Cuántos de cada diseño: "2 WhatsApp, 1 Instagram…" */
export function resumenDisenos(items: ItemPedido[]) {
  const n = new Map<string, number>();
  for (const it of items) n.set(it.diseno, (n.get(it.diseno) ?? 0) + 1);
  return [...n].map(([d, c]) => `${c} ${nombreDiseno(d)}`).join(', ');
}

export function direccionTexto(d: Pedido['direccion']) {
  if (!d) return '';
  return [d.line1, d.line2, d.city, d.state, d.postal_code].filter(Boolean).join(', ');
}

/**
 * Stripe avisó que se pagó: lo confirmamos con Stripe (no con el aviso), marcamos el pedido como pagado
 * y mandamos los correos. Si ya estaba pagado no hace nada (Stripe puede repetir avisos).
 */
export async function confirmarPago(sessionId: string) {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const s = await getCheckoutSession(sessionId);
  const pedidoId = s.metadata?.pedido;
  if (!pedidoId || s.payment_status !== 'paid') return { ignored: true };

  const ship = s.collected_information?.shipping_details ?? s.shipping_details ?? null;
  const { data: pedido, error } = await db
    .from('pedidos')
    .update({
      status: 'pagado',
      paid_at: new Date().toISOString(),
      stripe_session: s.id,
      direccion: ship?.address ? { nombre: ship.name ?? null, ...ship.address } : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', pedidoId)
    .eq('status', 'pendiente')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!pedido) return { already: true };
  await avisarPedido(pedido as Pedido).catch((e) => console.error('correo pedido', e));
  return { ok: true };
}

async function correosAdmins(): Promise<string[]> {
  const db = getServiceSupabase();
  if (!db) return [];
  const { data } = await db.from('admins').select('user_id');
  const out: string[] = [];
  for (const a of data ?? []) {
    const { data: u } = await db.auth.admin.getUserById(a.user_id as string);
    if (u?.user?.email) out.push(u.user.email);
  }
  return out;
}

async function avisarPedido(p: Pedido) {
  if (!isEmailConfigured()) return;
  const envio = ENVIOS.find((e) => e.id === p.envio_tipo)!;
  const lista = p.items
    .map((it, i) => `${i + 1}. <strong>${escHtml(nombreDiseno(it.diseno))}</strong>${p.configurados && it.enlace ? ` → ${escHtml(it.enlace)}` : ''}`)
    .join('<br>');
  const datos = [
    `<strong>${escHtml(p.paquete)}</strong> (${p.cantidad} llaveros) · Total pagado: <strong>${mxn(Number(p.total_mxn))}</strong>`,
    `Diseños: ${escHtml(resumenDisenos(p.items))}`,
    p.configurados ? `Van <strong>configurados</strong>:<br>${lista}` : 'Van <strong>sin configurar</strong> (el cliente los configura).',
    `Entrega: ${escHtml(envio.nombre)}${p.direccion ? `<br>${escHtml(direccionTexto(p.direccion))}` : ''}`,
    `Cliente: ${escHtml(p.cliente_nombre)} · ${escHtml(p.cliente_tel)} · ${escHtml(p.cliente_email)}`,
    p.notas ? `Notas: ${escHtml(p.notas)}` : '',
  ].filter(Boolean);

  for (const to of await correosAdmins()) {
    await sendEmail({
      to,
      subject: `Nuevo pedido pagado ${p.folio} · ${p.paquete}`,
      html: emailLayout({
        title: `Nuevo pedido ${p.folio}`,
        body: datos,
        cta: { label: 'Ver pedidos', url: `${SITE.url}/admin/pedidos` },
        why: 'Te llega porque eres administrador de la tienda.',
      }),
      text: `Nuevo pedido ${p.folio}: ${p.paquete}, ${mxn(Number(p.total_mxn))}. ${SITE.url}/admin/pedidos`,
    });
  }

  await sendEmail({
    to: p.cliente_email,
    subject: `Recibimos tu pedido ${p.folio}`,
    html: emailLayout({
      title: `¡Gracias, ${escHtml(p.cliente_nombre.split(' ')[0])}! Recibimos tu pedido`,
      body: [
        `Folio: <strong>${escHtml(p.folio)}</strong>`,
        `${escHtml(p.paquete)}: ${escHtml(resumenDisenos(p.items))}. Total: <strong>${mxn(Number(p.total_mxn))}</strong>.`,
        p.configurados
          ? 'Los grabamos con los enlaces que nos diste, listos para usar.'
          : 'Te llegan listos para que tú los configures con tu celular.',
        p.envio_tipo === 'entrega'
          ? 'Te escribimos por WhatsApp para acordar el punto de entrega en Toluca o Metepec.'
          : 'Te mandamos la guía de rastreo por WhatsApp cuando salga tu paquete.',
      ],
      cta: { label: 'Escríbenos por WhatsApp', url: waLink(`Hola, tengo el pedido ${p.folio}`) },
      why: `Te llega porque hiciste un pedido en ${SITE.domain}.`,
    }),
    text: `Recibimos tu pedido ${p.folio}. Total ${mxn(Number(p.total_mxn))}.`,
  });
}
