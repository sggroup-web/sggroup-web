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
  // San Valentín primero: es temporada.
  {
    slug: 'libro-san-valentin',
    nombre: 'Libro de San Valentín',
    resumen:
      'Libro que se abre con sus nombres, botones que suenan, un sello NFC con su canción o video y una carta secreta. El grande lleva además su foto. Te llega armado.',
    precio: `Desde $${FIGURAS.find((f) => f.id === 'libro-sv')!.precio} · chico o grande`,
    foto: 'libro-san-valentin',
    alt: 'Render 3D del Libro de San Valentín cerrado: portada roja con corazón, adornos dorados y los textos «Nuestra historia» y «Ana & Luis»',
    etiqueta: 'Nuevo · Personalizado',
  },
  {
    slug: 'album-acordeon',
    nombre: 'Álbum Acordeón',
    resumen: 'Se abre como acordeón con 5 marcos para tus fotos Instax Mini y un mensaje al final. Con sus nombres en la portada. Te llega armado.',
    precio: `$${FIGURAS.find((f) => f.id === 'album-acordeon')!.precio} · con sus nombres`,
    foto: 'album-acordeon',
    alt: 'Render 3D del Álbum Acordeón cerrado: portada roja «Nuestra historia» con los nombres «Ana & Luis» y una fajilla con corazón acolchado y rosas doradas',
    etiqueta: 'Nuevo · San Valentín',
  },
  {
    slug: 'bombones-clicker',
    nombre: 'Bombones Clicker',
    resumen: 'Caja de corazón con 4 bombones que hacen clic al presionarlos y un «Te amo» escondido. Caja roja o rosa. Te llega armada.',
    precio: `$${FIGURAS.find((f) => f.id === 'bombones')!.precio} · elige los colores`,
    foto: 'bombones-clicker',
    alt: 'Render 3D de la caja Bombones Clicker abierta: caja roja en forma de corazón con cuatro bombones',
    etiqueta: 'Nuevo · San Valentín',
  },
  {
    slug: 'carta-nfc',
    nombre: 'Carta NFC',
    resumen:
      'Sobre con sello de corazón: acercas el celular y se abre su canción, video o página. Con sus nombres y la carta «Te elijo cada día». Te llega armada.',
    precio: `$${FIGURAS.find((f) => f.id === 'carta-nfc')!.precio} · con sus nombres`,
    foto: 'carta-nfc',
    alt: 'Render 3D de la Carta NFC: sobre blanco con sello de lacre rojo en forma de corazón, los nombres «Ana & Luis» y la carta asomada, parado en su base roja',
    etiqueta: 'Nuevo · San Valentín',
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
    slug: 'paquitoy-mecatronico',
    nombre: 'Paqui-Toy Mecatrónico',
    resumen:
      'Figura de ingeniero con casco, llave, tableta y su brazo robótico, de unos 15 cm e impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'mecatronico')!.precio} · armada o para armar`,
    foto: 'paquitoy-mecatronico',
    alt: 'Render 3D del Paqui-Toy Mecatrónico con casco amarillo, lentes, llave, tableta y un brazo robótico naranja',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-mecatronica',
    nombre: 'Paqui-Toy Mecatrónica',
    resumen:
      'Figura de ingeniera con casco, llave, tableta y su brazo robótico, de unos 15 cm e impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'mecatronica')!.precio} · armada o para armar`,
    foto: 'paquitoy-mecatronica',
    alt: 'Render 3D del Paqui-Toy Mecatrónica con casco amarillo, lentes, llave, tableta y un brazo robótico naranja',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-dentista-hombre',
    nombre: 'Paqui-Toy Dentista hombre',
    resumen:
      'Figura de dentista (hombre) con cepillo, espejo dental y su muela sonriente, de unos 15 cm e impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'dentista-hombre')!.precio} · armada o para armar`,
    foto: 'paquitoy-dentista-hombre',
    alt: 'Render 3D del Paqui-Toy Dentista hombre con gorro y uniforme turquesa, cepillo, espejo dental y una muela sonriente',
    etiqueta: 'Nuevo · Render 3D',
  },
  {
    slug: 'paquitoy-dentista-mujer',
    nombre: 'Paqui-Toy Dentista mujer',
    resumen:
      'Figura de dentista (mujer) con cepillo, espejo dental y su muela sonriente, de unos 15 cm e impresa en 3D a color. Te llega armada o en piezas para que tú la armes.',
    precio: `$${FIGURAS.find((f) => f.id === 'dentista-mujer')!.precio} · armada o para armar`,
    foto: 'paquitoy-dentista-mujer',
    alt: 'Render 3D del Paqui-Toy Dentista mujer con gorro y uniforme turquesa, cepillo, espejo dental y una muela sonriente',
    etiqueta: 'Nuevo · Render 3D',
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
];
