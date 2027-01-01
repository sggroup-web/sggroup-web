import { getServiceSupabase, json } from '@/lib/supabase-server';
import { createOrderCheckout, isStripeConfigured } from '@/lib/stripe';
import { horarioChoca, nuevoFolio } from '@/lib/pedidos';
import { ENVIOS, type EnvioId, type ItemPedido } from '@/lib/tienda';
import { resumenCanasta, validarCanasta } from '@/lib/carrito';
import { SITE } from '@/lib/site';
import { citaISO, validarCita, type Cita } from '@/lib/entregas';
import { aplicarEnvioGratis, buscarCP, cotizarCanasta, type DireccionEnvio, type OpcionEnvio } from '@/lib/envia';

export const dynamic = 'force-dynamic';

// Crea el pedido (pendiente de pago) y devuelve la página de pago de Stripe.
// El precio SIEMPRE se calcula aquí con lib/tienda.ts; lo que mande el navegador solo dice qué eligió.
export async function POST(request: Request) {
  if (!isStripeConfigured()) return json({ error: 'Los pagos en línea no están disponibles por ahora. Escríbenos por WhatsApp.' }, 503);
  const db = getServiceSupabase();
  if (!db) return json({ error: 'La tienda no está disponible por ahora.' }, 503);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Datos inválidos.' }, 400);
  }
  if (body.web) return json({ error: 'Datos inválidos.' }, 400); // campo trampa para bots

  const c = validarCanasta(body.lineas);
  if ('error' in c) return json({ error: c.error }, 400);
  const lineas = c.lineas;
  const r0 = resumenCanasta(lineas);
  const envio = String(body.envio ?? '') as EnvioId;
  if (!ENVIOS.some((e) => e.id === envio)) return json({ error: 'Elige cómo te lo entregamos.' }, 400);
  const items: ItemPedido[] = lineas.flatMap((l) => l.items);
  const configurados = lineas.some((l) => l.configurados && l.producto === 'Llaveros NFC clicker');
  const PRODUCTO = [...new Set(lineas.map((l) => l.producto))].join(' + ');
  const PAQUETE = lineas
    .map((l) =>
      l.items[0]?.nombres || l.items[0]?.colores
        ? `${l.titulo} (${l.detalle})`
        : l.figuras
          ? `${l.titulo} (${l.items[0]?.armado ? 'armada' : 'para armar'})`
          : l.titulo,
    )
    .join(' + ');

  const nombre = String(body.nombre ?? '')
    .trim()
    .slice(0, 80);
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase()
    .slice(0, 120);
  const tel = String(body.tel ?? '')
    .replace(/\D/g, '')
    .slice(-10);
  const notas =
    String(body.notas ?? '')
      .trim()
      .slice(0, 500) || null;
  if (nombre.length < 2) return json({ error: 'Escribe tu nombre.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: 'Revisa tu correo.' }, 400);
  if (tel.length !== 10) return json({ error: 'Escribe tu WhatsApp a 10 dígitos.' }, 400);

  // Entrega personal: punto, día (después de los días de preparación) y hora libre.
  let cita: Cita | null = null;
  if (envio === 'entrega') {
    const r = validarCita(body.cita, r0.prepDias);
    if ('error' in r) return json({ error: r.error }, 400);
    cita = r.cita;
    if (await horarioChoca(cita))
      return json(
        { error: 'A esa hora estamos entregando en otro lugar (necesitamos 30 min para trasladarnos). Elige otra hora o ese mismo punto.' },
        409,
      );
  }

  // Envío por paquetería: dirección completa y la opción que eligió, cotizada OTRA VEZ aquí (el precio no lo pone el navegador).
  let direccion: DireccionEnvio | null = null;
  let opcion: OpcionEnvio | null = null;
  let envioMxn = envio === 'envio' && !r0.envioGratis ? ENVIOS.find((e) => e.id === 'envio')!.precio : 0;
  if (envio === 'envio') {
    const d = (body.direccion ?? {}) as Record<string, unknown>;
    const t = (k: string, n = 120) =>
      String(d[k] ?? '')
        .trim()
        .slice(0, n);
    const cp = t('cp', 5);
    const geo = /^\d{5}$/.test(cp) ? await buscarCP(cp).catch(() => null) : null;
    if (!geo) return json({ error: 'Revisa tu código postal.' }, 400);
    const calle = t('calle');
    const numero = t('numero', 20);
    const colonia = t('colonia');
    if (calle.length < 2 || !numero || colonia.length < 2) return json({ error: 'Completa tu dirección: calle, número y colonia.' }, 400);
    const interior = t('interior', 20) || null;
    const referencia = t('referencia', 200) || null;
    direccion = {
      nombre,
      calle,
      numero,
      interior,
      colonia,
      ciudad: geo.ciudad,
      estado: geo.estado,
      estado_code: geo.estadoCode,
      cp,
      referencia,
      line1: `${calle} ${numero}${interior ? ` int. ${interior}` : ''}`,
      line2: [colonia, referencia].filter(Boolean).join(' · ') || null,
      city: geo.ciudad,
      state: geo.estado,
      postal_code: cp,
    };
    const elegida = String(body.opcionEnvio ?? '');
    const ops = await cotizarCanasta(cp, r0);
    if (ops) {
      opcion = (r0.envioGratis ? aplicarEnvioGratis(ops) : ops).find((o) => o.id === elegida) ?? null;
      if (!opcion) return json({ error: 'Los precios de envío se actualizaron. Elige de nuevo la paquetería, por favor.', recotizar: true }, 409);
      envioMxn = opcion.precio;
    } else if (elegida !== 'estandar') {
      return json({ error: 'Los precios de envío se actualizaron. Elige de nuevo la paquetería, por favor.', recotizar: true }, 409);
    }
  }

  const total = r0.subtotal + envioMxn;
  const folio = nuevoFolio();

  const { data: pedido, error } = await db
    .from('pedidos')
    .insert({
      folio,
      producto: PRODUCTO,
      paquete: PAQUETE.slice(0, 500),
      cantidad: items.length,
      subtotal_mxn: r0.subtotal,
      envio_tipo: envio,
      envio_mxn: envioMxn,
      total_mxn: total,
      configurados,
      items,
      cliente_nombre: nombre,
      cliente_email: email,
      cliente_tel: tel,
      notas,
      entrega: cita,
      entrega_at: cita ? citaISO(cita) : null,
      direccion,
      envio_carrier: opcion?.carrier ?? null,
      envio_servicio: opcion?.servicio ?? null,
      envio_servicio_nombre: opcion ? `${opcion.paqueteria} · ${opcion.servicioNombre}` : null,
      envio_costo: opcion?.costo ?? null,
      paqueteria: opcion?.paqueteria ?? null,
    })
    .select('id')
    .single();
  if (error || !pedido) {
    console.error('pedido', error);
    return json({ error: 'No se pudo guardar tu pedido. Intenta de nuevo.' }, 500);
  }

  try {
    const origin = SITE.url;
    const session = await createOrderCheckout({
      pedidoId: pedido.id,
      folio,
      email,
      lineas: [
        ...lineas.map((l) => ({ nombre: `${l.titulo} (${l.detalle})`, cantidad: 1, precioMxn: l.paquete.precio })),
        { nombre: opcion ? `Envío ${opcion.paqueteria} (${opcion.dias})` : 'Envío a todo México', cantidad: 1, precioMxn: envioMxn },
      ],
      pedirDireccion: false,
      successUrl: `${origin}/tienda/gracias?folio=${folio}&s={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/tienda/canasta?cancelado=1`,
    });
    await db.from('pedidos').update({ stripe_session: session.id }).eq('id', pedido.id);
    return json({ url: session.url, folio });
  } catch (e) {
    console.error('stripe pedido', e);
    await db.from('pedidos').update({ status: 'cancelado' }).eq('id', pedido.id);
    return json({ error: 'No se pudo abrir el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 502);
  }
}
