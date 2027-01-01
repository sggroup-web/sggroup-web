// Canasta de la tienda: el cliente junta varios productos y paga todo junto.
// Estas reglas las usan la página (para mostrar) y el servidor (para cobrar). El servidor SIEMPRE recalcula.
import {
  DISENOS,
  PREPARACION,
  color,
  figura,
  normalizarCancion,
  normalizarDato,
  paquete,
  paqueteFigura,
  paqueteSpotify,
  type DisenoId,
  type ItemPedido,
  type Paquete,
} from './tienda';

/** Envío gratis cuando la compra (sin envío) llega a esta cantidad. Con un libro en la canasta sube (ver envioGratisDesde en FIGURAS). */
export const ENVIO_GRATIS_DESDE = 1000;
export const MAX_LINEAS = 20;

export type TipoProducto = 'llaveros-nfc' | 'spotify' | 'paquitoy';

/** Lo que guarda la canasta en el navegador (solo lo que eligió el cliente, nunca precios). */
export type LineaCanasta = {
  id: string;
  producto: TipoProducto;
  paquete: string;
  configurados?: boolean;
  armado?: boolean;
  items?: { diseno?: string; dato?: string; base?: string; ondas?: string }[];
  /** Producto personalizado: nombres impresos y enlace opcional para el sello NFC. */
  nombres?: string;
  enlace?: string;
  /** Colores elegidos: id de la opción → id del color. */
  colores?: Record<string, string>;
};

export type LineaValida = {
  producto: string; // nombre que se guarda en el pedido
  paquete: Paquete;
  items: ItemPedido[];
  configurados: boolean;
  prepDias: number;
  figuras: number;
  llaveros: number;
  /** Cómo se ve en la canasta y en el cobro de Stripe. */
  titulo: string;
  detalle: string;
};

const NOMBRES: Record<TipoProducto, string> = { 'llaveros-nfc': 'Llaveros NFC clicker', spotify: 'Llaveros Spotify', paquitoy: 'Paqui-Toy' };

