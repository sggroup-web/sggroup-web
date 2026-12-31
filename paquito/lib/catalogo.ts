import { FIGURAS, PAQUETES, PAQUETES_SPOTIFY } from './tienda';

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
  {
    slug: 'paquitoy-gamer',
    nombre: 'Paqui-Toy Gamer',
    resumen: 'Figura de colección de unos 15 cm, impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'gamer')!.precio} · armada o para armar`,
    foto: 'paquitoy-gamer',
    alt: 'Render 3D del Paqui-Toy Gamer con audífonos, control, gato y billetes',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-millonario',
    nombre: 'Paqui-Toy Millonario',
    resumen: 'Figura de colección de unos 15 cm, impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'millonario')!.precio} · armada o para armar`,
    foto: 'paquitoy-millonario',
    alt: 'Render 3D del Paqui-Toy Millonario de traje blanco con billetes, lingotes y costal de dinero',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-fotografo',
    nombre: 'Paqui-Toy Fotógrafo',
    resumen: 'Figura de colección de unos 15 cm, impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'fotografo')!.precio} · armada o para armar`,
    foto: 'paquitoy-fotografo',
    alt: 'Render 3D del Paqui-Toy Fotógrafo con su cámara y una lámpara de estudio',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-novios',
    nombre: 'Paqui-Toy Novios',
    resumen: 'Él y ella tomados de la mano, con su ramo, sus chocolates y un corazón «Te amo». Unos 15 cm, impresos a color. Ideal para regalar.',
    precio: `$${FIGURAS.find((f) => f.id === 'novios')!.precio} · armada o para armar`,
    foto: 'paquitoy-novios',
    alt: 'Render 3D del Paqui-Toy Novios: pareja tomada de la mano con ramo de rosas, chocolates y corazón «Te amo»',
    etiqueta: 'Nuevo · Para regalar',
  },
];
