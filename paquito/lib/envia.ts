import { getServiceSupabase } from './supabase-server';
import { figura } from './tienda';

// Envia.com: cotizar envíos y comprar guías. SOLO SERVIDOR.
// La clave va en Vercel (ENVIA_API_KEY). La dirección de donde mandas se guarda en app_settings (privada), nunca en el código.

const SHIP = 'https://api.envia.com';
const GEO = 'https://geocodes.envia.com';
/** Paqueterías que ofrecemos al cliente. */
export const PAQUETERIAS_ENVIA: Record<string, string> = { dhl: 'DHL', estafeta: 'Estafeta', fedex: 'FedEx' };
const ORIGEN_KEY = 'envio_origen';

export const isEnviaConfigured = () => Boolean(process.env.ENVIA_API_KEY);

export type Origen = {
  nombre: string;
  tel: string;
  email: string;
  calle: string;
  numero: string;
  colonia: string;
  ciudad: string;
  estado: string; // código de 2 letras que da Envia
  cp: string;
  referencia?: string;
};

/** Dirección del cliente que guardamos en el pedido (también sirve para el texto de la guía). */
export type DireccionEnvio = {
  nombre: string;
  calle: string;
  numero: string;
  interior?: string | null;
  colonia: string;
  ciudad: string;
  estado: string; // nombre
  estado_code: string;
  cp: string;
  referencia?: string | null;
  // Compatibles con el formato anterior (Stripe) para mostrar el texto.
  line1: string;
  line2: string | null;
  city: string;
  state: string;
  postal_code: string;
};

export type OpcionEnvio = {
  id: string; // carrier|service
  carrier: string;
  paqueteria: string;
  servicio: string;
  servicioNombre: string;
  dias: string;
  costo: number; // lo que nos cobra Envia
  precio: number; // lo que paga el cliente
};

async function envia<T>(path: string, body: unknown, base = SHIP): Promise<T> {
  const res = await fetch(`${base}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ENVIA_API_KEY}` },
    body: JSON.stringify(body),
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  });
  const out = (await res.json().catch(() => ({}))) as T & { meta?: string; error?: { message?: string; description?: string } };
  if (!res.ok || out.meta === 'error') {
    const m = out.error?.description || out.error?.message || `HTTP ${res.status}`;
    throw new Error(`Envia: ${m}`);
  }
  return out;
}

/** Ciudad, estado y colonias de un código postal (no necesita clave). */
export async function buscarCP(cp: string) {
  if (!/^\d{5}$/.test(cp)) return null;
  const res = await fetch(`${GEO}/zipcode/MX/${cp}`, { next: { revalidate: 60 * 60 * 24 * 30 }, signal: AbortSignal.timeout(10000) });
  if (!res.ok) return null;
  const data = (await res.json().catch(() => [])) as {
    zip_code: string;
    locality?: string;
    suburbs?: string[];
    state: { name: string; code: { '2digit': string } };
  }[];
  const r = Array.isArray(data) ? data[0] : null;
  if (!r) return null;
  return {
    cp: r.zip_code,
    ciudad: r.locality ?? '',
    estado: r.state.name,
    estadoCode: r.state.code['2digit'],
    colonias: [...new Set(r.suburbs ?? [])].sort((a, b) => a.localeCompare(b, 'es')),
  };
}

export async function leerOrigen(): Promise<Origen | null> {
  const db = getServiceSupabase();
  if (!db) return null;
  const { data } = await db.from('app_settings').select('value').eq('key', ORIGEN_KEY).maybeSingle();
  if (!data?.value) return null;
  try {
    return JSON.parse(String(data.value)) as Origen;
  } catch {
    return null;
  }
}

export async function guardarOrigen(o: Origen) {
  const db = getServiceSupabase()!;
  await db.from('app_settings').upsert({ key: ORIGEN_KEY, value: JSON.stringify(o), updated_at: new Date().toISOString() }, { onConflict: 'key' });
}

/** Caja según cuántos llaveros: ~15 g por llavero + caja y relleno. Las figuras van en caja grande con relleno. */
export function cajaEnvio(cantidad: number, tipo: TipoCaja = 'llaveros') {
  if (tipo === 'figura')
    return {
      kg: Math.max(1, Math.ceil((0.5 + cantidad * 0.3) * 10) / 10),
      dims:
        cantidad > 3
          ? { length: 40, width: 30, height: 25 }
          : cantidad > 1
            ? { length: 30, width: 25, height: 20 }
            : { length: 25, width: 20, height: 20 },
    };
  const kg = Math.max(0.5, Math.ceil(((cantidad * 15 + 200) / 1000) * 10) / 10);
  const dims =
    cantidad > 40
      ? { length: 30, width: 25, height: 15 }
      : cantidad > 10
        ? { length: 25, width: 20, height: 10 }
        : { length: 20, width: 15, height: 8 };
  return { kg, dims };
}

