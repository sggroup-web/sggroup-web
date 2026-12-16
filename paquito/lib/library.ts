// Biblioteca STL: modelos para descargar. Cada uno se abre en la página principal con su propio enlace (#id).
// Para agregar otro: sube sus archivos a public/biblioteca/<id>/ y agrega un elemento aquí.

export type LibraryFile = { label: string; href: string; download: string; size: string; hint: string };

export const LIBRARY_CATEGORIES = ['Esferas navideñas', 'Llaveros', 'Día de Muertos', 'Pruebas y calibración'] as const;
export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number];

export type LibraryModel = {
  /** Va en el enlace: paquitolife3d.com.mx/#<id> */
  id: string;
  title: string;
  summary: string;
  price: 'Gratis';
  /** Filtro de la tienda (#biblioteca). */
  category: LibraryCategory;
  /** Otras categorías donde también aparece en el filtro. */
  alsoIn?: LibraryCategory[];
  /** Fecha en que se subió (AAAA-MM-DD): los más nuevos salen primero y llevan «Nuevo» 30 días. */
  added: string;
  /** Palabras extra para el buscador de la tienda. */
  keywords: string;
  /** Frase corta para la tarjeta de la tienda. */
  tagline: string;
  image: string;
  thumb: string;
  imageWidth: number;
  imageHeight: number;
  specs: string[];
  files: LibraryFile[];
  guide?: { href: string; download: string; size: string; cover: string; title: string; text: string; view?: string };
  /** Instrucciones para imprimirlo, se muestran junto a las descargas. */
  steps?: { title: string; text: string }[];
  stepsNote?: string;
  credit: string;
  /** Si también está en MakerWorld: enlace a la publicación. */
  makerworld?: string;
};

/** Pasos para las esferas con nombre (todas se preparan igual en Bambu Studio). */
function esferaSteps(colors: string, extra: string, layer: string): { title: string; text: string }[] {
  return [
    {
      title: 'Ábrelo',
      text: `Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Si te pregunta, carga también la configuración del proyecto.${extra}`,
    },
    {
      title: 'Pon el nombre',
      text: 'En la lista de objetos despliega la esfera, selecciona la parte «text_shape» y dale clic derecho → «Editar texto» (o tecla T). Escribe el nombre: hasta 6 letras se ve mejor; si es más largo, baja el tamaño de la letra.',
    },
    {
      title: 'Elige colores',
      text: `Usa PLA ${colors}. ¿Te falta alguno? En «Filamentos» cámbialo por uno que tengas.`,
    },
    {
      title: 'Imprime',
      text: `Acostada sobre la cama, sin soportes, capa ${layer} mm y relleno 15 %. Si tu impresora no es una X2D, elígela antes de laminar: los colores pintados se conservan.`,
    },
    { title: 'Cuélgala', text: 'Pasa un listón o hilo por el arito de arriba y lista para el árbol o para regalar.' },
  ];
}
const ESFERA_NOTE = 'Necesitas impresora multicolor (AMS o similar). En una de un solo color sale completa, pero de un solo color.';
const ESFERA_CREDIT = 'Diseño de Paquito life 3D. Gratis para uso personal: imprímelo y regálalo, pero no vendas el archivo ni las impresiones.';

