import { getServiceSupabase } from './supabase-server';
import { getCheckoutSession } from './stripe';
import { emailLayout, escHtml, isEmailConfigured, sendEmail } from './email';
import { ENVIOS, figura, mxn, nombreItem, prepDe, unidades, type ItemPedido } from './tienda';
import { SITE, waLink } from './site';
import { SEPARACION_MS, chocaCon, citaISO, citaTexto, fechaEnvio, fechaLarga, type Cita } from './entregas';
import { calendarioICS } from './calendario';
import { notificar } from './push';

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
  entrega: Cita | null;
  entrega_at: string | null;
  reagendar_token: string;
};

/** Folio corto y fácil de dictar por teléfono: PL-7K3Q9 (sin 0/O ni 1/I). */
export function nuevoFolio() {
  const abc = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  const bytes = crypto.getRandomValues(new Uint8Array(5));
  return `PL-${Array.from(bytes, (b) => abc[b % abc.length]).join('')}`;
}

/** Cuántos de cada diseño: "2 WhatsApp, 1 Instagram…" */
export function resumenDisenos(items: ItemPedido[]) {
  const n = new Map<string, number>();
  for (const it of items) n.set(nombreItem(it), (n.get(nombreItem(it)) ?? 0) + 1);
  return [...n].map(([d, c]) => `${c} ${d}`).join(', ');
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
      ...(ship?.address ? { direccion: { nombre: ship.name ?? null, ...ship.address } } : {}),
      updated_at: new Date().toISOString(),
    })
    .eq('id', pedidoId)
    .eq('status', 'pendiente')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (!pedido) return { already: true };
  await avisarPedido(pedido as Pedido).catch((e) => console.error('correo pedido', e));
  const pp = pedido as Pedido;
  await notificar({
    title: `🛒 Pedido nuevo ${pp.folio} · ${mxn(Number(pp.total_mxn))}`,
    body: `${pp.producto}: ${resumenDisenos(pp.items)}. ${pp.entrega ? `Entrega: ${citaTexto(pp.entrega)}` : 'Envío por paquetería'}`,
    tag: pp.folio,
  }).catch((e) => console.error('push pedido', e));
  return { ok: true };
}

export async function correosAdmins(): Promise<string[]> {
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

/** Día en que hay que mandar un pedido por paquetería (al terminar la preparación). */
export function diaDeEnvio(p: Pick<Pedido, 'producto'> & { paid_at?: string | null; created_at?: string }) {
  const prep = prepDe(p.producto);
  return fechaEnvio(prep, new Date(p.paid_at ?? p.created_at ?? Date.now()));
}

/** Lo que le decimos al cliente de cada tipo de producto que pidió. */
function queLlevas(p: Pedido) {
  const it = p.items;
  return [
    it.some((x) => x.figura && x.armado && !x.nombres && !x.colores) ? 'Tu Paqui-Toy lo imprimimos y te lo entregamos ya armado.' : '',
    it.some((x) => x.colores) ? 'Tus Bombones Clicker los imprimimos en los colores que elegiste y te los entregamos armados.' : '',
    ...[...new Set(it.filter((x) => x.nombres).map((x) => x.figura!))].map((id) => {
      const f = figura(id);
      const [lo, armado] = f?.femenino ? ['la', 'armada'] : ['lo', 'armado'];
      return `Tu ${f?.nombre ?? 'pedido'} ${lo} imprimimos con sus nombres y te ${lo} entregamos ${armado}.${it.some((x) => x.figura === id && x.enlace) ? ' Su sello NFC va grabado con el enlace que nos diste.' : ' Si quieres que su sello NFC abra una canción, video o página, mándanos el enlace por WhatsApp.'}`;
    }),
    it.some((x) => x.figura && !x.armado)
      ? `Tu Paqui-Toy para armar: te mandamos las piezas impresas. Guía de armado: ${[
          ...new Set(it.filter((x) => x.figura && !x.armado).map((x) => x.figura!)),
        ]
          .map((id) => figura(id))
          .filter((f) => f !== undefined)
          .map((f) => `<a href="${SITE.url}${f.guia}">${f.nombre}</a>`)
          .join(', ')}.`
      : '',
    it.some((x) => x.base) ? 'Tus llaveros Spotify los preparamos con tus canciones y colores.' : '',
    it.some((x) => x.diseno)
      ? p.configurados
        ? 'Tus llaveros NFC los grabamos con los enlaces que nos diste, listos para usar.'
        : 'Tus llaveros NFC te llegan listos para que tú los configures con tu celular.'
      : '',
  ].filter(Boolean);
}

async function avisarPedido(p: Pedido) {
  if (!isEmailConfigured()) return;
  const sale = fechaLarga(diaDeEnvio(p));
  const servicio = (p as Pedido & { envio_servicio_nombre?: string | null }).envio_servicio_nombre;
  const envio = ENVIOS.find((e) => e.id === p.envio_tipo)!;
  const lista = p.items
    .map((it, i) => `${i + 1}. <strong>${escHtml(nombreItem(it))}</strong>${it.enlace ? ` → ${escHtml(it.enlace)}` : ''}`)
    .join('<br>');
  const datos = [
    `<strong>${escHtml(p.paquete)}</strong> (${p.cantidad} ${unidades(p.producto, p.cantidad)}) · Total pagado: <strong>${mxn(Number(p.total_mxn))}</strong>`,
    `Diseños: ${escHtml(resumenDisenos(p.items))}`,
    `Lleva:<br>${lista}`,
    p.items.some((it) => it.diseno) && !p.configurados ? 'Los llaveros NFC van <strong>sin configurar</strong> (el cliente los configura).' : '',
    p.entrega
      ? `Entrega: <strong>${escHtml(citaTexto(p.entrega))}</strong> (en tu calendario: abre el archivo adjunto)`
      : `Entrega: ${escHtml(servicio ?? envio.nombre)} · <strong>mándalo el ${escHtml(sale)}</strong>${p.direccion ? `<br>${escHtml(direccionTexto(p.direccion))}` : ''}`,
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
      attachments: p.entrega
        ? [
            {
              filename: `entrega-${p.folio}.ics`,
              content: calendarioICS([p], { nombre: 'Entregas Paquito', metodo: 'PUBLISH' }),
              contentType: 'text/calendar',
            },
          ]
        : undefined,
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
        ...queLlevas(p),
        p.entrega
          ? `Te lo entregamos en <strong>${escHtml(citaTexto(p.entrega))}</strong>. Abre el archivo adjunto para guardarla en tu calendario. Si necesitas cambiarla, <a href="${escHtml(enlaceReagendar(p))}">elige otro día y hora aquí</a>.`
          : `Lo preparamos y lo mandamos el <strong>${escHtml(sale)}</strong>${servicio ? ` por ${escHtml(servicio)}` : ''}. Ese día te mandamos la guía de rastreo por WhatsApp.`,
      ],
      cta: { label: 'Escríbenos por WhatsApp', url: waLink(`Hola, tengo el pedido ${p.folio}`) },
      why: `Te llega porque hiciste un pedido en ${SITE.domain}.`,
    }),
    text: `Recibimos tu pedido ${p.folio}. Total ${mxn(Number(p.total_mxn))}.`,
    attachments: p.entrega
      ? [{ filename: `mi-entrega-${p.folio}.ics`, content: calendarioICS([p], { nombre: SITE.name, cliente: true }), contentType: 'text/calendar' }]
      : undefined,
  });
}

