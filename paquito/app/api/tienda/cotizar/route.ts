import { json } from '@/lib/supabase-server';
import { aplicarEnvioGratis, cotizarCanasta } from '@/lib/envia';
import { ENVIOS } from '@/lib/tienda';
import { resumenCanasta, validarCanasta } from '@/lib/carrito';

export const dynamic = 'force-dynamic';

/** Opciones de envío (DHL, Estafeta, FedEx) con precio real para el código postal del cliente y lo que lleva en su canasta. */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { cp?: string; lineas?: unknown };
  const cp = String(b.cp ?? '');
  if (!/^\d{5}$/.test(cp)) return json({ error: 'Escribe tu código postal a 5 dígitos.' }, 400);
  const c = validarCanasta(b.lineas);
  if ('error' in c) return json({ error: c.error }, 400);
  const r = resumenCanasta(c.lineas);
  const ops = await cotizarCanasta(cp, r);
  // Si no se pudo cotizar en este momento, ofrecemos el envío estándar de precio fijo.
  if (!ops) {
    const fijo = ENVIOS.find((e) => e.id === 'envio')!.precio;
    return json({
      opciones: [
        {
          id: 'estandar',
          paqueteria: 'DHL, Estafeta o FedEx',
          servicioNombre: 'Envío estándar',
          dias: '2 a 5 días hábiles',
          precio: r.envioGratis ? 0 : fijo,
        },
      ],
      fijo: true,
      gratis: r.envioGratis,
    });
  }
  // Compra de $1,000 o más: la más barata gratis (hasta el tope) y las más rápidas pagan solo la diferencia.
  const lista = r.envioGratis ? aplicarEnvioGratis(ops) : ops;
  return json({
    opciones: lista.map((o) => ({
      id: o.id,
      paqueteria: o.paqueteria,
      servicioNombre: o.servicioNombre,
      dias: o.dias,
      precio: o.precio,
    })),
    gratis: r.envioGratis,
  });
}
