import { json } from '@/lib/supabase-server';
import { isStripeConfigured } from '@/lib/stripe';
import { crearCompra, modeloDePaga } from '@/lib/compras';

export const dynamic = 'force-dynamic';

// Compra de un archivo de paga de la biblioteca: devuelve la página de pago de Stripe.
export async function POST(request: Request) {
  if (!isStripeConfigured()) return json({ error: 'Los pagos en línea no están disponibles por ahora. Escríbenos por WhatsApp.' }, 503);
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Datos inválidos.' }, 400);
  }
  if (body.web) return json({ error: 'Datos inválidos.' }, 400); // trampa para bots
  const modelo = String(body.modelo ?? '');
  const email = String(body.email ?? '')
    .trim()
    .toLowerCase();
  const nombre = String(body.nombre ?? '')
    .trim()
    .slice(0, 80);
  if (body.acepto !== true) return json({ error: 'Marca la casilla: este pago es solo por el archivo digital.' }, 400);
  if (!modeloDePaga(modelo)) return json({ error: 'Ese archivo no está a la venta.' }, 400);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) return json({ error: 'Revisa tu correo: ahí te llega el archivo.' }, 400);
  try {
    return json({ url: await crearCompra({ modelo, email, nombre }) });
  } catch (e) {
    console.error('compra digital', e);
    return json({ error: 'No pudimos abrir el pago. Intenta de nuevo o escríbenos por WhatsApp.' }, 500);
  }
}
