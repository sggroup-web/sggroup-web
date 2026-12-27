import { getServiceSupabase, json } from '@/lib/supabase-server';
import { createOrderCheckout, isStripeConfigured } from '@/lib/stripe';
import { nuevoFolio } from '@/lib/pedidos';
import { DISENOS, ENVIOS, costoEnvio, normalizarDato, paquete, type DisenoId, type EnvioId, type ItemPedido } from '@/lib/tienda';
import { SITE } from '@/lib/site';

export const dynamic = 'force-dynamic';

const PRODUCTO = 'Llaveros NFC clicker';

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

  const p = paquete(String(body.paquete ?? ''));
  if (!p) return json({ error: 'Elige un paquete.' }, 400);
  const envio = String(body.envio ?? '') as EnvioId;
  if (!ENVIOS.some((e) => e.id === envio)) return json({ error: 'Elige cómo te lo entregamos.' }, 400);
  const configurados = body.configurados === true;

  const rawItems = Array.isArray(body.items) ? body.items : [];
  if (rawItems.length !== p.piezas) return json({ error: `Tu paquete lleva ${p.piezas} llaveros.` }, 400);
  const items: ItemPedido[] = [];
  for (const [i, r] of rawItems.entries()) {
    const it = (r ?? {}) as { diseno?: string; dato?: string };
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

  const envioMxn = costoEnvio(p, envio);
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
        { nombre: `${PRODUCTO} · ${p.nombre} (${p.piezas} piezas${configurados ? ', configurados' : ''})`, cantidad: 1, precioMxn: p.precio },
        { nombre: 'Envío a todo México', cantidad: 1, precioMxn: envioMxn },
      ],
      pedirDireccion: envio === 'envio',
      successUrl: `${origin}/tienda/gracias?folio=${folio}`,
      cancelUrl: `${origin}/tienda/llaveros-nfc?cancelado=1`,
    });
    await db.from('pedidos').update({ stripe_session: session.id }).eq('id', pedido.id);
    return json({ url: session.url, folio });
  } catch (e) {
    console.error('stripe pedido', e);
    await db.from('pedidos').update({ status: 'cancelado' }).eq('id', pedido.id);
    return json({ error: 'No se pudo abrir el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 502);
  }
}
