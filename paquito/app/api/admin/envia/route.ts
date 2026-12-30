import { getRequestAdmin, getServiceSupabase, json } from '@/lib/supabase-server';
import { buscarCP, comprarGuia, guardarOrigen, isEnviaConfigured, leerOrigen, PAQUETERIAS_ENVIA, type DireccionEnvio } from '@/lib/envia';

export const dynamic = 'force-dynamic';

/** ¿Está conectada Envia? y la dirección de donde mandas (solo administradores). */
export async function GET(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  return json({ configurado: isEnviaConfigured(), origen: await leerOrigen() });
}

/** Guarda la dirección de donde mandas los paquetes. */
export async function PUT(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const t = (k: string, n = 120) =>
    String(b[k] ?? '')
      .trim()
      .slice(0, n);
  const geo = await buscarCP(t('cp', 5)).catch(() => null);
  if (!geo) return json({ error: 'Revisa el código postal.' }, 400);
  const o = {
    nombre: t('nombre', 80),
    tel: t('tel', 20).replace(/\D/g, '').slice(-10),
    email: t('email'),
    calle: t('calle'),
    numero: t('numero', 20),
    colonia: t('colonia'),
    ciudad: geo.ciudad,
    estado: geo.estadoCode,
    cp: geo.cp,
    referencia: t('referencia', 200),
  };
  if (o.nombre.length < 2 || o.tel.length !== 10 || !o.email.includes('@') || o.calle.length < 2 || !o.numero || o.colonia.length < 2)
    return json({ error: 'Llena nombre, WhatsApp, correo, calle, número y colonia.' }, 400);
  await guardarOrigen(o);
  return json({ origen: o, estadoNombre: geo.estado });
}

/** Compra la guía de un pedido (CUESTA: se descuenta de tu saldo de Envia). */
export async function POST(request: Request) {
  if (!(await getRequestAdmin(request))) return json({ error: 'forbidden' }, 403);
  const db = getServiceSupabase()!;
  const b = (await request.json().catch(() => ({}))) as { id?: string };
  const { data: p } = await db
    .from('pedidos')
    .select('*')
    .eq('id', b.id ?? '')
    .maybeSingle();
  if (!p) return json({ error: 'No encontré el pedido.' }, 404);
  if (p.guia) return json({ error: 'Este pedido ya tiene guía.' }, 409);
  if (!['pagado', 'preparando'].includes(p.status)) return json({ error: 'Solo se compra guía de pedidos pagados.' }, 400);
  const d = p.direccion as DireccionEnvio | null;
  if (p.envio_tipo !== 'envio' || !d?.calle || !d?.estado_code || !p.envio_carrier || !p.envio_servicio)
    return json({ error: 'A este pedido le faltan datos para comprar la guía automática. Cómprala en Envia.com y pega el número aquí.' }, 400);
  try {
    const g = await comprarGuia({
      envio_carrier: p.envio_carrier,
      envio_servicio: p.envio_servicio,
      cantidad: p.cantidad,
      subtotal_mxn: p.subtotal_mxn,
      direccion: d,
      cliente_tel: p.cliente_tel,
      cliente_email: p.cliente_email,
      producto: p.producto,
      items: p.items,
    });
    const { data: nuevo } = await db
      .from('pedidos')
      .update({
        guia: g.trackingNumber,
        paqueteria: PAQUETERIAS_ENVIA[p.envio_carrier] ?? p.envio_carrier,
        etiqueta_url: g.label,
        rastreo_url: g.trackUrl,
        envio_costo: g.totalPrice,
        status: 'preparando',
        updated_at: new Date().toISOString(),
      })
      .eq('id', p.id)
      .select('*')
      .single();
    return json({ pedido: nuevo, saldo: g.currentBalance ?? null });
  } catch (e) {
    console.error('envia guia', e);
    const m = (e as Error).message;
    return json(
      { error: /balance|saldo|fondos|insufficient/i.test(m) ? 'No te alcanza el saldo en Envia. Recarga en Envia.com → Pagos y facturación.' : m },
      502,
    );
  }
}
