// Trabajos reales de Paquito life 3D (fotos propias). Para añadir uno:
// 1) pon la foto original en media-src/, 2) npm run optimize:media, 3) agrégalo aquí.
// Videos: el video va en /video/<slug>.mp4 y .webm, y su portada en /work/<slug>-480|960.webp.
export type WorkCategory = 'negocios' | 'personalizados' | 'llaveros' | 'trofeos' | 'mayoreo';

export const CATEGORY_LABELS: Record<WorkCategory, string> = {
  negocios: 'Negocios',
  personalizados: 'Personalizados',
  llaveros: 'Llaveros',
  trofeos: 'Trofeos',
  mayoreo: 'Mayoreo',
};

export type WorkItem = {
  slug: string;
  title: string;
  detail: string;
  category: WorkCategory;
  /** Proporción ancho/alto de la foto (evita saltos de diseño al cargar). */
  ratio: number;
  /** Tiene video (se reproduce en el visor). */
  video?: boolean;
};

export const WORK: WorkItem[] = [
  {
    slug: 'combi-clasica',
    title: 'Combi clásica',
    detail: 'Frente de combi de gran formato, multicolor con espejos y faros',
    category: 'personalizados',
    ratio: 3 / 4,
  },
  {
    slug: 'mayoreo-barberia',
    title: 'Llaveros de barbería',
    detail: 'Producción por mayoreo: una cama completa de llaveros multicolor',
    category: 'mayoreo',
    ratio: 9 / 16,
    video: true,
  },
  {
    slug: 'autobus-escolar',
    title: 'Autobús escolar',
    detail: 'Organizador de plumones con ruedas, letrero STOP y franjas',
    category: 'personalizados',
    ratio: 3 / 4,
  },
  { slug: 'llavero-dj', title: 'Llavero de DJ', detail: 'Consola con ondas de sonido y datos de contacto atrás', category: 'llaveros', ratio: 4 / 3 },
  {
    slug: 'mayoreo-krollo',
    title: "Conjunto K'rollo",
    detail: 'Llaveros con el logo de la agrupación, hechos por mayoreo',
    category: 'mayoreo',
    ratio: 9 / 16,
    video: true,
  },
  {
    slug: 'gafetes-lapiz',
    title: 'Gafetes de lápiz',
    detail: 'Con el nombre de cada niño, para escuelas y fiestas',
    category: 'personalizados',
    ratio: 3 / 5,
  },
  { slug: 'barber-1930', title: 'Barber 1930', detail: 'Exhibidor fachada con QR, redes y etiquetas NFC', category: 'negocios', ratio: 3 / 4 },
  {
    slug: 'esferas-magia-grupo',
    title: 'Esferas con nombre',
    detail: 'Colección navideña personalizada, multicolor',
    category: 'personalizados',
    ratio: 3 / 4,
  },
  {
    slug: 'ninas-bien-exhibidor',
    title: 'Niñas Bien Boutique',
    detail: 'Exhibidor con QR “Escanéame” y redes sociales',
    category: 'negocios',
    ratio: 3 / 4,
  },
  { slug: 'llaveros-spotify', title: 'Llaveros de canción', detail: 'La onda de sonido de tu canción favorita', category: 'llaveros', ratio: 3 / 4 },
  { slug: 'trofeo-corona', title: 'Trofeo con frase', detail: 'Reconocimiento personalizado en dorado y negro', category: 'trofeos', ratio: 3 / 4 },
  {
    slug: 'estafeta-exhibidor',
    title: 'Tienda Estafeta',
    detail: 'Exhibidor de redes y logos 3D para mostrador',
    category: 'negocios',
    ratio: 3 / 4,
  },
  {
    slug: 'esferas-gato',
    title: 'Esferas temáticas',
    detail: 'Tres diseños con nombre, en azul y amarillo',
    category: 'personalizados',
    ratio: 4 / 3,
  },
  {
    slug: 'llaveros-redes',
    title: 'Llaveros de apps',
    detail: 'WhatsApp, YouTube, Spotify, Instagram y Facebook',
    category: 'llaveros',
    ratio: 3 / 4,
  },
  { slug: 'esfera-bufanda', title: 'Esfera con bufanda', detail: 'Diseño en capas con nombre grabado', category: 'personalizados', ratio: 3 / 4 },
  { slug: 'arol-logo', title: 'AROL Closure Systems', detail: 'Logo corporativo en relieve, dos colores', category: 'negocios', ratio: 3 / 4 },
  { slug: 'esfera-anden', title: 'Esfera de andén', detail: 'Textura de ladrillo y placa con nombre', category: 'personalizados', ratio: 3 / 4 },
  { slug: 'ninas-bien-llavero', title: 'Llavero de marca', detail: 'El logo de tu negocio en multicolor', category: 'llaveros', ratio: 3 / 4 },
  { slug: 'esfera-castillo', title: 'Esfera de castillo', detail: 'Silueta detallada con nombre', category: 'personalizados', ratio: 3 / 4 },
];

export function workSrc(slug: string, width: 480 | 960 = 960) {
  return `/work/${slug}-${width}.webp`;
}

export function workVideo(slug: string) {
  return { mp4: `/video/${slug}.mp4`, webm: `/video/${slug}.webm` };
}

export function workSrcSet(slug: string) {
  return `${workSrc(slug, 480)} 480w, ${workSrc(slug, 960)} 960w`;
}