export const LIBRARY: LibraryModel[] = [
  {
    id: 'llavero-catrina',
    title: 'Llavero Catrina · Día de Muertos',
    summary:
      'Diseño propio de Paquito life 3D: una Catrina con sombrero de flores de cempasúchil, cara de calaverita y vestido con olanes, hecha para Día de Muertos. El proyecto trae 6 llaveros listos en una sola placa. Solo viene en 3MF porque así conserva los colores pintados.',
    price: 'Gratis',
    category: 'Día de Muertos',
    alsoIn: ['Llaveros'],
    added: '2026-12-16',
    keywords: 'catrina calavera calaverita dia de muertos noviembre cempasuchil ofrenda mexicana llavero regalo',
    tagline: 'Catrina con flores de cempasúchil, 6 por placa.',
    image: '/biblioteca/llavero-catrina/llavero-catrina.webp',
    thumb: '/biblioteca/llavero-catrina/llavero-catrina-mini.webp',
    imageWidth: 900,
    imageHeight: 763,
    specs: ['38 × 34 × 50 mm', 'PLA · 4 colores', '6 por placa', 'Con soportes'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/llavero-catrina/llavero-catrina-paquitolife3d.3mf',
        download: 'llavero-catrina-paquitolife3d.3mf',
        size: '3.9 MB',
        hint: 'Proyecto de Bambu Studio / Orca con 6 llaveros y colores ya pintados (perfil Bambu Lab X2D, boquilla 0.4).',
      },
    ],
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Trae 6 llaveros: si quieres menos, selecciona los que sobran y bórralos.',
      },
      {
        title: 'Elige colores',
        text: 'Usa PLA negro, naranja, verde y hueso (blanco crema). ¿Te falta alguno? En «Filamentos» cámbialo por uno que tengas; el hueso puede ser blanco.',
      },
      {
        title: 'Imprime',
        text: 'De pie, como viene, con capa 0.2 mm y relleno 5 % (así sale ligera). Ya trae los soportes tipo árbol activados: déjalos, sostienen el ala del sombrero. Si tu impresora no es una X2D, elígela antes de laminar.',
      },
      { title: 'Quita los soportes', text: 'Despégalos con calma, con pinzas o los dedos, sobre todo debajo del sombrero.' },
      { title: 'Ponle argolla', text: 'Pasa una argolla de llavero o una cadenita por el orificio y lista para regalar o para tu ofrenda.' },
    ],
    stepsNote: 'Necesitas impresora multicolor (AMS, AMS lite o similar). En una de un solo color sale completa, pero de un solo color.',
    credit: 'Diseño de Paquito life 3D. Gratis para uso personal: imprímela y regálala, pero no vendas el archivo ni las impresiones.',
    makerworld: 'https://makerworld.com/es/models/3445001-catrina-multicolor-dia-de-muertos#profileId-3929050',
  },
  {
    id: 'llavero-kitty',
    title: 'Llavero navideño · Gatita con gorro',
    summary:
      'Llavero 3D de una gatita con gorro de Santa, vestido rojo y ramita de muérdago, con arito para la argolla. El proyecto trae 9 llaveros listos en una sola placa. Solo viene en 3MF porque así conserva los colores pintados.',
    price: 'Gratis',
    category: 'Llaveros',
    added: '2026-12-16',
    keywords: 'llavero navidad navideña regalo gatita gato kitty hello kitty santa intercambio',
    tagline: 'Llavero 3D con gorro de Santa, 9 por placa.',
    image: '/biblioteca/llavero-kitty/llavero-kitty.webp',
    thumb: '/biblioteca/llavero-kitty/llavero-kitty-mini.webp',
    imageWidth: 900,
    imageHeight: 775,
    specs: ['42 × 34 × 55 mm', 'PLA · 4 colores', '9 por placa', 'Con soportes'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/llavero-kitty/llavero-kitty-navidena-paquitolife3d.3mf',
        download: 'llavero-kitty-navidena-paquitolife3d.3mf',
        size: '4.5 MB',
        hint: 'Proyecto de Bambu Studio / Orca con 9 llaveros y colores ya pintados (perfil Bambu Lab A1, boquilla 0.4).',
      },
    ],
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Trae 9 llaveros: si quieres menos, selecciona los que sobran y bórralos.',
      },
      {
        title: 'Elige colores',
        text: 'Usa PLA rojo, negro, verde y blanco. ¿Te falta alguno? En «Filamentos» cámbialo por uno que tengas.',
      },
      {
        title: 'Imprime',
        text: 'De pie, como viene, con capa 0.16 mm y relleno 15 %. Ya trae los soportes tipo árbol activados: déjalos, sostienen el moño, el gorro y los brazos. Si tu impresora no es una A1, elígela antes de laminar.',
      },
      { title: 'Quita los soportes', text: 'Despégalos con calma, con pinzas o los dedos, empezando por los más grandes.' },
      { title: 'Ponle argolla', text: 'Pasa una argolla de llavero o una cadenita por el arito y listo para regalar.' },
    ],
    stepsNote: 'Necesitas impresora multicolor (AMS, AMS lite o similar). En una de un solo color sale completo, pero de un solo color.',
    credit: 'Diseño de Paquito life 3D. Gratis para uso personal: imprímelo y regálalo, pero no vendas el archivo ni las impresiones.',
    makerworld: 'https://makerworld.com/es/models/3580399-hello-kitty-navidena-christmas-kitty-keychain#profileId-4099612',
  },
  {
    id: 'esferas-magos',
    title: 'Esferas con nombre · Mundo de magia',
    summary:
      'Diseño propio de Paquito life 3D: cinco esferas para el árbol (castillo, lentes con rayo, andén 9¾, bufanda y lechuza con carta) con el nombre que tú quieras. Solo viene en 3MF porque así conserva los colores pintados y el nombre editable.',
    price: 'Gratis',
    category: 'Esferas navideñas',
    added: '2026-12-16',
    keywords: 'navidad navideña adorno árbol regalo personalizado magia mago harry potter hogwarts lechuza',
    tagline: 'Cinco esferas de magia con el nombre que quieras.',
    image: '/biblioteca/esferas-magos/esferas-magos.webp',
    thumb: '/biblioteca/esferas-magos/esferas-magos-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    specs: ['5 esferas', '100 × 120 mm c/u', 'PLA · 4 colores', 'Nombre editable', 'Sin soportes'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/esferas-magos/esferas-magos-paquitolife3d.3mf',
        download: 'esferas-magos-paquitolife3d.3mf',
        size: '1.1 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 5 esferas en 2 placas, colores ya pintados (perfil Bambu Lab X2D, boquilla 0.4).',
      },
    ],
    steps: esferaSteps('negro, blanco, rojo y amarillo', ' Trae 2 placas: imprime una y luego la otra.', '0.16'),
    stepsNote: ESFERA_NOTE,
    credit: ESFERA_CREDIT,
  },
  {
    id: 'esferas-heroes',
    title: 'Esferas con nombre · Superhéroes',
    summary:
      'Diseño propio de Paquito life 3D: cinco esferas de superhéroes con el nombre que tú quieras, más un adorno extra con espadas. Solo viene en 3MF porque así conserva los colores pintados y el nombre editable.',
    price: 'Gratis',
    category: 'Esferas navideñas',
    added: '2026-12-16',
    keywords: 'navidad navideña adorno árbol regalo personalizado superheroe héroes avengers marvel araña',
    tagline: 'Seis adornos de superhéroes, cinco con nombre.',
    image: '/biblioteca/esferas-heroes/esferas-heroes.webp',
    thumb: '/biblioteca/esferas-heroes/esferas-heroes-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    specs: ['6 adornos', '100 × 120 mm aprox.', 'PLA · 7 colores', 'Nombre editable', 'Sin soportes'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/esferas-heroes/esferas-heroes-paquitolife3d.3mf',
        download: 'esferas-heroes-paquitolife3d.3mf',
        size: '2.1 MB',
        hint: 'Proyecto de Bambu Studio / Orca con los 6 adornos en 3 placas, colores ya pintados (perfil Bambu Lab X2D, boquilla 0.4).',
      },
    ],
    steps: esferaSteps(
      'negro, blanco, rojo, amarillo, azul, rosa y celeste',
      ' Trae 3 placas: imprime una por una. El adorno de las espadas no lleva nombre.',
      '0.16',
    ),
    stepsNote: ESFERA_NOTE,
    credit: ESFERA_CREDIT,
  },
  {
    id: 'esferas',
    title: 'Esferas con nombre · Gatito y puerta secreta',
    summary:
      'Diseño propio de Paquito life 3D: tres esferas para el árbol (gatito bajo la luna, puerta con llave y niña de impermeable) con el nombre que tú quieras. Solo viene en 3MF porque así conserva los colores pintados y el nombre editable.',
    price: 'Gratis',
    category: 'Esferas navideñas',
    added: '2026-12-16',
    keywords: 'navidad navideña adorno árbol regalo personalizado gato',
    tagline: 'Tres esferas para el árbol con el nombre que quieras.',
    image: '/biblioteca/esferas/esferas.webp',
    thumb: '/biblioteca/esferas/esferas-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    specs: ['100 × 120 mm c/u', 'PLA · 6 colores', 'Nombre editable', 'Sin soportes'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/esferas/esferas-con-nombre-paquitolife3d.3mf',
        download: 'esferas-con-nombre-paquitolife3d.3mf',
        size: '1 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 3 esferas, colores ya pintados (perfil Bambu Lab X2D, boquilla 0.4).',
      },
    ],
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Si te pregunta, carga también la configuración del proyecto.',
      },
      {
        title: 'Pon el nombre',
        text: 'En la lista de objetos despliega la esfera, selecciona la parte «text_shape» y dale clic derecho → «Editar texto» (o tecla T). Escribe el nombre: hasta 6 letras se ve mejor; si es más largo, baja el tamaño de la letra.',
      },
      {
        title: 'Elige colores',
        text: 'Usa PLA negro, azul, blanco, amarillo, rosa y color piel. ¿Te falta alguno? En «Filamentos» cámbialo por uno que tengas (por ejemplo rosa y piel por blanco).',
      },
      {
        title: 'Imprime',
        text: 'Acostada sobre la cama, sin soportes, capa 0.2 mm y relleno 15 %. Si tu impresora no es una X2D, elígela antes de laminar: los colores pintados se conservan.',
      },
      { title: 'Cuélgala', text: 'Pasa un listón o hilo por el arito de arriba y lista para el árbol o para regalar.' },
    ],
    stepsNote: 'Necesitas impresora multicolor (AMS o similar). En una de un solo color sale completa, pero de un solo color.',
    credit: 'Diseño de Paquito life 3D. Gratis para uso personal: imprímelo y regálalo, pero no vendas el archivo ni las impresiones.',
  },
  {
    id: 'benchy',
    title: 'Benchy · tu primera prueba',
    summary: 'El barquito clásico para probar tu impresora 3D, con una guía para revisar el resultado paso a paso.',
    price: 'Gratis',
    category: 'Pruebas y calibración',
    added: '2026-12-15',
    keywords: 'barco barquito calibración prueba torture test',
    tagline: 'El barquito clásico para probar tu impresora, con guía.',
    image: '/biblioteca/benchy/benchy.webp',
    thumb: '/biblioteca/benchy/benchy-mini.webp',
    imageWidth: 900,
    imageHeight: 776,
    specs: ['60 × 31 × 48 mm', 'PLA', 'Sin soportes', 'Se imprime sobre su base'],
    files: [
      {
        label: 'Descargar STL',
        href: '/biblioteca/benchy/benchy-paquitolife3d.stl',
        download: 'benchy-paquitolife3d.stl',
        size: '11 MB',
        hint: 'Para cualquier laminador: Cura, PrusaSlicer, Orca, Bambu Studio…',
      },
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/benchy/benchy-paquitolife3d.3mf',
        download: 'benchy-paquitolife3d.3mf',
        size: '3 MB',
        hint: 'Proyecto de Bambu Studio / Orca tal como lo preparé (perfil Bambu Lab X2D, boquilla 0.4).',
      },
    ],
    guide: {
      href: '/biblioteca/benchy/guia-tu-primer-benchy.pdf',
      download: 'guia-tu-primer-benchy.pdf',
      size: '0.8 MB',
      cover: '/biblioteca/benchy/guia-portada.webp',
      view: '#guia-benchy',
      title: 'Guía «Tu primer Benchy» (PDF)',
      text: 'Qué revisar antes y durante la impresión, las 7 zonas del barco, un diagnóstico inicial y una hoja para anotar tu prueba.',
    },
    credit: '3DBenchy de Daniel Norée y Paulo Kiefe, liberado al dominio público (CC0 1.0). Puedes imprimirlo, compartirlo y modificarlo libremente.',
  },
];

/** Más nuevos primero. */
export const LIBRARY_SORTED = [...LIBRARY].sort((a, b) => b.added.localeCompare(a.added));

const NEW_DAYS = 30;
export function isNew(m: LibraryModel, now = Date.now()) {
  return now - new Date(`${m.added}T00:00:00-06:00`).getTime() < NEW_DAYS * 86_400_000;
}

/** Formatos que trae (3MF, STL, PDF…). */
export function formats(m: LibraryModel) {
  const ext = m.files.map((f) => f.download.split('.').pop()!.toUpperCase());
  if (m.guide) ext.push('Guía PDF');
  return ext;
}
