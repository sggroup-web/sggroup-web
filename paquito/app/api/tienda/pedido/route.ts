import { getServiceSupabase, json } from '@/lib/supabase-server';
import { createOrderCheckout, isStripeConfigured } from '@/lib/stripe';
import { horarioChoca, nuevoFolio } from '@/lib/pedidos';
import {
  DISENOS,
  ENVIOS,
  PREPARACION,
  color,
  costoEnvio,
  normalizarCancion,
  normalizarDato,
  figura,
  paquete,
  paqueteFigura,
  paqueteSpotify,
  type DisenoId,
  type EnvioId,
  type ItemPedido,
} from '@/lib/tienda';
import { SITE } from '@/lib/site';
import { citaISO, validarCita, type Cita } from '@/lib/entregas';
import { aplicarEnvioGratis, buscarCP, cotizar, type DireccionEnvio, type OpcionEnvio } from '@/lib/envia';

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

  const esSpotify = body.producto === 'spotify';
  const esFigura = body.producto === 'paquitoy';
  const p = (esFigura ? paqueteFigura : esSpotify ? paqueteSpotify : paquete)(String(body.paquete ?? ''));
  if (!p) return json({ error: esFigura ? 'Elige cuántas figuras quieres.' : 'Elige un paquete.' }, 400);
  const fig = esFigura ? figura(p.id.replace(/-\d+$/, '')) : undefined;
  const PRODUCTO = fig ? fig.nombre : esSpotify ? 'Llaveros Spotify' : 'Llaveros NFC clicker';
  const prepKey = esFigura ? 'paquitoy' : esSpotify ? 'spotify' : 'llaveros-nfc';
  const pagina = fig ? `paquitoy-${fig.id}` : esSpotify ? 'llaveros-spotify' : 'llaveros-nfc';
  const envio = String(body.envio ?? '') as EnvioId;
  if (!ENVIOS.some((e) => e.id === envio)) return json({ error: 'Elige cómo te lo entregamos.' }, 400);
  const configurados = !esFigura && (esSpotify || body.configurados === true);

  const rawItems = esFigura ? [] : Array.isArray(body.items) ? body.items : [];
  if (!esFigura && rawItems.length !== p.piezas) return json({ error: `Tu paquete lleva ${p.piezas} llaveros.` }, 400);
  if (esFigura && typeof body.armado !== 'boolean') return json({ error: 'Elige si la quieres armada o para armar.' }, 400);
  const items: ItemPedido[] = fig ? Array.from({ length: p.piezas }, () => ({ figura: fig.id, armado: body.armado === true })) : [];
  for (const [i, r] of rawItems.entries()) {
    const it = (r ?? {}) as { diseno?: string; dato?: string; base?: string; ondas?: string };
    if (esSpotify) {
      const dato = String(it.dato ?? '').slice(0, 300);
      const enlace = normalizarCancion(dato);
      if (!enlace) return json({ error: `Llavero ${i + 1}: pega el enlace de la canción de Spotify.`, item: i }, 400);
      const base = color(String(it.base ?? ''));
      const ondas = color(String(it.ondas ?? ''));
      if (!base || !ondas || base.id === ondas.id) return json({ error: `Llavero ${i + 1}: elige dos colores distintos.`, item: i }, 400);
      items.push({ dato, enlace, base: base.id, ondas: ondas.id });
      continue;
    }
    if (!DISENOS.some((d) => d.id === it.diseno)) return json({ error: `Llavero ${i + 1}: diseño no válido.` }, 400);
    const d = it.diseno as DisenoId;
    if (configurados) {
      const dato = String(it.dato ?? '').slice(0, 300);
      const enlace = normalizarDato(d, dato);
      if (!enlace) return json({ error: `Llavero ${i + 1}: revisa el dato para configurarlo.`, item: i }, 400);
      items.push({ diseno: d, dato, enlace });
    } else items.push({ diseno: d });
  }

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
    const r = validarCita(body.cita, PREPARACION[prepKey] ?? 1);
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
  let envioMxn = costoEnvio(p, envio);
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
    const ops = await cotizar(cp, p.piezas, p.precio, undefined, esFigura ? 'figura' : 'llaveros').catch(() => null);
    if (ops) {
      opcion = (p.envioGratis ? aplicarEnvioGratis(ops) : ops).find((o) => o.id === elegida) ?? null;
      if (!opcion) return json({ error: 'Los precios de envío se actualizaron. Elige de nuevo la paquetería, por favor.', recotizar: true }, 409);
      envioMxn = opcion.precio;
    } else if (elegida !== 'estandar') {
      return json({ error: 'Los precios de envío se actualizaron. Elige de nuevo la paquetería, por favor.', recotizar: true }, 409);
    }
  }

  const total = p.precio + envioMxn;
  const folio = nuevoFolio();

  const { data: pedido, error } = await db
    .from('pedidos')
    .insert({
      folio,
      producto: PRODUCTO,
      paquete: p.nombre,
      cantidad: p.piezas,
      subtotal_mxn: p.precio,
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
        {
          nombre: fig
            ? `${p.nombre} (${body.armado ? 'armada' : 'para armar'})`
            : `${PRODUCTO} · ${p.nombre} (${p.piezas} piezas${configurados && !esSpotify ? ', configurados' : ''})`,
          cantidad: 1,
          precioMxn: p.precio,
        },
        { nombre: opcion ? `Envío ${opcion.paqueteria} (${opcion.dias})` : 'Envío a todo México', cantidad: 1, precioMxn: envioMxn },
      ],
      pedirDireccion: false,
      successUrl: `${origin}/tienda/gracias?folio=${folio}&s={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${origin}/tienda/${pagina}?cancelado=1`,
    });
    await db.from('pedidos').update({ stripe_session: session.id }).eq('id', pedido.id);
    return json({ url: session.url, folio });
  } catch (e) {
    console.error('stripe pedido', e);
    await db.from('pedidos').update({ status: 'cancelado' }).eq('id', pedido.id);
    return json({ error: 'No se pudo abrir el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 502);
  }
}