/** Revisa una línea de la canasta y la convierte en lo que se cobra. Si algo está mal, dice qué. */
export function validarLinea(l: LineaCanasta): LineaValida | { error: string } {
  if (l.producto === 'paquitoy') {
    const p = paqueteFigura(String(l.paquete ?? ''));
    const f = p ? figura(p.id.replace(/-\d+$/, '')) : undefined;
    if (!p || !f) return { error: 'Elige cuántas figuras quieres.' };
    if (f.personalizado) {
      const nombres = String(l.nombres ?? '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 40);
      if (nombres.length < 2) return { error: `${f.nombre}: escribe los nombres que van impresos.` };
      let enlace = String(l.enlace ?? '')
        .trim()
        .slice(0, 300);
      if (enlace) {
        if (!/^https?:\/\//i.test(enlace)) enlace = `https://${enlace}`;
        if (!/^https?:\/\/[\w-]+(\.[\w-]+)+(\/\S*)?$/i.test(enlace)) return { error: `${f.nombre}: revisa el enlace para el sello NFC.` };
      }
      return {
        producto: f.nombre,
        paquete: p,
        items: Array.from({ length: p.piezas }, () => ({ figura: f.id, armado: true, nombres, ...(enlace ? { enlace } : {}) })),
        configurados: false,
        prepDias: PREPARACION.paquitoy ?? 3,
        figuras: p.piezas * (f.cajas ?? 1),
        llaveros: 0,
        titulo: p.nombre,
        detalle: `Nombres: ${nombres}${enlace ? ' · sello NFC con tu enlace' : ''}`,
      };
    }
    if (f.opciones?.length) {
      const elegidos: string[] = [];
      for (const op of f.opciones) {
        const v = op.valores.find((x) => x.id === l.colores?.[op.id]);
        if (!v) return { error: `${f.nombre}: elige el ${op.titulo.toLowerCase()}.` };
        elegidos.push(`${op.titulo.replace(/^Color de (la |los |las |el )?/, '')}: ${v.nombre.toLowerCase()}`);
      }
      const colores = elegidos.join(' · ');
      return {
        producto: f.nombre,
        paquete: p,
        items: Array.from({ length: p.piezas }, () => ({ figura: f.id, armado: true, colores })),
        configurados: false,
        prepDias: PREPARACION.paquitoy ?? 3,
        figuras: p.piezas * (f.cajas ?? 1),
        llaveros: 0,
        titulo: p.nombre,
        detalle: `Armado · ${colores}`,
      };
    }
    if (typeof l.armado !== 'boolean') return { error: `${f.nombre}: elige si la quieres armada o para armar.` };
    return {
      producto: f.nombre,
      paquete: p,
      items: Array.from({ length: p.piezas }, () => ({ figura: f.id, armado: l.armado })),
      configurados: false,
      prepDias: PREPARACION.paquitoy ?? 3,
      figuras: p.piezas * (f.cajas ?? 1),
      llaveros: 0,
      titulo: p.nombre,
      detalle: l.armado ? 'Armada' : 'Para armar (con guía)',
    };
  }

  const esSpotify = l.producto === 'spotify';
  if (!esSpotify && l.producto !== 'llaveros-nfc') return { error: 'Producto no válido.' };
  const p = (esSpotify ? paqueteSpotify : paquete)(String(l.paquete ?? ''));
  if (!p) return { error: 'Elige un paquete.' };
  const configurados = esSpotify || l.configurados === true;
  const raw = Array.isArray(l.items) ? l.items : [];
  if (raw.length !== p.piezas) return { error: `Tu paquete lleva ${p.piezas} llaveros.` };
  const items: ItemPedido[] = [];
  for (const [i, it] of raw.entries()) {
    if (esSpotify) {
      const dato = String(it?.dato ?? '').slice(0, 300);
      const enlace = normalizarCancion(dato);
      if (!enlace) return { error: `Llavero ${i + 1}: pega el enlace de la canción de Spotify.` };
      const base = color(String(it?.base ?? ''));
      const ondas = color(String(it?.ondas ?? ''));
      if (!base || !ondas || base.id === ondas.id) return { error: `Llavero ${i + 1}: elige dos colores distintos.` };
      items.push({ dato, enlace, base: base.id, ondas: ondas.id });
      continue;
    }
    if (!DISENOS.some((d) => d.id === it?.diseno)) return { error: `Llavero ${i + 1}: diseño no válido.` };
    const d = it.diseno as DisenoId;
    if (configurados) {
      const dato = String(it?.dato ?? '').slice(0, 300);
      const enlace = normalizarDato(d, dato);
      if (!enlace) return { error: `Llavero ${i + 1}: revisa el dato para configurarlo.` };
      items.push({ diseno: d, dato, enlace });
    } else items.push({ diseno: d });
  }
  return {
    producto: NOMBRES[l.producto],
    paquete: p,
    items,
    configurados,
    prepDias: PREPARACION[esSpotify ? 'spotify' : 'llaveros-nfc'] ?? 1,
    figuras: 0,
    llaveros: p.piezas,
    titulo: `${NOMBRES[l.producto]} · ${p.nombre}`,
    detalle: esSpotify ? `${p.piezas} llaveros con tu canción` : `${p.piezas} llaveros${configurados ? ', configurados' : ', sin configurar'}`,
  };
}

/** Desde cuánto hay envío gratis según lo que lleva la canasta (manda el producto con el mínimo más alto). */
const gratisDesde = (lineas: LineaValida[]) =>
  Math.max(ENVIO_GRATIS_DESDE, ...lineas.flatMap((l) => l.items.map((i) => (i.figura && figura(i.figura)?.envioGratisDesde) || 0)));

/** Suma de la canasta: subtotal, piezas, días de preparación (el producto más tardado) y si ya tiene envío gratis. */
export function resumenCanasta(lineas: LineaValida[]) {
  const subtotal = lineas.reduce((s, l) => s + l.paquete.precio, 0);
  const figuras = lineas.reduce((s, l) => s + l.figuras, 0);
  const llaveros = lineas.reduce((s, l) => s + l.llaveros, 0);
  const desde = gratisDesde(lineas);
  return {
    subtotal,
    figuras,
    llaveros,
    prepDias: Math.max(1, ...lineas.map((l) => l.prepDias)),
    gratisDesde: desde,
    envioGratis: subtotal >= desde,
    faltaGratis: Math.max(0, desde - subtotal),
  };
}

/** Valida toda la canasta (servidor). */
export function validarCanasta(raw: unknown): { lineas: LineaValida[] } | { error: string } {
  const arr = Array.isArray(raw) ? (raw as LineaCanasta[]) : [];
  if (!arr.length) return { error: 'Tu canasta está vacía.' };
  if (arr.length > MAX_LINEAS) return { error: 'Son demasiados productos en un solo pedido. Escríbenos por WhatsApp.' };
  const lineas: LineaValida[] = [];
  for (const l of arr) {
    const v = validarLinea(l ?? ({} as LineaCanasta));
    if ('error' in v) return v;
    lineas.push(v);
  }
  return { lineas };
}
