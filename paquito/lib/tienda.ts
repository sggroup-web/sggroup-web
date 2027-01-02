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

export type PaqueteId = string;
export type Paquete = { id: PaqueteId; nombre: string; piezas: number; precio: number; envioGratis?: boolean; destacado?: boolean };

/** El cliente puede llevar cualquier cantidad; el precio por pieza baja según cuántas lleve. */
export const MAX_PIEZAS = 100;
export type Escalon = { desde: number; unit: number };
export type Precios = { escalones: Escalon[]; envioGratisDesde?: number; prefijo: string; min: number; rapidos: number[] };

export const PRECIOS_NFC: Precios = {
  escalones: [
    { desde: 5, unit: 60 },
    { desde: 10, unit: 55 },
    { desde: 20, unit: 50 },
  ],
  envioGratisDesde: 20,
  prefijo: 'p',
  min: 5,
  rapidos: [5, 10, 20],
};

/** Arma el "paquete" para cualquier cantidad. Los de 5, 10 y 20 se muestran como accesos rápidos. */
export function armarPaquete(n: number, precios: Precios): Paquete | null {
  if (!Number.isInteger(n) || n < precios.min || n > MAX_PIEZAS) return null;
  const unit = [...precios.escalones].reverse().find((e) => n >= e.desde)!.unit;
  const rapido = precios.rapidos.includes(n);
  return {
    id: `${precios.prefijo}${n}`,
    nombre: rapido ? `Paquete ${n}` : `${n} llaveros`,
    piezas: n,
    // Precio por pieza con centavos (3 por $200) se redondea a la decena.
    precio: Number.isInteger(unit) ? n * unit : Math.round((n * unit) / 10) * 10,
    envioGratis: precios.envioGratisDesde ? n >= precios.envioGratisDesde : false,
    destacado: n === precios.rapidos[1],
  };
}
const leerCantidad = (id: string, prefijo: string) => {
  const m = new RegExp(`^[${prefijo}n](\\d{1,3})$`).exec(id);
  return m ? Number(m[1]) : NaN;
};

export const PAQUETES: Paquete[] = PRECIOS_NFC.rapidos.map((n) => armarPaquete(n, PRECIOS_NFC)!);

export type EnvioId = 'entrega' | 'envio';
export const ENVIOS: { id: EnvioId; nombre: string; detalle: string; precio: number }[] = [
  {
    id: 'entrega',
    nombre: 'Entrega personal en Toluca o Metepec',
    detalle: 'Gratis. Tú eliges el punto (plazas y prepas de Toluca y Metepec), el día y la hora, de 9 a 17 h, cada media hora.',
    precio: 0,
  },
  {
    id: 'envio',
    nombre: 'Envío a todo México',
    detalle: 'Por DHL, Estafeta o FedEx. Escribe tu código postal y te mostramos el precio exacto. Te mandamos la guía de rastreo por WhatsApp.',
    precio: 150,
  },
];

export const paquete = (id: string) => armarPaquete(leerCantidad(id, PRECIOS_NFC.prefijo), PRECIOS_NFC) ?? undefined;
export const paqueteSpotify = (id: string) => armarPaquete(leerCantidad(id, PRECIOS_SPOTIFY.prefijo), PRECIOS_SPOTIFY) ?? undefined;
/** Texto con los precios por cantidad: "5 a 9: $60 c/u · 10 a 19: $55 c/u · 20 o más: $50 c/u". */
export function tablaPrecios(pr: Precios) {
  return pr.escalones
    .map((e, i) => {
      // Escalón de "3 por $200": se dice así, sin rango.
      if (!Number.isInteger(e.unit)) return `${e.desde} por ${mxn(Math.round((e.desde * e.unit) / 10) * 10)}`;
      const hasta = pr.escalones[i + 1]?.desde;
      return `${hasta ? `${e.desde} a ${hasta - 1}` : `${e.desde} o más`}: ${mxn(e.unit)} c/u`;
    })
    .join(' · ');
}
export const diseno = (id: string) => DISENOS.find((d) => d.id === id);
export const porPieza = (p: Paquete) => Math.round(p.precio / p.piezas);
export const ahorro = (p: Paquete, suelto = PRECIO_SUELTO) => suelto * p.piezas - p.precio;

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

