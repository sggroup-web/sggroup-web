// Planes de QR para clientes. Lo que se COBRA y los límites salen de la tabla public.plans de Supabase;
// esta copia es para mostrar los planes en la página. Si cambias un precio, cámbialo en los dos lugares.
export type PlanId = 'basico' | 'negocio' | 'marca';
/** Cada cuánto se cobra: cada mes o una vez al año. */
export type Period = 'month' | 'year';

export type Plan = {
  id: PlanId;
  name: string;
  /** Precio por mes (cobro mensual). */
  price: number;
  /** Precio por año (cobro anual): se paga como 9 meses y se usa 12. */
  priceYear: number;
  qrLimit: number;
  customDomain: boolean;
  /** Página con varios botones, logo y portada. Debe coincidir con plans.link_page en Supabase. */
  linkPage: boolean;
  pitch: string;
  features: string[];
  featured?: boolean;
  /** «Negocio + tu dominio»: se muestra como extra del plan Negocio, no como tarjeta aparte. */
  addon?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: 'basico',
    name: 'Básico',
    price: 99,
    priceYear: 890,
    qrLimit: 10,
    customDomain: false,
    linkPage: true,
    pitch: 'Para emprendedores, creadores y negocios pequeños.',
    features: [
      'Todos tus enlaces en un solo QR: WhatsApp, Instagram, TikTok, tu menú, tu ubicación y más',
      '7 diseños con tus colores, tu logo y tu portada',
      '10 códigos QR editables',
      'Cambia lo que quieras sin volver a imprimir',
      'Estadísticas: cuántos escanean, desde qué ciudad, qué día y a qué hora',
      'Qué botón de tu página tocan más (WhatsApp, Instagram, tu menú…)',
      'Resumen semanal de tus escaneos por correo',
      'Pausa y reactiva cada QR',
      'Descarga en PNG y SVG, lista para imprimir o grabar en 3D',
    ],
    featured: true,
  },
  {
    id: 'negocio',
    name: 'Negocio',
    price: 299,
    priceYear: 2690,
    qrLimit: 50,
    customDomain: false,
    linkPage: true,
    pitch: 'Para negocios con varios productos, menús o sucursales.',
    features: [
      '50 códigos QR editables',
      'Todo lo del plan Básico',
      'Un QR distinto por mesa, producto, empaque o sucursal',
      'Descarga tus estadísticas en Excel',
      'Puedes agregarle tu propio dominio',
    ],
  },
  {
    id: 'marca',
    name: 'Negocio + tu dominio',
    price: 499,
    priceYear: 4490,
    qrLimit: 50,
    customDomain: true,
    linkPage: true,
    pitch: 'Tus QR con el nombre de tu negocio.',
    features: [
      'Todo lo del plan Negocio',
      'Con tu propio dominio, si ya lo tienes (ej. qr.tunegocio.com)',
      '¿No tienes? Te damos uno con tu nombre: tunegocio.paquitolife3d.com.mx',
    ],
    addon: true,
  },
];

/** Plan gratis: cualquier cuenta tiene estos QR, con un solo destino cada uno. Igual que free_qr_limit() en Supabase. */
export const FREE_QR_LIMIT = 2;
export const FREE_FEATURES = [
  `${FREE_QR_LIMIT} códigos QR editables`,
  'Un destino por QR (WhatsApp, redes o cualquier enlace)',
  'Cambia el destino cuando quieras',
  'Sin tarjeta',
];

export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? null;

export const formatMxn = (n: number) => `$${n.toLocaleString('es-MX')}`;

export const isPeriod = (v: unknown): v is Period => v === 'month' || v === 'year';
export const priceOf = (p: Plan, period: Period) => (period === 'year' ? p.priceYear : p.price);
/** «al mes» / «al año». */
export const perLabel = (period: Period) => (period === 'year' ? 'al año' : 'al mes');
/** Cuánto se ahorra al pagar el año completo contra 12 meses. */
export const yearSaving = (p: Plan) => p.price * 12 - p.priceYear;
/** Lo que sale por mes pagando el año (redondeado). */
export const yearPerMonth = (p: Plan) => Math.round(p.priceYear / 12);
/** Lo que cuesta el extra del dominio encima de Negocio. */
export const domainExtra = (period: Period) => priceOf(planById('marca')!, period) - priceOf(planById('negocio')!, period);

/**
 * Promoción de bienvenida: % de descuento en el PRIMER MES de un plan mensual, solo para quien nunca ha tenido un plan.
 * Se cobra con un cupón de Stripe (lib/stripe.ts). Pon 0 para quitarla.
 */
export const FIRST_MONTH_OFF = 30;
/** Precio del primer mes con la promoción (con centavos, como lo cobra Stripe). */
export const firstMonthPrice = (p: Plan) => Math.round(p.price * (100 - FIRST_MONTH_OFF)) / 100;
/** $69.30 (o $69 si no lleva centavos). */
export const formatMxnCents = (n: number) =>
  `$${n.toLocaleString('es-MX', { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}`;
