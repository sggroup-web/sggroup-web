import { PAQUETES, PAQUETES_SPOTIFY } from './tienda';

// Catálogo de la tienda. Para agregar un producto: súmalo aquí con sus fotos reales en /public/tienda
// y crea su página en app/tienda/<slug>/page.tsx.
export type Producto = {
  slug: string;
  nombre: string;
  resumen: string;
  /** Texto del precio en la tarjeta, por ejemplo "Desde $300". */
  precio: string;
  /** Foto real (sin extensión ni tamaño): /tienda/<foto>-480.webp y -960.webp. */
  foto: string;
  alt: string;
  etiqueta?: string;
};

export const PRODUCTOS: Producto[] = [
  {
    slug: 'llaveros-nfc',
    nombre: 'Llaveros NFC clicker',
    resumen: 'WhatsApp, Instagram, Facebook, YouTube y Spotify. Acercas el celular y se abre tu red. Te los mandamos configurados.',
    precio: `Desde $${Math.min(...PAQUETES.map((p) => p.precio))} · lleva los que quieras`,
    foto: 'clicker-coleccion',
    alt: 'Cinco llaveros NFC clicker de colores sobre la cama de la impresora',
    etiqueta: 'Diseño propio',
  },
  {
    slug: 'llaveros-spotify',
    nombre: 'Llaveros Spotify con tu canción',
    resumen: 'El código de tu canción favorita en relieve: lo escaneas con Spotify y suena. Tú eliges los colores.',
    precio: `Desde $${Math.min(...PAQUETES_SPOTIFY.map((p) => p.precio))} · lleva los que quieras`,
    foto: 'spotify-llaveros',
    alt: 'Llaveros con código de Spotify en verde y negro',
    etiqueta: 'Ideal para regalo',
  },
];