/** Un llavero del pedido. NFC: diseno (+ dato/enlace si va configurado). Spotify: enlace de la canción y colores. */
export type ItemPedido = {
  diseno?: DisenoId;
  dato?: string;
  enlace?: string;
  base?: ColorId;
  ondas?: ColorId;
  figura?: string;
  armado?: boolean;
  /** Productos personalizados (libro de San Valentín): los nombres que van impresos. */
  nombres?: string;
  /** Colores elegidos, ej. «Caja rosa · Bombones beige». */
  colores?: string;
};

// ───────── Llaveros Spotify (código escaneable de canción, sin NFC) ─────────
export const PRECIO_SUELTO_SPOTIFY = 100;
export const PRECIOS_SPOTIFY: Precios = {
  escalones: [
    { desde: 3, unit: 200 / 3 },
    { desde: 5, unit: 60 },
    { desde: 10, unit: 50 },
  ],
  prefijo: 's',
  min: 3,
  rapidos: [3, 5, 10],
};
export const PAQUETES_SPOTIFY: Paquete[] = PRECIOS_SPOTIFY.rapidos.map((n) => armarPaquete(n, PRECIOS_SPOTIFY)!);

export type ColorId = 'negro' | 'blanco' | 'gris' | 'verde' | 'azul' | 'morado' | 'rosa' | 'rojo' | 'naranja' | 'amarillo';
export const COLORES: { id: ColorId; nombre: string; hex: string }[] = [
  { id: 'negro', nombre: 'Negro', hex: '#1c1c1c' },
  { id: 'blanco', nombre: 'Blanco', hex: '#f4f4f0' },
  { id: 'gris', nombre: 'Gris', hex: '#8a8f98' },
  { id: 'verde', nombre: 'Verde', hex: '#3ddc2f' },
  { id: 'azul', nombre: 'Azul', hex: '#1d4ed8' },
  { id: 'morado', nombre: 'Morado', hex: '#7c3aed' },
  { id: 'rosa', nombre: 'Rosa', hex: '#f4a6c8' },
  { id: 'rojo', nombre: 'Rojo', hex: '#e1251b' },
  { id: 'naranja', nombre: 'Naranja', hex: '#f97316' },
  { id: 'amarillo', nombre: 'Amarillo', hex: '#f6c700' },
];
export const color = (id: string) => COLORES.find((c) => c.id === id);

/** Enlace de Spotify de una canción, álbum o playlist (lo que se convierte en el código escaneable). */
export function normalizarCancion(raw: string): string | null {
  const v = raw.trim();
  if (!v) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(v) ? v : `https://${v}`);
  } catch {
    return null;
  }
  if (/^spotify\.link$/i.test(url.hostname) && url.pathname.length > 1) return `https://spotify.link${url.pathname}`;
  if (!/^open\.spotify\.com$/i.test(url.hostname)) return null;
  const m = url.pathname.match(/^(?:\/intl-[a-z-]+)?\/(track|album|playlist|episode)\/([A-Za-z0-9]{22})/);
  return m ? `https://open.spotify.com/${m[1]}/${m[2]}` : null;
}

/** Cómo se ve un llavero del pedido en correos y en el panel. */
export function nombreItem(it: ItemPedido) {
  if (it.figura && figura(it.figura)?.personalizado) return `${figura(it.figura)!.nombre} · nombres: «${it.nombres ?? ''}»`;
  if (it.figura && it.colores) return `${figura(it.figura)?.nombre ?? it.figura} · ${it.colores}`;
  if (it.figura) return `${figura(it.figura)?.nombre ?? it.figura} · ${it.armado ? 'armado' : 'para armar'}`;
  if (it.diseno) return DISENOS.find((d) => d.id === it.diseno)?.nombre ?? it.diseno;
  return `Spotify · base ${color(it.base ?? '')?.nombre ?? '?'}, ondas ${color(it.ondas ?? '')?.nombre ?? '?'}`;
}

