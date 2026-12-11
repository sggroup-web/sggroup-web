// Planes de QR para clientes. Lo que se COBRA y los límites salen de la tabla public.plans de Supabase;
// esta copia es para mostrar los planes en la página. Si cambias un precio, cámbialo en los dos lugares.
export type PlanId = 'basico' | 'negocio' | 'marca';

export type Plan = {
  id: PlanId;
  name: string;
  price: number;
  qrLimit: number;
  customDomain: boolean;
  /** Página con varios botones, logo y portada. Debe coincidir con plans.link_page en Supabase. */
  linkPage: boolean;
  pitch: string;
  features: string[];
  featured?: boolean;
};

export const PLANS: Plan[] = [
  {
    id: 'basico',
    name: 'Básico',
    price: 150,
    qrLimit: 10,
    customDomain: false,
    linkPage: false,
    pitch: 'Para emprendedores y uso personal.',
    features: ['10 códigos QR editables', 'Cambia el destino cuando quieras', 'Escaneos de cada QR', 'Descarga en PNG y SVG (impresión 3D)'],
  },
  {
    id: 'negocio',
    name: 'Negocio',
    price: 350,
    qrLimit: 50,
    customDomain: false,
    linkPage: true,
    pitch: 'Para negocios con varios productos o sucursales.',
    features: [
      '50 códigos QR editables',
      'Todo lo del plan Básico',
      'Página con varios botones, tu logo y portada',
      'Ideal para menús, catálogos y empaques',
      'Pausa y reactiva cada QR',
    ],
    featured: true,
  },
  {
    id: 'marca',
    name: 'Marca propia',
    price: 600,
    qrLimit: 50,
    customDomain: true,
    linkPage: true,
    pitch: 'Tus QR con el dominio de tu negocio.',
    features: [
      '50 códigos QR editables',
      'Con tu propio dominio, si ya lo compraste (ej. qr.tunegocio.com)',
      '¿No tienes dominio? Te asignamos uno con tu nombre: tunegocio.paquitolife3d.com.mx',
      'Todo lo del plan Negocio',
    ],
  },
];

/** Plan gratis: cualquier cuenta tiene estos QR, con un solo destino cada uno. Igual que free_qr_limit() en Supabase. */
export const FREE_QR_LIMIT = 2;
export const FREE_FEATURES = [`${FREE_QR_LIMIT} códigos QR editables`, 'Un destino por QR (WhatsApp, redes o cualquier enlace)', 'Cambia el destino cuando quieras', 'Sin tarjeta'];

export const planById = (id: string | null | undefined) => PLANS.find((p) => p.id === id) ?? null;

export const formatMxn = (n: number) => `$${n.toLocaleString('es-MX')}`;
