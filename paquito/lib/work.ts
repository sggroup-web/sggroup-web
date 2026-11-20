// Trabajos reales de Paquito life 3D (fotos propias). Para añadir uno:
// 1) pon la foto original en media-src/, 2) npm run optimize:media, 3) agrégalo aquí.
export type WorkCategory = 'negocios' | 'personalizados' | 'llaveros' | 'trofeos';

export const CATEGORY_LABELS: Record<WorkCategory, string> = {
  negocios: 'Negocios',
  personalizados: 'Personalizados',
  llaveros: 'Llaveros',
  trofeos: 'Trofeos',
};

export type WorkItem = {
  slug: string;
  title: string;
  detail: string;
  category: WorkCategory;
  /** Proporción ancho/alto de la foto (evita saltos de diseño al cargar). */
  ratio: number;
};

export const WORK: WorkItem[] = [
  { slug: 'barber-1930', title: 'Barber 1930', detail: 'Exhibidor fachada con QR, redes y etiquetas NFC', category: 'negocios', ratio: 3 / 4 },
  { slug: 'esferas-magia-grupo', title: 'Esferas con nombre', detail: 'Colección navideña personalizada, multicolor', category: 'personalizados', ratio: 3 / 4 },
  { slug: 'ninas-bien-exhibidor', title: 'Niñas Bien Boutique', detail: 'Exhibidor con QR “Escanéame” y redes sociales', category: 'negocios', ratio: 3 / 4 },
  { slug: 'llaveros-spotify', title: 'Llaveros de canción', detail: 'La onda de sonido de tu canción favorita', category: 'llaveros', ratio: 3 / 4 },
  { slug: 'trofeo-corona', title: 'Trofeo con frase', detail: 'Reconocimiento personalizado en dorado y negro', category: 'trofeos', ratio: 3 / 4 },
  { slug: 'estafeta-exhibidor', title: 'Tienda Estafeta', detail: 'Exhibidor de redes y logos 3D para mostrador', category: 'negocios', ratio: 3 / 4 },
  { slug: 'esferas-gato', title: 'Esferas temáticas', detail: 'Tres diseños con nombre, en azul y amarillo', category: 'personalizados', ratio: 4 / 3 },
  { slug: 'llaveros-redes', title: 'Llaveros de apps', detail: 'WhatsApp, YouTube, Spotify, Instagram y Facebook', category: 'llaveros', ratio: 3 / 4 },
  { slug: 'esfera-bufanda', title: 'Esfera con bufanda', detail: 'Diseño en capas con nombre grabado', category: 'personalizados', ratio: 3 / 4 },
  { slug: 'arol-logo', title: 'AROL Closure Systems', detail: 'Logo corporativo en relieve, dos colores', category: 'negocios', ratio: 3 / 4 },
  { slug: 'esfera-anden', title: 'Esfera de andén', detail: 'Textura de ladrillo y placa con nombre', category: 'personalizados', ratio: 3 / 4 },
  { slug: 'ninas-bien-llavero', title: 'Llavero de marca', detail: 'El logo de tu negocio en multicolor', category: 'llaveros', ratio: 3 / 4 },
  { slug: 'esfera-castillo', title: 'Esfera de castillo', detail: 'Silueta detallada con nombre', category: 'personalizados', ratio: 3 / 4 },
];

export function workSrc(slug: string, width: 480 | 960 = 960) {
  return `/work/${slug}-${width}.webp`;
}

export function workSrcSet(slug: string) {
  return `${workSrc(slug, 480)} 480w, ${workSrc(slug, 960)} 960w`;
}