export type TipoCaja = 'llaveros' | 'figura';

function paquetes(cantidad: number, valor: number, etiqueta = false, tipo: TipoCaja = 'llaveros') {
  const { kg, dims } = cajaEnvio(cantidad, tipo);
  return [
    {
      ...(etiqueta ? { name: tipo === 'figura' ? 'Figura' : 'Llaveros' } : {}),
      content: tipo === 'figura' ? 'Figura de plastico impresa en 3D' : 'Llaveros de plastico impresos en 3D',
      amount: 1,
      type: 'box',
      weight: kg,
      insurance: 0,
      declaredValue: valor,
      weightUnit: 'KG',
      lengthUnit: 'CM',
      dimensions: dims,
    },
  ];
}

function dirOrigen(o: Origen, etiqueta = false) {
  return {
    ...(etiqueta ? { type: 'origin', identificationNumber: '' } : {}),
    name: o.nombre,
    company: 'Paquito life 3D',
    email: o.email,
    phone: o.tel,
    phone_code: etiqueta ? '52' : 'MX',
    street: o.calle,
    number: o.numero,
    district: o.colonia,
    city: o.ciudad,
    state: o.estado,
    country: 'MX',
    postalCode: o.cp,
    reference: o.referencia ?? '',
  };
}

function dirDestino(
  d: Pick<DireccionEnvio, 'nombre' | 'calle' | 'numero' | 'interior' | 'colonia' | 'ciudad' | 'estado_code' | 'cp' | 'referencia'>,
  contacto: { tel: string; email: string },
  etiqueta = false,
) {
  return {
    ...(etiqueta ? { type: 'destination', identificationNumber: '' } : {}),
    name: d.nombre,
    company: '',
    email: contacto.email,
    phone: contacto.tel,
    phone_code: etiqueta ? '52' : 'MX',
    street: d.calle,
    number: d.interior ? `${d.numero} int. ${d.interior}` : d.numero,
    district: d.colonia,
    city: d.ciudad,
    state: d.estado_code,
    country: 'MX',
    postalCode: d.cp,
    reference: d.referencia ?? '',
  };
}

/** Margen por envío: caja, cinta y por si la paquetería cobra sobrepeso. */
export const MARGEN_ENVIO = 20;
/** Lo que paga el cliente: lo que cobra Envia + el margen, redondeado hacia arriba a la decena. */
export const precioCliente = (costo: number) => Math.ceil((costo + MARGEN_ENVIO) / 10) * 10;

