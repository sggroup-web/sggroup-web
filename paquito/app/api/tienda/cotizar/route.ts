import { json } from '@/lib/supabase-server';
import { aplicarEnvioGratis, cotizar } from '@/lib/envia';
import { ENVIOS, paquete, paqueteFigura, paqueteSpotify } from '@/lib/tienda';

export const dynamic = 'force-dynamic';

/** Opciones de envío (DHL, Estafeta, FedEx) con precio real para el código postal del cliente. */
export async function POST(request: Request) {
  const b = (await request.json().catch(() => ({}))) as { cp?: string; producto?: string; paquete?: string };
  const cp = String(b.cp ?? '');
  if (!/^\d{5}$/.test(cp)) return json({ error: 'Escribe tu código postal a 5 dígitos.' }, 400);
  const esFigura = b.producto === 'paquitoy';
  const p = (esFigura ? paqueteFigura : b.producto === 'spotify' ? paqueteSpotify : paquete)(String(b.paquete ?? ''));
  if (!p) return json({ error: 'Elige un paquete.' }, 400);
  const ops = await cotizar(cp, p.piezas, p.precio, undefined, esFigura ? 'figura' : 'llaveros').catch(() => null);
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
          precio: p.envioGratis ? 0 : fijo,
        },
      ],
      fijo: true,
    });
  }
  // Paquete con envío gratis: la más barata gratis y las más rápidas pagan solo la diferencia.
  const lista = p.envioGratis ? aplicarEnvioGratis(ops) : ops;
  return json({
    opciones: lista.map((o) => ({
      id: o.id,
      paqueteria: o.paqueteria,
      servicioNombre: o.servicioNombre,
      dias: o.dias,
      precio: o.precio,
    })),
    gratis: Boolean(p.envioGratis),
  });
}
