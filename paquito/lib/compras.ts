import { randomBytes } from 'node:crypto';
import { LIBRARY } from './library';
import { SITE } from './site';
import { getServiceSupabase } from './supabase-server';
import { getCheckoutSession, stripe } from './stripe';
import { escHtml, isEmailConfigured, sendEmail } from './email';
import { notificar } from './push';

// Venta de archivos de la biblioteca (modelos de paga). SOLO SERVIDOR.
// Los archivos están en el bucket privado «biblioteca-privada» de Supabase; nunca en public/.
// Quien paga recibe un enlace con token: /biblioteca/compra?c=<id>&k=<token>.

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
  stripe_session: string | null;
  descargas: number;
};

export const modeloDePaga = (id: string) => LIBRARY.find((m) => m.id === id && m.venta);
export const enlaceCompra = (c: Pick<Compra, 'id' | 'token'>) => `${SITE.url}/biblioteca/compra?c=${c.id}&k=${c.token}`;

/** Crea la compra pendiente y la página de pago de Stripe (en dólares). */
export async function crearCompra(input: { modelo: string; email: string; nombre: string }) {
  const db = getServiceSupabase();
  if (!db) throw new Error('Falta SUPABASE_SECRET_KEY');
  const m = modeloDePaga(input.modelo);
  if (!m?.venta) throw new Error('modelo');
  const token = randomBytes(24).toString('base64url');
  const { data: compra, error } = await db
    .from('compras_digitales')
    .insert({ modelo: m.id, email: input.email, nombre: input.nombre || null, token, monto_usd: m.venta.usd })
    .select('id')
    .single();
  if (error || !compra) throw error ?? new Error('insert');

  const metadata = { compra: compra.id as string, modelo: m.id, acepto_solo_digital: 'si' };
  const session = await stripe<{ id: string; url: string }>('POST', '/v1/checkout/sessions', {
    mode: 'payment',
    customer_email: input.email,
    client_reference_id: compra.id as string,
    locale: 'es-419',
    success_url: `${SITE.url}/biblioteca/compra?s={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SITE.url}/#${m.id}`,
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: Math.round(m.venta.usd * 100),
          product_data: {
            name: `ARCHIVO DIGITAL: ${m.title} (3MF + guía PDF)`,
            description: 'Solo el archivo para imprimir en tu impresora 3D. NO incluye figura física. Sin devoluciones.',
          },
        },
      },
    ],
    custom_text: {
      submit: { message: 'Estás comprando SOLO el archivo digital (no una figura física). Por ser descarga digital no hay devoluciones.' },
    },
    metadata,
    payment_intent_data: { metadata, description: `Archivo digital ${m.title}` },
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
      body: `${m?.title ?? c.modelo} · ${c.email}`,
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

/** Enlace firmado (10 min) para bajar un archivo de la compra. Cuenta la descarga. */
export async function enlaceDescarga(c: Compra, archivo: string): Promise<string | null> {
  const db = getServiceSupabase();
  const a = modeloDePaga(c.modelo)?.venta?.archivos.find((x) => x.id === archivo);
  if (!db || !a || c.descargas >= MAX_DESCARGAS) return null;
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(a.ruta, 600, { download: a.download });
  if (error || !data) return null;
  await db
    .from('compras_digitales')
    .update({ descargas: c.descargas + 1 })
    .eq('id', c.id);
  return data.signedUrl;
}

async function correoCompra(c: Compra) {
  if (!isEmailConfigured()) return;
  const m = modeloDePaga(c.modelo);
  if (!m?.venta) return;
  const link = enlaceCompra(c);
  const nombre = c.nombre ? escHtml(c.nombre.split(' ')[0]) : '';
  const lista = m.venta.archivos.map((a) => `<li>${escHtml(a.label)} (${a.size})</li>`).join('');
  await sendEmail({
    to: c.email,
    subject: `Tu archivo: ${m.title}`,
    html: `<p>¡Hola${nombre ? ` ${nombre}` : ''}! Gracias por tu compra en ${SITE.name}.</p>
<p>Aquí descargas tus archivos de <strong>${escHtml(m.title)}</strong>:</p>
<ul>${lista}</ul>
<p><a href="${link}" style="display:inline-block;background:#1769e0;color:#fff;padding:12px 20px;border-radius:12px;text-decoration:none;font-weight:700">Descargar mis archivos</a></p>
<p>Guarda este correo: el enlace es tuyo y sirve para volver a bajarlos. Es para uso personal; no compartas ni vendas el archivo ni las impresiones.</p>
<p><strong>Recuerda:</strong> compraste el archivo digital para imprimirlo tú; no incluye figura física y no tiene devoluciones. Si la quieres ya impresa, pídela en ${SITE.url}/tienda.</p>
<p>¿Dudas? Escríbenos por WhatsApp al ${SITE.whatsappDisplay}.</p>`,
    text: `Gracias por tu compra en ${SITE.name}. Descarga tus archivos de ${m.title} aquí: ${link}\nGuarda este correo: el enlace sirve para volver a bajarlos. Es para uso personal.`,
  });
}
