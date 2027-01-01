import { randomBytes, randomInt } from 'node:crypto';
import { LIBRARY } from './library';
import { SITE } from './site';
import { getServiceSupabase } from './supabase-server';
import { getCheckoutSession, stripe } from './stripe';
import { escHtml, isEmailConfigured, sendEmail } from './email';
import { notificar } from './push';
import { LETRAS_FOLIO, grabarMarca } from './marca-3mf';

// Venta de archivos de la biblioteca (modelos y paquetes de paga). SOLO SERVIDOR.
// Los archivos están en el bucket privado «biblioteca-privada» de Supabase; nunca en public/.
// Quien paga recibe un enlace con token: /biblioteca/compra?c=<id>&k=<token>.
// Cada compra tiene un folio (ej. C-7K2X9) que se graba bajo la base de sus 3MF: la copia grabada
// se genera la primera vez que se baja y se guarda en ventas/<id compra>/ dentro del mismo bucket.

export const BUCKET = 'biblioteca-privada';
/** Cuántas veces se puede bajar cada compra (por si se comparte el enlace). */
export const MAX_DESCARGAS = 30;

export type Compra = {
  id: string;
  modelo: string;
  email: string;
  nombre: string | null;
  token: string;
  status: 'pendiente' | 'pagado';
  monto_usd: number;
  licencia_usd: number;
  folio: string | null;
  stripe_session: string | null;
  descargas: number;
};

export const modeloDePaga = (id: string) => LIBRARY.find((m) => m.id === id && m.venta);
export const enlaceCompra = (c: Pick<Compra, 'id' | 'token'>) => `${SITE.url}/biblioteca/compra?c=${c.id}&k=${c.token}`;
/** Texto que se graba bajo la base. */
export const textoMarca = (folio: string) => `PL3D ${folio}`;

const nuevoFolio = () => 'C-' + Array.from({ length: 5 }, () => LETRAS_FOLIO[randomInt(LETRAS_FOLIO.length)]).join('');

/** Crea la compra pendiente y la página de pago de Stripe (en dólares). */
export async function crearCompra(input: { modelo: string; email: string; nombre: string }) {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const m = modeloDePaga(input.modelo);
  if (!m?.venta) throw new Error('modelo');
  const licencia = m.venta.licenciaUsd ?? 0;
  const token = randomBytes(24).toString('base64url');

  let fila: { id: string; folio: string } | null = null;
  for (let i = 0; i < 4 && !fila; i++) {
    const { data, error } = await db
      .from('compras_digitales')
      .insert({
        modelo: m.id,
        email: input.email,
        nombre: input.nombre || null,
        token,
        folio: nuevoFolio(),
        monto_usd: m.venta.usd + licencia,
        licencia_usd: licencia,
      })
      .select('id, folio')
      .single();
    if (error && error.code !== '23505') throw error; // 23505 = folio repetido: se intenta con otro
    fila = data as { id: string; folio: string } | null;
  }
  if (!fila) throw new Error('insert');
  const compra = fila;

  const metadata = { compra: compra.id, folio: compra.folio, modelo: m.id, acepto_solo_digital: 'si', licencia_comercial: licencia ? 'si' : 'no' };
  const n3mf = m.venta.archivos.filter((a) => a.download.endsWith('.3mf')).length;
  const line_items = [
    {
      quantity: 1,
      price_data: {
        currency: 'usd',
        unit_amount: Math.round(m.venta.usd * 100),
        product_data: {
          name: m.paquete ? `ARCHIVOS DIGITALES: ${m.title} (${n3mf} modelos 3MF + guías PDF)` : `ARCHIVO DIGITAL: ${m.title} (3MF + guía PDF)`,
          description: 'Solo los archivos para imprimir en tu impresora 3D. NO incluye nada impreso ni físico. Sin devoluciones.',
        },
      },
    },
    ...(licencia
      ? [
          {
            quantity: 1,
            price_data: {
              currency: 'usd',
              unit_amount: Math.round(licencia * 100),
              product_data: {
                name: 'Licencia comercial',
                description: `Permite vender las figuras impresas de estos diseños. No permite compartir ni vender los archivos. Folio ${compra.folio}.`,
              },
            },
          },
        ]
      : []),
  ];

  const session = await stripe<{ id: string; url: string }>('POST', '/v1/checkout/sessions', {
    mode: 'payment',
    customer_email: input.email,
    client_reference_id: compra.id,
    locale: 'es-419',
    success_url: `${SITE.url}/biblioteca/compra?s={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE.url}/#${m.id}`,
    line_items,
    custom_text: {
      submit: { message: 'Estás comprando SOLO archivos digitales (nada impreso ni físico). Por ser descarga digital no hay devoluciones.' },
    },
    metadata,
    payment_intent_data: { metadata, description: `Archivo digital ${m.title} · ${compra.folio}` },
  });
  await db.from('compras_digitales').update({ stripe_session: session.id }).eq('id', compra.id);
  return session.url;
}

