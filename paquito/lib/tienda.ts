// Tienda: llaveros NFC clicker (diseño propio de Paquito life 3D).
// Precios y paquetes en un solo lugar: la página y el servidor usan estos mismos datos
// (el servidor SIEMPRE recalcula el total; nunca confía en lo que manda el navegador).

export type DisenoId = 'whatsapp' | 'instagram' | 'facebook' | 'youtube' | 'spotify';

export type Diseno = {
  id: DisenoId;
  nombre: string;
  /** Color del llavero (para el selector). */
  color: string;
  foto: string;
  /** Qué le pedimos al cliente para configurarlo. */
  pide: string;
  ejemplo: string;
};

export const DISENOS: Diseno[] = [
  {
    id: 'whatsapp',
    nombre: 'WhatsApp',
    color: '#25d366',
    foto: 'clicker-whatsapp',
    pide: 'Número de WhatsApp (10 dígitos)',
    ejemplo: '722 123 4567',
  },
  {
    id: 'instagram',
    nombre: 'Instagram',
    color: '#f4a6c8',
    foto: 'clicker-instagram',
    pide: 'Usuario o enlace de Instagram',
    ejemplo: '@tu.negocio',
  },
  {
    id: 'facebook',
    nombre: 'Facebook',
    color: '#1d4ed8',
    foto: 'clicker-facebook',
    pide: 'Enlace de tu página o perfil',
    ejemplo: 'facebook.com/tunegocio',
  },
  {
    id: 'youtube',
    nombre: 'YouTube',
    color: '#e1251b',
    foto: 'clicker-youtube',
    pide: 'Enlace de tu canal o video',
    ejemplo: 'youtube.com/@tucanal',
  },
  {
    id: 'spotify',
    nombre: 'Spotify',
    color: '#3ddc2f',
    foto: 'clicker-spotify',
    pide: 'Enlace de tu perfil, canción o playlist',
    ejemplo: 'open.spotify.com/…',
  },
];

export const PRECIO_SUELTO = 70; // precio normal por pieza (referencia para mostrar el ahorro)

export type PaqueteId = 'p5' | 'p10' | 'p20';
export type Paquete = { id: PaqueteId; nombre: string; piezas: number; precio: number; envioGratis?: boolean; destacado?: boolean };

export const PAQUETES: Paquete[] = [
  { id: 'p5', nombre: 'Paquete 5', piezas: 5, precio: 300 },
  { id: 'p10', nombre: 'Paquete 10', piezas: 10, precio: 550, destacado: true },
  { id: 'p20', nombre: 'Paquete 20', piezas: 20, precio: 1000, envioGratis: true },
];

export type EnvioId = 'entrega' | 'envio';
export const ENVIOS: { id: EnvioId; nombre: string; detalle: string; precio: number }[] = [
  {
    id: 'entrega',
    nombre: 'Entrega personal en Toluca o Metepec',
    detalle: 'Gratis. Acordamos por WhatsApp el punto y la hora de entrega.',
    precio: 0,
  },
  {
    id: 'envio',
    nombre: 'Envío a todo México',
    detalle: 'Por DHL, Estafeta o FedEx, de 2 a 5 días hábiles. Te mandamos la guía de rastreo por WhatsApp.',
    precio: 150,
  },
];

export const paquete = (id: string) => PAQUETES.find((p) => p.id === id);
export const diseno = (id: string) => DISENOS.find((d) => d.id === id);
export const porPieza = (p: Paquete) => Math.round((p.precio / p.piezas) * 100) / 100;
export const ahorro = (p: Paquete) => PRECIO_SUELTO * p.piezas - p.precio;

export function costoEnvio(p: Paquete, envio: EnvioId) {
  const e = ENVIOS.find((x) => x.id === envio)!;
  return p.envioGratis ? 0 : e.precio;
}

export const mxn = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

/**
 * Convierte lo que escribió el cliente en el enlace que se graba en el llavero.
 * Devuelve null si no se entiende (el formulario lo marca para que lo corrija).
 */
export function normalizarDato(id: DisenoId, raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  if (id === 'whatsapp') {
    let d = v.replace(/\D/g, '');
    if (d.length === 10) d = `52${d}`;
    else if (d.length === 13 && d.startsWith('521')) d = `52${d.slice(3)}`;
    if (!/^52\d{10}$/.test(d)) return null;
    return `https://wa.me/${d}`;
  }
  if (id === 'instagram' && /^@?[A-Za-z0-9._]{1,30}$/.test(v) && !v.includes('/')) {
    return `https://www.instagram.com/${v.replace(/^@/, '')}`;
  }
  const dominios: Record<Exclude<DisenoId, 'whatsapp'>, RegExp> = {
    instagram: /(^|\.)instagram\.com$/i,
    facebook: /(^|\.)(facebook\.com|fb\.com|fb\.me)$/i,
    youtube: /(^|\.)(youtube\.com|youtu\.be)$/i,
    spotify: /(^|\.)(spotify\.com|spotify\.link)$/i,
  };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!dominios[id as Exclude<DisenoId, 'whatsapp'>].test(url.hostname)) return null;
  url.protocol = 'https:';
  return url.toString();
}

export type ItemPedido = { diseno: DisenoId; dato?: string; enlace?: string };