/** Días que tarda en prepararse cada producto (para el calendario de entregas). */
export const PREPARACION: Record<string, number> = { 'llaveros-nfc': 1, spotify: 1, paquitoy: 3 };

/** Días de preparación según el nombre del producto guardado en el pedido. */
export function prepDe(producto: string) {
  // Pedido con varios productos ("Llaveros Spotify + Paqui-Toy Gamer"): manda el más tardado.
  const ks = [
    /Paqui-Toy|Libro|Álbum|Carta|Bombones/.test(producto) && 'paquitoy',
    producto.includes('Spotify') && 'spotify',
    producto.includes('NFC') && 'llaveros-nfc',
  ].filter(Boolean) as string[];
  return Math.max(1, ...ks.map((k) => PREPARACION[k] ?? 1));
}

/** Cómo se llaman las piezas de un pedido: "llaveros" o "figuras". */
export const unidades = (producto: string, n: number) =>
  producto.includes('+')
    ? 'piezas'
    : producto.startsWith('Paqui-Toy')
      ? n === 1
        ? 'figura'
        : 'figuras'
      : producto.startsWith('Libro')
        ? n === 1
          ? 'libro'
          : 'libros'
        : producto.startsWith('Carta')
          ? n === 1
            ? 'carta'
            : 'cartas'
          : producto.startsWith('Álbum')
            ? n === 1
              ? 'álbum'
              : 'álbumes'
            : producto.startsWith('Llaveros')
              ? 'llaveros'
              : 'piezas';

// ───────── Paqui-Toys: figuras de colección impresas (armadas o para armar) ─────────
/**
 * slug = página en /tienda/<slug>; guia = PDF de armado (se manda a quien la pide para armar).
 * cajas = a cuántas figuras sencillas equivale para la caja y el peso del envío (pareja = 2).
 */