/** ¿Hay otra entrega en OTRO lugar a menos de 1 hora (30 min de entrega + 30 de traslado)? En el mismo lugar no choca. */
export async function horarioChoca(cita: Cita, excluirId?: string) {
  const db = getServiceSupabase();
  if (!db) return false;
  const at = new Date(citaISO(cita)).getTime();
  let q = db
    .from('pedidos')
    .select('entrega_at, entrega')
    .in('status', ['pagado', 'preparando'])
    .gt('entrega_at', new Date(at - SEPARACION_MS).toISOString())
    .lt('entrega_at', new Date(at + SEPARACION_MS).toISOString());
  if (excluirId) q = q.neq('id', excluirId);
  const { data } = await q;
  return (data ?? []).some((o) =>
    chocaCon(at, cita.punto, { at: new Date(o.entrega_at as string).getTime(), punto: (o.entrega as { punto?: string } | null)?.punto ?? '' }),
  );
}

export const enlaceReagendar = (p: { folio: string; reagendar_token: string }) =>
  `${SITE.url}/tienda/reagendar?f=${encodeURIComponent(p.folio)}&k=${encodeURIComponent(p.reagendar_token)}`;

/** Te avisa por correo (con el .ics actualizado) cuando un cliente cambia su cita. */
export async function avisarCambioCita(p: Pedido, antes: Cita | null) {
  if (p.entrega)
    await notificar({ title: `📅 Cita cambiada ${p.folio}`, body: `${p.cliente_nombre}: ahora ${citaTexto(p.entrega)}`, tag: p.folio }).catch(
      () => {},
    );
  if (!isEmailConfigured() || !p.entrega) return;
  for (const to of await correosAdmins()) {
    await sendEmail({
      to,
      subject: `Cita cambiada ${p.folio}: ${citaTexto(p.entrega)}`,
      html: emailLayout({
        title: `${escHtml(p.cliente_nombre)} cambió su entrega`,
        body: [
          `Pedido <strong>${escHtml(p.folio)}</strong> · ${escHtml(resumenDisenos(p.items))}`,
          antes ? `Antes: ${escHtml(citaTexto(antes))}` : '',
          `Ahora: <strong>${escHtml(citaTexto(p.entrega))}</strong>`,
        ].filter(Boolean),
        cta: { label: 'Ver pedidos', url: `${SITE.url}/admin/pedidos` },
        why: 'Te llega porque eres administrador de la tienda.',
      }),
      text: `${p.folio}: nueva entrega ${citaTexto(p.entrega)}`,
      attachments: [
        { filename: `entrega-${p.folio}.ics`, content: calendarioICS([p], { nombre: 'Entregas Paquito' }), contentType: 'text/calendar' },
      ],
    });
  }
}