/** Marca la compra como pagada (lo llama el webhook de Stripe y la página de gracias). Idempotente. */
export async function confirmarCompra(sessionId: string): Promise<Compra | null> {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const s = await getCheckoutSession(sessionId);
  const id = (s.metadata as { compra?: string } | undefined)?.compra;
  if (!id || s.payment_status !== 'paid') return null;

  const { data: nueva, error } = await db
    .from('compras_digitales')
    .update({ status: 'pagado', paid_at: new Date().toISOString(), stripe_session: s.id })
    .eq('id', id)
    .eq('status', 'pendiente')
    .select('*')
    .maybeSingle();
  if (error) throw error;
  if (nueva) {
    const c = nueva as Compra;
    const m = modeloDePaga(c.modelo);
    await correoCompra(c).catch((e) => console.error('correo compra', e));
    await notificar({
      title: `💾 Venta de archivo · US$${c.monto_usd}`,
      body: `${m?.title ?? c.modelo}${c.licencia_usd ? ' + licencia comercial' : ''} · folio ${c.folio ?? '—'} · ${c.email}`,
      tag: `compra-${c.id}`,
    }).catch((e) => console.error('push compra', e));
    return c;
  }
  const { data } = await db.from('compras_digitales').select('*').eq('id', id).maybeSingle();
  return (data as Compra | null) ?? null;
}

/** Busca una compra pagada por su enlace (id + token). */
export async function compraPorEnlace(id: string, token: string): Promise<Compra | null> {
  const db = getServiceSupabase();
  if (!db || !/^[0-9a-f-]{36}$/.test(id) || !/^[\w-]{20,64}$/.test(token)) return null;
  const { data } = await db.from('compras_digitales').select('*').eq('id', id).eq('token', token).eq('status', 'pagado').maybeSingle();
  return (data as Compra | null) ?? null;
}

/**
 * Enlace firmado (10 min) para bajar un archivo de la compra. Cuenta la descarga.
 * Los 3MF se entregan con el folio grabado bajo la base (copia propia de esta compra).
 */
export async function enlaceDescarga(c: Compra, archivo: string): Promise<{ url: string } | { error: string }> {
  const db = getServiceSupabase();
  const a = modeloDePaga(c.modelo)?.venta?.archivos.find((x) => x.id === archivo);
  if (!db || !a) return { error: 'Enlace no válido.' };
  if (c.descargas >= MAX_DESCARGAS) return { error: 'Este enlace ya se usó muchas veces. Escríbenos por WhatsApp y te ayudamos.' };
  const store = db.storage.from(BUCKET);

  let ruta = a.ruta;
  if (a.download.endsWith('.3mf') && c.folio) {
    ruta = `ventas/${c.id}/${a.download}`;
    const ya = await store.list(`ventas/${c.id}`, { search: a.download });
    if (!ya.data?.some((f) => f.name === a.download)) {
      try {
        const orig = await store.download(a.ruta);
        if (orig.error || !orig.data) throw orig.error ?? new Error('original');
        const grabado = await grabarMarca(new Uint8Array(await orig.data.arrayBuffer()), textoMarca(c.folio), a.marca);
        const up = await store.upload(ruta, grabado, { contentType: 'model/3mf', upsert: true });
        if (up.error) throw up.error;
      } catch (e) {
        console.error('marca 3mf', c.id, a.ruta, e);
        await notificar({
          title: '⚠️ Falló una descarga',
          body: `No se pudo preparar ${a.download} (folio ${c.folio}). Revisa.`,
          tag: `marca-${c.id}`,
        }).catch(() => {});
        return { error: 'Estamos preparando tu archivo. Intenta de nuevo en un minuto o escríbenos por WhatsApp.' };
      }
    }
  }

  const { data, error } = await store.createSignedUrl(ruta, 600, { download: a.download });
  if (error || !data) return { error: 'No pudimos preparar la descarga. Intenta de nuevo.' };
  await db
    .from('compras_digitales')
    .update({ descargas: c.descargas + 1 })
    .eq('id', c.id);
  return { url: data.signedUrl };
}

async function correoCompra(c: Compra) {
  if (!isEmailConfigured()) return;
  const m = modeloDePaga(c.modelo);
  if (!m?.venta) return;
  const link = enlaceCompra(c);
  const nombre = c.nombre ? escHtml(c.nombre.split(' ')[0]) : '';
  const lista = m.venta.archivos.map((a) => `<li>${escHtml(a.label)} (${a.size})</li>`).join('');
  const uso = c.licencia_usd
    ? `<p><strong>Licencia comercial (folio ${escHtml(c.folio ?? '')}):</strong> puedes vender las figuras impresas de estos diseños. No puedes compartir, revender ni subir los archivos a otras páginas. Reglas completas: ${SITE.url}/biblioteca/licencia</p>`
    : '<p>Es para uso personal: no compartas ni vendas el archivo ni las impresiones.</p>';
  await sendEmail({
    to: c.email,
    subject: `Tus archivos: ${m.title}`,
    html: `<p>¡Hola${nombre ? ` ${nombre}` : ''}! Gracias por tu compra en ${SITE.name}.</p>
<p>Aquí descargas tus archivos de <strong>${escHtml(m.title)}</strong>:</p>
<ul>${lista}</ul>
<p><a href="${link}" style="display:inline-block;background:#1769e0;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700">Descargar mis archivos</a></p>
<p>Guarda este correo: el enlace es tuyo y sirve para volver a bajarlos. Tu folio de compra es <strong>${escHtml(c.folio ?? '')}</strong> y va grabado bajo la base de tus archivos.</p>
${uso}
<p><strong>Recuerda:</strong> compraste archivos digitales para imprimirlos tú; no incluyen nada impreso y no tienen devoluciones. Si lo quieres ya impreso, pídelo en ${SITE.url}/tienda.</p>
<p>¿Dudas? Escríbenos por WhatsApp al ${SITE.whatsappDisplay}.</p>`,
    text: `Gracias por tu compra en ${SITE.name}. Descarga tus archivos de ${m.title} aquí: ${link}\nFolio: ${c.folio ?? ''}. Guarda este correo: el enlace sirve para volver a bajarlos.`,
  });
}