export type Figura = {
  id: string;
  nombre: string;
  precio: number;
  slug: string;
  guia: string;
  cajas?: number;
  /** Si va en la canasta, el envío gratis empieza en esta cantidad (en vez de la normal). */
  envioGratisDesde?: number;
  /** Se vende solo armado, con los nombres del cliente impresos (y enlace opcional para su sello NFC). */
  personalizado?: boolean;
  /** Para los textos: «la carta… armada» en vez de «el libro… armado». */
  femenino?: boolean;
  /** Versiones del mismo producto entre las que se elige en su página (ids de FIGURAS, incluido este). */
  tamanos?: string[];
  /** Cómo se llama y se describe esta versión al elegir tamaño. */
  tamano?: { nombre: string; texto: string };
  /** Se vende solo armado (sin opción «para armar»). */
  soloArmado?: boolean;
  /** Colores a elegir. `archivo` = color de ese filamento en el 3MF (para pintar el visor 3D). */
  opciones?: { id: string; titulo: string; archivo: string; valores: { id: string; nombre: string; hex: string }[] }[];
};
export const FIGURAS: Figura[] = [
  {
    id: 'mecatronico',
    nombre: 'Paqui-Toy Mecatrónico',
    precio: 600,
    slug: 'paquitoy-mecatronico',
    guia: '/biblioteca/paquitoy-mecatronico/guia-armado-paquitoy-mecatronico.pdf',
  },
  {
    id: 'mecatronica',
    nombre: 'Paqui-Toy Mecatrónica',
    precio: 600,
    slug: 'paquitoy-mecatronica',
    guia: '/biblioteca/paquitoy-mecatronica/guia-armado-paquitoy-mecatronica.pdf',
  },
  {
    id: 'dentista-hombre',
    nombre: 'Paqui-Toy Dentista hombre',
    precio: 600,
    slug: 'paquitoy-dentista-hombre',
    guia: '/biblioteca/paquitoy-dentista-hombre/guia-armado-paquitoy-dentista-hombre.pdf',
  },
  {
    id: 'dentista-mujer',
    nombre: 'Paqui-Toy Dentista mujer',
    precio: 600,
    slug: 'paquitoy-dentista-mujer',
    guia: '/biblioteca/paquitoy-dentista-mujer/guia-armado-paquitoy-dentista-mujer.pdf',
  },
  {
    id: 'gamer',
    nombre: 'Paqui-Toy Gamer',
    precio: 600,
    slug: 'paquitoy-gamer',
    guia: '/biblioteca/paquitoy-gamer/guia-armado-paquitoy-gamer.pdf',
  },
  {
    id: 'millonario',
    nombre: 'Paqui-Toy Millonario',
    precio: 600,
    slug: 'paquitoy-millonario',
    guia: '/biblioteca/paquitoy-millonario/guia-armado-paquitoy-millonario.pdf',
  },
  {
    id: 'fotografo',
    nombre: 'Paqui-Toy Fotógrafo',
    precio: 600,
    slug: 'paquitoy-fotografo',
    guia: '/biblioteca/paquitoy-fotografo/guia-armado-paquitoy-fotografo.pdf',
  },
  {
    id: 'novios',
    nombre: 'Paqui-Toy Novios',
    precio: 899,
    slug: 'paquitoy-novios',
    // La guía sola no sirve sin el 3MF (que sí es de paga): se deja pública para quien compra la figura para armar.
    guia: '/biblioteca/paquitoy-novios/guia-armado-paquitoy-novios.pdf',
    cajas: 2,
  },
  {
    id: 'libro-sv',
    nombre: 'Libro de San Valentín',
    precio: 799,
    slug: 'libro-san-valentin',
    guia: '',
    cajas: 2,
    envioGratisDesde: 1500,
    personalizado: true,
    tamanos: ['libro-sv', 'libro-sv-grande'],
    tamano: { nombre: 'Chico · 15 cm', texto: '5 botones, sello NFC y carta secreta.' },
  },
  {
    id: 'libro-sv-grande',
    nombre: 'Libro de San Valentín grande',
    precio: 1199,
    slug: 'libro-san-valentin',
    guia: '',
    cajas: 3,
    envioGratisDesde: 1500,
    personalizado: true,
    tamano: { nombre: 'Grande · 23 cm', texto: '7 botones, marco para su foto, sello NFC y carta secreta.' },
  },
  {
    id: 'album-acordeon',
    nombre: 'Álbum Acordeón',
    precio: 289,
    slug: 'album-acordeon',
    guia: '',
    personalizado: true,
  },
  {
    id: 'carta-nfc',
    nombre: 'Carta NFC',
    precio: 250,
    slug: 'carta-nfc',
    guia: '',
    personalizado: true,
    femenino: true,
  },
  {
    id: 'bombones',
    nombre: 'Bombones Clicker',
    precio: 249,
    slug: 'bombones-clicker',
    guia: '',
    soloArmado: true,
    opciones: [
      {
        id: 'caja',
        titulo: 'Color de la caja',
        archivo: '#B3202C',
        valores: [
          { id: 'roja', nombre: 'Roja', hex: '#B3202C' },
          { id: 'rosa', nombre: 'Rosa', hex: '#F4A6C8' },
        ],
      },
      {
        id: 'bombones',
        titulo: 'Color de los bombones',
        archivo: '#AD7D52',
        valores: [
          { id: 'cafe', nombre: 'Café claro', hex: '#AD7D52' },
          { id: 'beige', nombre: 'Beige', hex: '#E3CBA4' },
        ],
      },
    ],
  },
];
export const MAX_FIGURAS = 10;
export const figura = (id: string) => FIGURAS.find((f) => f.id === id);

/** Paquete de figuras: id "gamer-2" = 2 figuras Gamer. */
export function paqueteFigura(id: string): Paquete | null {
  const m = /^([a-z-]+?)-(\d{1,2})$/.exec(id);
  const f = m ? figura(m[1]) : undefined;
  const n = m ? Number(m[2]) : 0;
  if (!f || n < 1 || n > MAX_FIGURAS) return null;
  return { id: `${f.id}-${n}`, nombre: n === 1 ? f.nombre : `${n} × ${f.nombre}`, piezas: n, precio: n * f.precio };
}