/** "Estafeta Terrestre Ocurre - Domicilio" → "Terrestre" (el cliente no necesita el resto). */
function limpiarServicio(desc: string, paqueteria: string) {
  const t = desc
    .replace(new RegExp(`^${paqueteria}\\s+`, 'i'), '')
    .replace(/\b(ocurre|domicilio)\s*-\s*(ocurre|domicilio)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return t || 'Estándar';
}

type Rate = {
  carrier: string;
  service: string;
  serviceDescription: string;
  deliveryEstimate: string;
  deliveryDate?: { dateDifference?: number };
  totalPrice: number;
  currency: string;
};

/**
 * Cotiza con DHL, Estafeta y FedEx para un código postal. Devuelve las opciones más baratas (máx. 4).
 * Devuelve null si no se puede cotizar (sin clave, sin dirección de origen o Envia no responde).
 */
export async function cotizar(
  cp: string,
  cantidad: number,
  valor: number,
  soloCarrier?: string,
  tipo: TipoCaja = 'llaveros',
): Promise<OpcionEnvio[] | null> {
  if (!isEnviaConfigured()) return null;
  const [origen, geo] = await Promise.all([leerOrigen(), buscarCP(cp)]);
  if (!origen || !geo) return null;
  const destino = dirDestino(
    { nombre: 'Cliente', calle: 'Conocida', numero: '1', colonia: geo.colonias[0] ?? 'Centro', ciudad: geo.ciudad, estado_code: geo.estadoCode, cp },
    { tel: '5500000000', email: 'cliente@example.com' },
  );
  const carriers = soloCarrier ? [soloCarrier] : Object.keys(PAQUETERIAS_ENVIA);
  const res = await Promise.all(
    carriers.map((carrier) =>
      envia<{ data?: Rate[] }>('/ship/rate/', {
        origin: dirOrigen(origen),
        destination: destino,
        packages: paquetes(cantidad, valor, false, tipo),
        settings: { currency: 'MXN' },
        shipment: { type: 1, import: 0, carrier },
      })
        .then((r) => r.data ?? [])
        .catch((e) => {
          console.error('envia rate', carrier, (e as Error).message);
          return [] as Rate[];
        }),
    ),
  );
  const ops = res
    .flat()
    // Solo entrega a domicilio del cliente ("… - Ocurre" = el cliente recoge en sucursal).
    .filter((r) => r.currency === 'MXN' && r.totalPrice > 0 && PAQUETERIAS_ENVIA[r.carrier] && !/-\s*ocurre\s*$/i.test(r.serviceDescription))
    .map<OpcionEnvio>((r) => ({
      id: `${r.carrier}|${r.service}`,
      carrier: r.carrier,
      paqueteria: PAQUETERIAS_ENVIA[r.carrier],
      servicio: r.service,
      servicioNombre: limpiarServicio(r.serviceDescription, PAQUETERIAS_ENVIA[r.carrier]),
      dias: r.deliveryEstimate,
      costo: r.totalPrice,
      precio: precioCliente(r.totalPrice),
    }))
    .sort((a, b) => a.costo - b.costo);
  if (!ops.length) return null;
  if (soloCarrier) return ops;
  // La más barata de cada paquetería y, si sobra lugar, las siguientes más baratas.
  const out: OpcionEnvio[] = [];
  for (const c of Object.keys(PAQUETERIAS_ENVIA)) {
    const o = ops.find((x) => x.carrier === c);
    if (o) out.push(o);
  }
  // Sin repetir el mismo servicio (p. ej. dos «Estafeta Terrestre»): se queda el más barato.
  for (const o of ops)
    if (out.length < 4 && !out.some((x) => x === o || (x.carrier === o.carrier && x.servicioNombre === o.servicioNombre))) out.push(o);
  return out.sort((a, b) => a.precio - b.precio).slice(0, 4);
}

/** Paquetes con envío gratis: cubrimos hasta este costo de guía. */
export const TOPE_ENVIO_GRATIS = 250;

/** Cotiza una canasta: si lleva figuras va en caja grande (los llaveros caben en la misma); si no, caja de llaveros. */
export function cotizarCanasta(cp: string, r: { subtotal: number; figuras: number; llaveros: number }) {
  return (r.figuras ? cotizar(cp, r.figuras, r.subtotal, undefined, 'figura') : cotizar(cp, r.llaveros, r.subtotal)).catch(() => null);
}

/**
 * Envío gratis: la opción más barata no cuesta (si la guía no pasa del tope; si pasa, el cliente paga lo de arriba)
 * y las más rápidas solo cobran la diferencia.
 */
export function aplicarEnvioGratis(ops: OpcionEnvio[]): OpcionEnvio[] {
  if (!ops.length) return ops;
  const barata = Math.min(...ops.map((o) => o.costo));
  const credito = Math.min(precioCliente(barata), precioCliente(TOPE_ENVIO_GRATIS));
  return ops.map((o) => ({ ...o, precio: Math.max(0, o.precio - credito) })).sort((a, b) => a.precio - b.precio);
}

/** Cuántas figuras lleva un pedido (para elegir la caja). */
const figurasDe = (p: { items?: { figura?: string }[] }) => (p.items ?? []).reduce((n, i) => n + (i.figura ? (figura(i.figura)?.cajas ?? 1) : 0), 0);

/** Compra la guía en Envia. CUESTA DINERO (se descuenta del saldo de Envia). */
export async function comprarGuia(p: {
  envio_carrier: string;
  envio_servicio: string;
  cantidad: number;
  subtotal_mxn: number;
  direccion: DireccionEnvio;
  cliente_tel: string;
  cliente_email: string;
  producto?: string;
  items?: { figura?: string }[];
}) {
  if (!isEnviaConfigured()) throw new Error('Falta ENVIA_API_KEY en Vercel.');
  const origen = await leerOrigen();
  if (!origen) throw new Error('Primero guarda la dirección de donde mandas los paquetes.');
  const out = await envia<{
    data: { trackingNumber: string; trackUrl: string; label: string; totalPrice: number; currentBalance?: number; currency: string }[];
  }>('/ship/generate/', {
    origin: dirOrigen(origen, true),
    destination: dirDestino(p.direccion, { tel: p.cliente_tel, email: p.cliente_email }, true),
    packages: figurasDe(p) ? paquetes(figurasDe(p), Number(p.subtotal_mxn), true, 'figura') : paquetes(p.cantidad, Number(p.subtotal_mxn), true),
    settings: { currency: 'MXN', printFormat: 'PDF', printSize: 'STOCK_4X6' },
    shipment: { carrier: p.envio_carrier, service: p.envio_servicio, reverse_pickup: 0, type: 1, import: 0 },
  });
  const g = out.data?.[0];
  if (!g?.trackingNumber) throw new Error('Envia no regresó la guía.');
  return g;
}
