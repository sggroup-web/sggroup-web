// Biblioteca STL: modelos para descargar. Cada uno se abre en la página principal con su propio enlace (#id).
// Para agregar otro: sube sus archivos a public/biblioteca/<id>/ y agrega un elemento aquí.

export type LibraryFile = { label: string; href: string; download: string; size: string; hint: string };

export const LIBRARY_CATEGORIES = [
  'Paqui-Toys',
  'San Valentín',
  'Macetas',
  'Lámparas',
  'Organizadores',
  'Soportes de teléfono',
  'Esferas navideñas',
  'Llaveros',
  'Día de Muertos',
  'Pruebas y calibración',
] as const;
export type LibraryCategory = (typeof LIBRARY_CATEGORIES)[number];

export type LibraryModel = {
  /** Va en el enlace: paquitolife3d.com.mx/#<id> */
  id: string;
  title: string;
  summary: string;
  /** 'Gratis' o el precio del archivo. Regla del dueño: figura sencilla US$10; pareja o banda con escenario US$15. */
  price: string;
  /**
   * Modelo de paga: los archivos NO están en public/. Viven en el bucket privado «biblioteca-privada» de Supabase
   * (ruta = <id>/<archivo>) y solo se descargan con el enlace que recibe quien pagó.
   */
  venta?: {
    /** Precio de los archivos (sin la licencia). */
    usd: number;
    /** Licencia comercial obligatoria que se cobra aparte en el mismo pago (solo paquetes). */
    licenciaUsd?: number;
    archivos: { id: string; label: string; ruta: string; download: string; size: string; hint: string }[];
  };
  /** Si es un paquete: los modelos (id) que incluye. */
  paquete?: string[];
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
  /** Aviso sobre la imagen principal (ej. «Render 3D», cuando todavía no hay foto impresa). */
  imageNote?: string;
  /** Modelo 3D simplificado (public/modelos/*.glb) para girarlo en pantalla; la imagen principal sirve de portada. */
  modelo3d?: {
    src: string;
    poster: string;
    width: number;
    height: number;
    pieza?: string;
    apertura?: number;
    verbos?: [string, string];
    vista?: [number, number, number];
  };
  /** Imágenes extra debajo de la principal (ej. las placas del archivo). */
  gallery?: { src: string; width: number; height: number; alt: string }[];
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

const PL3D_CREDIT = 'Diseño de Paquito life 3D. Gratis para uso personal: imprímelo y regálalo, pero no vendas el archivo ni las impresiones.';
const ADDED_DIC21 = '2026-12-21';

/** Archivos de los diseños propios: el 3MF con todas las piezas y un STL por pieza. */
function ownFiles(id: string, f3mf: string, stls: [part: string, label: string, size: string][]): LibraryFile[] {
  return [
    {
      label: 'Descargar 3MF',
      href: `/biblioteca/${id}/${id}-paquitolife3d.3mf`,
      download: `${id}-paquitolife3d.3mf`,
      size: f3mf,
      hint: stls.length > 1 ? 'Todas las piezas juntas en la cama, para Bambu Studio, Orca o PrusaSlicer.' : 'Para Bambu Studio, Orca o PrusaSlicer.',
    },
    ...stls.map(([part, label, size]) => ({
      label: `Descargar STL · ${label}`,
      href: `/biblioteca/${id}/${id}-${part}.stl`,
      download: `${id}-${part}-paquitolife3d.stl`,
      size,
      hint: 'Para cualquier laminador: Cura, PrusaSlicer, Orca, Bambu Studio…',
    })),
  ];
}
function ownImages(id: string) {
  return { image: `/biblioteca/${id}/${id}.webp`, thumb: `/biblioteca/${id}/${id}-mini.webp`, imageWidth: 900, imageHeight: 776 };
}

const MACETA_PASOS = (extra: string) => [
  {
    title: 'Material',
    text: 'PETG es lo mejor: aguanta el agua, el sol y el calor sin deformarse. PLA sirve si la maceta va dentro de la casa. Para exterior a pleno sol, ASA. Evita PLA seda: sus capas pegan menos y puede filtrar agua.',
  },
  {
    title: 'Imprime',
    text: `Como viene, sin soportes: capa 0.2 mm, 3 paredes, 4 capas abajo y relleno 15 %. El plato va aparte.${extra}`,
  },
  {
    title: 'Que no gotee',
    text: 'Las 3 paredes y las 4 capas de abajo son las que la hacen impermeable. Con PETG baja un poco la velocidad del contorno exterior y no la enfríes de más para que las capas peguen bien.',
  },
  {
    title: 'Úsala',
    text: 'Trae agujero de drenaje: pon el plato abajo para que no escurra. Ideal para suculentas, cactus y plantitas de interior. No es para guardar comida.',
  },
];

const LAMPARA_PASOS = (material: string, extra: string) => [
  { title: 'Material', text: material },
  {
    title: 'Imprime',
    text: `Las dos piezas como vienen, sin soportes, capa 0.2 mm. La base con 3 paredes y relleno 15 %.${extra}`,
  },
  {
    title: 'Ármala',
    text: 'Mete una vela LED de pilas (de las de 38 mm, tipo «tealight») en el hueco de la base, préndela y encaja la pantalla en el aro. La muesca de un lado sirve para sacar la vela con el dedo.',
  },
  {
    title: 'Importante',
    text: 'Usa SOLO vela LED o luz LED de pilas. Nunca una vela de verdad ni un foco que caliente: el plástico se deforma y se puede quemar.',
  },
];

const SOPORTE_PASOS = (extra: string) => [
  {
    title: 'Material',
    text: 'PLA va perfecto (cualquier color). PETG si lo vas a usar en el coche o en un lugar caliente. Evita PLA seda en la pieza de apoyo: es más quebradizo.',
  },
  {
    title: 'Imprime',
    text: `Parado, tal como viene, sin soportes: capa 0.2 mm, 4 paredes y relleno 20 % (así queda firme y pesadito).${extra}`,
  },
  {
    title: 'Que no se resbale',
    text: 'Pégale abajo 4 gomitas o fieltros adhesivos (de los de muebles). El cable del cargador pasa por la ranura del centro.',
  },
];

const ORGANIZADOR_MATERIAL =
  'PLA es lo ideal: barato, fácil y con mucha variedad de colores (mate, seda, brillos). PETG solo si va a estar cerca de una ventana con sol directo.';

export const LIBRARY: LibraryModel[] = [
  {
    id: 'carta-nfc',
    title: 'Carta NFC',
    summary:
      'Sobre de Paquito life 3D con sello de lacre en forma de corazón: al acercar el celular al sello se abre tu mensaje (una canción, un video o una página), gracias a un chip NFC escondido debajo. Adentro va una carta que dice «Te elijo cada día» y el sobre se para en su base, que dice «Acerca tu celular». Los nombres del frente los cambias en el archivo.',
    price: 'Gratis',
    category: 'San Valentín',
    added: '2027-01-01',
    keywords: 'carta sobre nfc sello lacre corazon san valentin 14 febrero amor regalo te elijo cada dia mensaje cancion video celular',
    tagline: 'Sobre con sello NFC para imprimir: 5 piezas.',
    image: '/biblioteca/carta-nfc/carta-nfc.webp',
    imageNote: 'Render 3D del modelo armado',
    modelo3d: {
      src: '/modelos/carta-nfc.glb',
      poster: '/biblioteca/carta-nfc/carta-nfc.webp',
      width: 720,
      height: 540,
      pieza: 'la carta',
      apertura: 40,
      verbos: ['Sacar', 'Guardar'],
      vista: [0.45, 0.4, 1],
    },
    thumb: '/biblioteca/carta-nfc/carta-nfc-mini.webp',
    imageWidth: 720,
    imageHeight: 540,
    gallery: [
      {
        src: '/biblioteca/carta-nfc/piezas.webp',
        width: 825,
        height: 660,
        alt: 'Página de piezas de la guía: frente del sobre, sello de lacre, base, respaldo del sobre, carta y chip NFC de 26 mm',
      },
    ],
    specs: ['5 piezas impresas', 'Sobre de 9.5 × 6.8 cm', 'Chip NFC redondo de 26 mm', 'PLA · 2 colores'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/carta-nfc/carta-nfc-paquitolife3d.3mf',
        download: 'carta-nfc-paquitolife3d.3mf',
        size: '0.8 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 5 piezas y sus 2 colores (perfil Bambu Lab X2D).',
      },
    ],
    guide: {
      href: '/biblioteca/carta-nfc/guia-armado-carta-nfc.pdf',
      download: 'guia-armado-carta-nfc.pdf',
      size: '2.1 MB',
      cover: '/biblioteca/carta-nfc/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '5 pasos con dibujos: dónde va el chip, qué se pega y cómo entra el sobre en su base.',
    },
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Cambia los nombres del frente por los tuyos.',
      },
      { title: 'Imprime las piezas', text: 'Son 5 piezas en 2 colores. Consigue también un chip NFC redondo de 26 mm.' },
      {
        title: 'Graba el chip',
        text: 'Antes de pegar nada, graba en el chip tu enlace (canción, video o página) con una app de NFC y comprueba que abra.',
      },
      { title: 'Arma con la guía', text: 'Son 5 pasos. El chip y el sello van con una gota de pegamento; la carta y la base entran sin pegar.' },
    ],
    stepsNote: 'Archivo gratis para uso personal. Si la quieres ya impresa, con sus nombres y el chip grabado, pídela en la tienda.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'bombones-clicker',
    title: 'Bombones Clicker',
    summary:
      'Caja de corazón de Paquito life 3D con 4 bombones que no se comen, se presionan: cada uno lleva un interruptor tipo MX y hace clic. El del centro se gira y se abre para mostrar un mensaje escondido, «Te amo». La tapa dice «Para ti» y abrocha con clic. Sin pegamento. Exclusivo de esta página.',
    price: 'US$8',
    venta: {
      usd: 8,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'bombones-clicker/bombones-clicker-paquitolife3d.3mf',
          download: 'bombones-clicker-paquitolife3d.3mf',
          size: '2 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 7 piezas en 2 placas y sus 3 colores (Bambu Lab X2D).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'bombones-clicker/guia-armado-bombones-clicker.pdf',
          download: 'guia-armado-bombones-clicker.pdf',
          size: '3 MB',
          hint: '5 pasos con dibujos: dónde va cada bombón y cómo se abre el mensaje.',
        },
      ],
    },
    category: 'San Valentín',
    added: '2027-01-01',
    keywords: 'bombones chocolates caja corazon clicker san valentin 14 febrero amor regalo te amo para ti interruptor mx teclado fidget antiestres',
    tagline: 'Archivo digital para imprimir tú (no es la caja física). 7 piezas.',
    image: '/biblioteca/bombones-clicker/bombones-clicker.webp',
    imageNote: 'Render 3D del modelo armado',
    modelo3d: {
      src: '/modelos/bombones-clicker.glb',
      poster: '/biblioteca/bombones-clicker/bombones-clicker.webp',
      width: 720,
      height: 540,
      pieza: 'la caja',
      apertura: 100,
    },
    thumb: '/biblioteca/bombones-clicker/bombones-clicker-mini.webp',
    imageWidth: 720,
    imageHeight: 540,
    gallery: [
      {
        src: '/biblioteca/bombones-clicker/piezas.webp',
        width: 825,
        height: 660,
        alt: 'Página de piezas de la guía: bombón cuadrado, bombón flor, base del mensaje, concha del mensaje, tapa, caja de corazón, trufa remolino y 4 interruptores tipo MX',
      },
    ],
    specs: ['7 piezas · 2 placas', 'Caja de unos 10 × 8 cm', '4 bombones con interruptor tipo MX', 'Mensaje escondido «Te amo»', 'Sin pegamento'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '3 MB',
      cover: '/biblioteca/bombones-clicker/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '5 pasos con dibujos: dónde va cada bombón y cómo se abre el mensaje.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime las 2 placas',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene con sus 3 colores: rojo, crema y café claro (puedes cambiarlos).',
      },
      { title: 'Consigue 4 interruptores', text: 'Son tipo MX, de teclado mecánico. Prueba uno en la caja: debe abrochar y quedar firme.' },
      {
        title: 'Arma con la guía',
        text: 'Son 5 pasos y todo va a presión, sin pegamento. El bombón del centro se gira a la derecha para cerrar el mensaje.',
      },
    ],
    stepsNote: 'Archivo solo para uso personal: no lo compartas ni vendas las impresiones. Si lo quieres ya impreso y armado, pídelo en la tienda.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'libro-san-valentin',
    title: 'Libro de San Valentín: chico y grande',
    summary:
      'Dos versiones en una compra: el libro chico (15 cm) y el grande (23 cm). Se abre con bisagra: de un lado la página «Capítulo 1, Tú y yo» con sus nombres, y del otro los recuerdos que suenan al presionarlos, un sello NFC que abre su canción o video al acercar el celular y un hueco secreto para una carta. El chico lleva 5 botones; el grande lleva 7 y un marco para una foto de 5 × 7 cm. Los botones llevan interruptores tipo MX y todo encaja sin tornillos. Exclusivo de esta página.',
    price: 'US$25',
    venta: {
      usd: 25,
      archivos: [
        {
          id: '3mf',
          label: 'Libro chico (3MF)',
          ruta: 'libro-san-valentin/libro-san-valentin-paquitolife3d.3mf',
          download: 'libro-san-valentin-paquitolife3d.3mf',
          size: '4 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 28 piezas en 6 placas y sus colores (Bambu Lab X2D). Los nombres vienen como «Ana & Luis»: cámbialos en tu programa antes de imprimir.',
        },
        {
          id: '3mf-grande',
          label: 'Libro grande (3MF)',
          ruta: 'libro-san-valentin/libro-san-valentin-grande-paquitolife3d.3mf',
          download: 'libro-san-valentin-grande-paquitolife3d.3mf',
          size: '10 MB',
          hint: 'Versión de 23 cm con 31 piezas en 9 placas para cama de 256 × 256 mm. También trae «Ana & Luis» para que lo cambies.',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'libro-san-valentin/guia-armado-libro-san-valentin.pdf',
          download: 'guia-armado-libro-san-valentin.pdf',
          size: '8 MB',
          hint: '16 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento. Sirve para los dos tamaños.',
        },
        {
          id: 'guia-grande',
          label: 'Guía del libro grande (PDF)',
          ruta: 'libro-san-valentin/guia-libro-san-valentin-grande.pdf',
          download: 'guia-libro-san-valentin-grande.pdf',
          size: '1 MB',
          hint: 'Lo que cambia en el grande: los 7 interruptores, dónde va cada botón y cómo se pone la foto.',
        },
      ],
    },
    category: 'San Valentín',
    added: '2027-01-01',
    keywords:
      'libro clicker san valentin 14 febrero amor novios pareja aniversario regalo nfc carta secreta botones interruptor mx bisagra nuestra historia',
    tagline: 'Archivo digital para imprimir tú (no es el libro físico). Chico y grande juntos.',
    image: '/biblioteca/libro-san-valentin/libro-san-valentin.webp',
    imageNote: 'Render 3D del modelo armado',
    modelo3d: { src: '/modelos/libro-san-valentin.glb', poster: '/biblioteca/libro-san-valentin/libro-san-valentin.webp', width: 720, height: 540 },
    thumb: '/biblioteca/libro-san-valentin/libro-san-valentin-mini.webp',
    imageWidth: 720,
    imageHeight: 540,
    gallery: [
      {
        src: '/biblioteca/libro-san-valentin/libro-grande.webp',
        width: 720,
        height: 540,
        alt: 'Render 3D del libro grande abierto: marco dorado para foto, sello NFC y 7 botones',
      },
      {
        src: '/biblioteca/libro-san-valentin/piezas.webp',
        width: 825,
        height: 1275,
        alt: 'Página de piezas de la guía: botón carta, anillo, páginas, dorados, contraportada con teclado, estuche, portada, hojas, sello NFC, perno, remate, esquineros, 10 filetes del lomo y botón beso',
      },
    ],
    specs: [
      'Chico: 15 × 12 cm, 28 piezas, 6 placas, 5 botones',
      'Grande: 23 × 18 cm, 31 piezas, 9 placas, 7 botones y marco para foto',
      'Interruptores tipo MX',
      'Sello para chip NFC de 26 mm',
      'Bisagra con perno impreso',
    ],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '8 MB',
      cover: '/biblioteca/libro-san-valentin/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '16 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas los archivos 3MF y las guías. También te llega el enlace a tu correo.',
      },
      {
        title: 'Pon sus nombres e imprime',
        text: 'Ábrelo en Bambu Studio u Orca Slicer, cambia «Ana & Luis» por sus nombres e imprime las placas del tamaño que quieras.',
      },
      {
        title: 'Consigue lo que no se imprime',
        text: '5 interruptores tipo MX para el chico o 7 para el grande, 1 chip NFC redondo de 26 mm y una hoja carta con tu mensaje. Graba el enlace en el chip antes de armar.',
      },
      {
        title: 'Arma con la guía',
        text: 'Son 16 pasos. Pega solo donde lo indica la guía; la bisagra va sin pegamento. Al final guarda la carta bajo la página «ábreme».',
      },
    ],
    stepsNote: 'Archivo solo para uso personal: no lo compartas ni vendas las impresiones. Si lo quieres ya impreso y armado, pídelo en la tienda.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'album-acordeon',
    title: 'Álbum Acordeón',
    summary:
      'Álbum de Paquito life 3D para 5 fotos Instax Mini: quitas la fajilla, se estira en zigzag y al final aparece un mensaje. Cada marco lleva su frase («Donde empezó todo», «Nuestra primera cita»…) y las fotos entran por atrás, sin pegamento. En el corazón de la fajilla cabe un chip NFC para abrir su canción o video. Exclusivo de esta página.',
    price: 'US$8',
    venta: {
      usd: 8,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'libro-san-valentin/album-acordeon-paquitolife3d.3mf',
          download: 'album-acordeon-paquitolife3d.3mf',
          size: '3 MB',
          hint: 'Proyecto de Bambu Studio (Bambu Lab X2D) con las 16 piezas en 4 placas y 3 colores. Es plantilla: la portada viene sin nombres para que pongas los suyos en tu programa.',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'libro-san-valentin/guia-armado-album-acordeon.pdf',
          download: 'guia-armado-album-acordeon.pdf',
          size: '5 MB',
          hint: '10 pasos con dibujos. En la guía el corazón sale en la cama 5; en este archivo va en la placa 4, con la fajilla.',
        },
      ],
    },
    category: 'San Valentín',
    added: '2027-01-01',
    keywords: 'album acordeon fotos instax mini polaroid san valentin 14 febrero amor novios pareja aniversario regalo nfc nuestra historia',
    tagline: 'Archivo digital para imprimir tú (no es el álbum físico). Para 5 fotos Instax Mini.',
    image: '/biblioteca/album-acordeon/album-acordeon.webp',
    imageNote: 'Render 3D del modelo armado. Los nombres son de ejemplo',
    modelo3d: {
      src: '/modelos/album-acordeon.glb',
      poster: '/biblioteca/album-acordeon/album-acordeon.webp',
      width: 720,
      height: 540,
      pieza: 'el álbum',
      apertura: 100,
      vista: [0.15, 0.42, 1],
    },
    thumb: '/biblioteca/album-acordeon/album-acordeon-mini.webp',
    imageWidth: 720,
    imageHeight: 540,
    gallery: [
      {
        src: '/biblioteca/album-acordeon/piezas.webp',
        width: 605,
        height: 935,
        alt: 'Página de piezas de la guía: 5 marcos, portada, contraportada con mensaje, 6 eslabones dorados, broche de rosas, fajilla, corazón, 24 pernos de filamento, 5 fotos y chip NFC',
      },
    ],
    specs: ['16 piezas · 4 placas · 3 colores', '8 × 10.5 cm cerrado', '5 fotos Instax Mini', 'Hueco para chip NFC de 26 mm (opcional)'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '5 MB',
      cover: '/biblioteca/album-acordeon/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '10 pasos con dibujos: cómo se unen los marcos, dónde van las fotos y qué lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Pon sus nombres e imprime',
        text: 'Ábrelo en Bambu Studio u Orca Slicer, agrega sus nombres en la portada (viene sin nombres) e imprime las 4 placas.',
      },
      {
        title: 'Consigue lo que no se imprime',
        text: '5 fotos Instax Mini, filamento de 1.75 mm para cortar 24 pernos de 24 mm, pegamento instantáneo en gel y, si quieres, 1 chip NFC redondo de 26 mm.',
      },
      {
        title: 'Arma con la guía',
        text: 'Son 10 pasos. Las fotos van sin pegamento, así que las puedes cambiar. Si usas chip, graba y prueba el enlace antes de pegar el corazón.',
      },
    ],
    stepsNote: 'Archivo solo para uso personal: no lo compartas ni vendas las impresiones. Si lo quieres ya impreso y armado, pídelo en la tienda.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-novios',
    title: 'Paqui-Toy Novios',
    summary:
      'Pareja de la colección Paqui-Toys de Paquito life 3D: él con chamarra roja y su ramo de rosas, ella con blusa rosa y su caja de chocolates, tomados de la mano junto a un corazón «Te amo», sobre una base con la placa NOVIOS. Se imprime a color, sin pintar, y se arma con pernos impresos. Exclusivo de esta página.',
    price: 'US$15',
    venta: {
      usd: 15,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'paquitoy-novios/paquitoy-novios-paquitolife3d.3mf',
          download: 'paquitoy-novios-paquitolife3d.3mf',
          size: '15 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 46 piezas en 14 placas y sus 16 colores (Bambu Lab X2D, boquilla 0.4, capa 0.16 mm, soportes de árbol activados).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'paquitoy-novios/guia-armado-paquitoy-novios.pdf',
          download: 'guia-armado-paquitoy-novios.pdf',
          size: '3.4 MB',
          hint: '24 pasos en 3 partes con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
        },
      ],
    },
    category: 'Paqui-Toys',
    alsoIn: ['San Valentín'],
    added: '2026-12-31',
    keywords:
      'figura muñeco chibi novios pareja amor san valentin 14 febrero aniversario regalo te amo ramo rosas chocolates coleccion paquitoys paqui toys',
    tagline: 'Archivo digital para imprimir tú (no es figura física). 46 piezas.',
    image: '/biblioteca/paquitoy-novios/paquitoy-novios.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-novios/paquitoy-novios-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-novios/placas.webp',
        width: 1688,
        height: 1210,
        alt: 'Las 14 placas del archivo: base y pernos, pelo, pantalón, zapatos, mangas, brazos, piernas, suelas, cabezas, manos, falda, torsos, corazón, chocolates, placa, ramo y ojos',
      },
    ],
    specs: ['2 figuras · 46 piezas · 14 placas', 'Unos 15 cm de alto', 'Base de 19 × 7 cm', 'PLA · 16 colores', 'Soportes de árbol ya activados'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '3.4 MB',
      cover: '/biblioteca/paquitoy-novios/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '24 pasos en 3 partes con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene listo para boquilla 0.4 y capa de 0.16 mm, con sus 16 colores y soportes de árbol activados.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Primero él, luego ella y al final la base. Pega con una gota de cianoacrilato donde lo indica la guía.',
      },
    ],
    stepsNote:
      'Izquierda y derecha en la guía son las del muñeco, no las tuyas. Archivo solo para uso personal: no lo compartas ni vendas las impresiones.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-mecatronico',
    title: 'Paqui-Toy Mecatrónico',
    summary:
      'Ingeniero mecatrónico de la colección Paqui-Toys de Paquito life 3D: casco amarillo con engrane, lentes, una llave en una mano y una tableta en la otra, junto a su brazo robótico, sobre una base con la placa MECATRÓNICO. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'US$10',
    venta: {
      usd: 10,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'paquitoy-mecatronico/paquitoy-mecatronico-paquitolife3d.3mf',
          download: 'paquitoy-mecatronico-paquitolife3d.3mf',
          size: '8 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 32 piezas en 8 placas y sus 11 colores (Bambu Lab X2D, boquilla 0.4, capa 0.2 mm, soportes de árbol activados).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'paquitoy-mecatronico/guia-armado-paquitoy-mecatronico.pdf',
          download: 'guia-armado-paquitoy-mecatronico.pdf',
          size: '2 MB',
          hint: '15 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
        },
      ],
    },
    category: 'Paqui-Toys',
    added: '2027-01-02',
    keywords:
      'figura muñeco chibi ingeniero mecatronico mecatronica ingenieria robot robotica casco llave tableta graduacion egresado coleccion paquitoys paqui toys regalo',
    tagline: 'Archivo digital para imprimir tú (no es figura física). 32 piezas.',
    image: '/biblioteca/paquitoy-mecatronico/paquitoy-mecatronico.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-mecatronico/paquitoy-mecatronico-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-mecatronico/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 8 placas del archivo: base, pernos, lentes y más; pantalón; pelo y suelas; cabeza y manos; casco; torso, mangas, robot y llave; tableta, ojos y zapatos; placa',
      },
    ],
    specs: ['32 piezas · 8 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 11 colores', 'Soportes de árbol ya activados'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '2 MB',
      cover: '/biblioteca/paquitoy-mecatronico/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '15 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene listo para boquilla 0.4 y capa de 0.2 mm, con sus 11 colores y soportes de árbol activados.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue los 15 pasos y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote:
      'Izquierda y derecha en la guía son las del muñeco, no las tuyas. Archivo solo para uso personal: no lo compartas ni vendas las impresiones.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-mecatronica',
    title: 'Paqui-Toy Mecatrónica',
    summary:
      'Ingeniera mecatrónica de la colección Paqui-Toys de Paquito life 3D: casco amarillo con engrane, lentes, una llave en una mano y una tableta en la otra, junto a su brazo robótico, sobre una base con la placa MECATRÓNICA. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'US$10',
    venta: {
      usd: 10,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'paquitoy-mecatronica/paquitoy-mecatronica-paquitolife3d.3mf',
          download: 'paquitoy-mecatronica-paquitolife3d.3mf',
          size: '8 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 32 piezas en 8 placas y sus 11 colores (Bambu Lab X2D, boquilla 0.4, capa 0.2 mm, soportes de árbol activados).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'paquitoy-mecatronica/guia-armado-paquitoy-mecatronica.pdf',
          download: 'guia-armado-paquitoy-mecatronica.pdf',
          size: '2 MB',
          hint: '15 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
        },
      ],
    },
    category: 'Paqui-Toys',
    added: '2027-01-02',
    keywords:
      'figura muñeco chibi ingeniera mujer mecatronica mecatronica ingenieria robot robotica casco llave tableta graduacion egresada coleccion paquitoys paqui toys regalo',
    tagline: 'Archivo digital para imprimir tú (no es figura física). 32 piezas.',
    image: '/biblioteca/paquitoy-mecatronica/paquitoy-mecatronica.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-mecatronica/paquitoy-mecatronica-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-mecatronica/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 8 placas del archivo: base, pernos, lentes, suelas y más; pelo y zapatos; pantalón; cabeza y manos; casco; torso, mangas, robot y llave; placa; tableta y ojos',
      },
    ],
    specs: ['32 piezas · 8 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 11 colores', 'Soportes de árbol ya activados'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '2 MB',
      cover: '/biblioteca/paquitoy-mecatronica/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '15 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene listo para boquilla 0.4 y capa de 0.2 mm, con sus 11 colores y soportes de árbol activados.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue los 15 pasos y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote:
      'Izquierda y derecha en la guía son las del muñeco, no las tuyas. Archivo solo para uso personal: no lo compartas ni vendas las impresiones.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-dentista-hombre',
    title: 'Paqui-Toy Dentista hombre',
    summary:
      'Dentista (hombre) de la colección Paqui-Toys de Paquito life 3D: gorro y uniforme turquesa, un cepillo de dientes en una mano y un espejo dental en la otra, junto a una muela sonriente, sobre una base con la placa DENTISTA. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'US$10',
    venta: {
      usd: 10,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'paquitoy-dentista-hombre/paquitoy-dentista-hombre-paquitolife3d.3mf',
          download: 'paquitoy-dentista-hombre-paquitolife3d.3mf',
          size: '7 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 25 piezas en 6 placas y sus 9 colores (Bambu Lab X2D, boquilla 0.4, capa 0.2 mm, soportes de árbol activados).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'paquitoy-dentista-hombre/guia-armado-paquitoy-dentista-hombre.pdf',
          download: 'guia-armado-paquitoy-dentista-hombre.pdf',
          size: '1.4 MB',
          hint: '13 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
        },
      ],
    },
    category: 'Paqui-Toys',
    added: '2027-01-02',
    keywords:
      'figura muñeco chibi dentista hombre odontologo odontologa odontologia muela diente cepillo consultorio graduacion coleccion paquitoys paqui toys regalo',
    tagline: 'Archivo digital para imprimir tú (no es figura física). 25 piezas.',
    image: '/biblioteca/paquitoy-dentista-hombre/paquitoy-dentista-hombre.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-dentista-hombre/paquitoy-dentista-hombre-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-dentista-hombre/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 6 placas del archivo: base y pernos; pelo; cabeza y brazos; pantalón, gorro y torso; muela, ojos y zapatos; cepillo, espejo, placa y suelas',
      },
    ],
    specs: ['25 piezas · 6 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 9 colores', 'Soportes de árbol ya activados'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '1.4 MB',
      cover: '/biblioteca/paquitoy-dentista-hombre/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '13 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene listo para boquilla 0.4 y capa de 0.2 mm, con sus 9 colores y soportes de árbol activados.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue los 13 pasos y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote:
      'Izquierda y derecha en la guía son las del muñeco, no las tuyas. Archivo solo para uso personal: no lo compartas ni vendas las impresiones.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-dentista-mujer',
    title: 'Paqui-Toy Dentista mujer',
    summary:
      'Dentista (mujer) de la colección Paqui-Toys de Paquito life 3D: gorro y uniforme turquesa, un cepillo de dientes en una mano y un espejo dental en la otra, junto a una muela sonriente, sobre una base con la placa DENTISTA. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'US$10',
    venta: {
      usd: 10,
      archivos: [
        {
          id: '3mf',
          label: 'Archivo 3MF',
          ruta: 'paquitoy-dentista-mujer/paquitoy-dentista-mujer-paquitolife3d.3mf',
          download: 'paquitoy-dentista-mujer-paquitolife3d.3mf',
          size: '7 MB',
          hint: 'Proyecto de Bambu Studio / Orca con las 25 piezas en 6 placas y sus 9 colores (Bambu Lab X2D, boquilla 0.4, capa 0.2 mm, soportes de árbol activados).',
        },
        {
          id: 'guia',
          label: 'Guía de armado (PDF)',
          ruta: 'paquitoy-dentista-mujer/guia-armado-paquitoy-dentista-mujer.pdf',
          download: 'guia-armado-paquitoy-dentista-mujer.pdf',
          size: '1.4 MB',
          hint: '13 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
        },
      ],
    },
    category: 'Paqui-Toys',
    added: '2027-01-02',
    keywords:
      'figura muñeco chibi dentista mujer odontologo odontologa odontologia muela diente cepillo consultorio graduacion coleccion paquitoys paqui toys regalo',
    tagline: 'Archivo digital para imprimir tú (no es figura física). 25 piezas.',
    image: '/biblioteca/paquitoy-dentista-mujer/paquitoy-dentista-mujer.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-dentista-mujer/paquitoy-dentista-mujer-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-dentista-mujer/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 6 placas del archivo: base y pernos; pelo; pantalón, gorro y torso; cabeza y brazos; muela y ojos; zapatos, suelas, cepillo, espejo y placa',
      },
    ],
    specs: ['25 piezas · 6 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 9 colores', 'Soportes de árbol ya activados'],
    files: [],
    guide: {
      href: '#',
      download: '',
      size: '1.4 MB',
      cover: '/biblioteca/paquitoy-dentista-mujer/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '13 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas el 3MF y la guía. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Ábrelo en Bambu Studio u Orca Slicer. Viene listo para boquilla 0.4 y capa de 0.2 mm, con sus 9 colores y soportes de árbol activados.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue los 13 pasos y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote:
      'Izquierda y derecha en la guía son las del muñeco, no las tuyas. Archivo solo para uso personal: no lo compartas ni vendas las impresiones.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-fotografo',
    title: 'Paqui-Toy Fotógrafo',
    summary:
      'Tercera figura de la colección Paqui-Toys de Paquito life 3D: un fotógrafo de chamarra celeste con su cámara en las manos y una lámpara de estudio en su tripié, sobre una base con la placa FOTÓGRAFO. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'Gratis',
    category: 'Paqui-Toys',
    added: '2026-12-31',
    keywords: 'figura muñeco chibi fotografo fotografia camara foto estudio lampara tripie coleccion paquitoys paqui toys regalo',
    tagline: 'Figura de colección para armar: 28 piezas a color.',
    image: '/biblioteca/paquitoy-fotografo/paquitoy-fotografo.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-fotografo/paquitoy-fotografo-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-fotografo/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 7 placas del archivo: base, pernos y tripié de luz; pelo y pantalón; zapatos; cabeza y manos; torso y mangas; luz, placa y ojos; cámara y suelas',
      },
    ],
    specs: ['28 piezas · 7 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 6 colores', 'Soportes de árbol ya activados'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/paquitoy-fotografo/paquitoy-fotografo-paquitolife3d.3mf',
        download: 'paquitoy-fotografo-paquitolife3d.3mf',
        size: '7.3 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 28 piezas acomodadas en 7 placas y sus 6 colores (perfil Bambu Lab X2D, boquilla 0.4, capa 0.2 mm, soportes de árbol activados).',
      },
    ],
    guide: {
      href: '/biblioteca/paquitoy-fotografo/guia-armado-paquitoy-fotografo.pdf',
      download: 'guia-armado-paquitoy-fotografo.pdf',
      size: '1.5 MB',
      cover: '/biblioteca/paquitoy-fotografo/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '14 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Trae 7 placas: cada una ya tiene sus piezas y sus colores.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Viene listo para boquilla 0.4 y capa de 0.2 mm, con soportes de árbol ya activados donde hacen falta.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue la guía de armado en PDF y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote: 'Izquierda y derecha en la guía son las del muñeco, no las tuyas.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-millonario',
    title: 'Paqui-Toy Millonario',
    summary:
      'Segunda figura de la colección Paqui-Toys de Paquito life 3D: un millonario de traje blanco, lentes dorados, abanico de billetes, lingotes de oro y su costal de dinero, sobre una base con la placa MILLONARIO. Se imprime a color, sin pintar, y se arma con pernos impresos.',
    price: 'Gratis',
    category: 'Paqui-Toys',
    added: '2026-12-31',
    keywords: 'figura muñeco chibi millonario rico dinero billetes oro lingotes traje lentes coleccion paquitoys paqui toys regalo',
    tagline: 'Figura de colección para armar: 27 piezas a color.',
    image: '/biblioteca/paquitoy-millonario/paquitoy-millonario.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-millonario/paquitoy-millonario-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-millonario/placas.webp',
        width: 1688,
        height: 850,
        alt: 'Las 10 placas del archivo: base y pernos, pantalón y mangas, zapatos, suelas y lingotes, manos, pelo, cabeza, torso y letrero, ojos y lentes, billetes y costal',
      },
    ],
    specs: ['27 piezas · 10 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 11 colores', 'Soportes de árbol ya activados'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/paquitoy-millonario/paquitoy-millonario-paquitolife3d.3mf',
        download: 'paquitoy-millonario-paquitolife3d.3mf',
        size: '7.8 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 27 piezas acomodadas en 10 placas y sus colores (perfil Bambu Lab X2D, boquilla 0.4, capa 0.16 mm, soportes de árbol activados).',
      },
    ],
    guide: {
      href: '/biblioteca/paquitoy-millonario/guia-armado-paquitoy-millonario.pdf',
      download: 'guia-armado-paquitoy-millonario.pdf',
      size: '1.9 MB',
      cover: '/biblioteca/paquitoy-millonario/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '13 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Trae 10 placas: cada una ya tiene sus piezas y su color.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Viene listo para boquilla 0.4 y capa de 0.16 mm, con soportes de árbol ya activados donde hacen falta.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita soportes y rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue la guía de armado en PDF y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote: 'Izquierda y derecha en la guía son las del muñeco, no las tuyas.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'paquitoy-gamer',
    title: 'Paqui-Toy Gamer',
    summary:
      'Diseño propio de Paquito life 3D, el primero de la colección Paqui-Toys: un gamer con audífonos, control, celular, su gato y su fajo de billetes, sobre una base con placa. Se arma por piezas de colores, sin pintar: los pernos también se imprimen.',
    price: 'Gratis',
    category: 'Paqui-Toys',
    added: '2026-12-30',
    keywords: 'figura muñeco chibi gamer videojuegos audifonos control gato coleccion paquitoys paqui toys regalo',
    tagline: 'Figura de colección para armar: 42 piezas a color.',
    image: '/biblioteca/paquitoy-gamer/paquitoy-gamer.webp',
    imageNote: 'Render 3D del modelo armado',
    thumb: '/biblioteca/paquitoy-gamer/paquitoy-gamer-mini.webp',
    imageWidth: 720,
    imageHeight: 620,
    gallery: [
      {
        src: '/biblioteca/paquitoy-gamer/placas.webp',
        width: 1688,
        height: 840,
        alt: 'Las 10 placas del archivo: base y pernos, cabeza, pelo, pantalón y audífonos, torso, suelas, gato, control, billetes y ojos, celular',
      },
    ],
    specs: ['42 piezas · 10 placas', 'Unos 15 cm de alto', 'Base de 11 × 5 cm', 'PLA · 15 colores', 'Soportes solo en la diadema'],
    files: [
      {
        label: 'Descargar 3MF',
        href: '/biblioteca/paquitoy-gamer/paquitoy-gamer-paquitolife3d.3mf',
        download: 'paquitoy-gamer-paquitolife3d.3mf',
        size: '14.5 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 42 piezas acomodadas en 10 placas y sus colores (perfil Bambu Lab X2D, boquilla 0.4, capa 0.16 mm; soportes de árbol solo en la diadema).',
      },
    ],
    guide: {
      href: '/biblioteca/paquitoy-gamer/guia-armado-paquitoy-gamer.pdf',
      download: 'guia-armado-paquitoy-gamer.pdf',
      size: '2.5 MB',
      cover: '/biblioteca/paquitoy-gamer/guia-portada.webp',
      title: 'Guía de armado (PDF)',
      text: '17 pasos con dibujos: qué pieza va en cada paso, por dónde entra y dónde lleva pegamento.',
    },
    steps: [
      {
        title: 'Ábrelo',
        text: 'Descarga el 3MF y ábrelo en Bambu Studio u Orca Slicer (los dos son gratis). Trae 10 placas: cada una ya tiene sus piezas y su color.',
      },
      {
        title: 'Imprime placa por placa',
        text: 'Viene listo para boquilla 0.4 y capa de 0.16 mm. Solo la diadema lleva soportes de árbol (ya vienen activados); las demás piezas salen sin soportes.',
      },
      {
        title: 'Limpia y prueba en seco',
        text: 'Quita rebabas y arma todo sin pegar. Si un perno entra muy apretado, líjalo un poco; no lo metas a golpes.',
      },
      {
        title: 'Arma con la guía',
        text: 'Sigue la guía de armado en PDF y pega con una gota de cianoacrilato donde lo indica.',
      },
    ],
    stepsNote: 'Izquierda y derecha en la guía son las del muñeco, no las tuyas.',
    makerworld: 'https://makerworld.com/es/models/3981273-paqui-toy-gamer-unpainted-multicolor-figure#profileId-4646964',
    credit: PL3D_CREDIT,
  },
  {
    id: 'maceta-ondas',
    title: 'Maceta Ondas con plato',
    summary:
      'Diseño propio de Paquito life 3D: una maceta con 9 ondas que giran hacia arriba y se abren como flor, con agujero de drenaje y su plato aparte. Se imprime sin soportes.',
    price: 'Gratis',
    category: 'Macetas',
    added: ADDED_DIC21,
    keywords: 'maceta plato suculenta cactus planta jardin decoracion casa ondas espiral regalo',
    tagline: 'Ondas que giran, con plato y drenaje.',
    ...ownImages('maceta-ondas'),
    specs: ['Ø 116 × 95 mm', 'PETG o PLA', '2 piezas', 'Sin soportes'],
    files: ownFiles('maceta-ondas', '0.7 MB', [
      ['maceta', 'maceta', '3.2 MB'],
      ['plato', 'plato', '55 KB'],
    ]),
    steps: MACETA_PASOS(''),
    stepsNote: 'Cabe en camas de 180 × 180 mm o más. Para una suculenta chica o mediana.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'maceta-facetas',
    title: 'Maceta Facetas (low-poly) con plato',
    summary:
      'Diseño propio de Paquito life 3D: maceta de caras triangulares, estilo geométrico, con drenaje y plato aparte. Pocas caras grandes: se ve increíble con PLA o PETG mate.',
    price: 'Gratis',
    category: 'Macetas',
    added: ADDED_DIC21,
    keywords: 'maceta plato low poly geometrica facetas suculenta cactus planta decoracion casa regalo',
    tagline: 'Geométrica, de caras triangulares, con plato.',
    ...ownImages('maceta-facetas'),
    specs: ['122 × 124 × 92 mm', 'PETG o PLA', '2 piezas', 'Sin soportes'],
    files: ownFiles('maceta-facetas', '15 KB', [
      ['maceta', 'maceta', '18 KB'],
      ['plato', 'plato', '55 KB'],
    ]),
    steps: MACETA_PASOS(' Un color mate resalta las facetas; los colores con brillo esconden las caras.'),
    stepsNote: 'Cabe en camas de 180 × 180 mm o más.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'lampara-espiral',
    title: 'Lámpara Espiral para vela LED',
    summary:
      'Diseño propio de Paquito life 3D: pantalla con 14 ondas en espiral y pared delgada para que la luz se vea a través, más una base con hueco para vela LED de 38 mm.',
    price: 'Gratis',
    category: 'Lámparas',
    added: ADDED_DIC21,
    keywords: 'lampara vela led tealight luz noche buro decoracion espiral pantalla regalo',
    tagline: 'Pantalla en espiral que deja pasar la luz.',
    ...ownImages('lampara-espiral'),
    specs: ['Ø 108 × 162 mm', 'PLA blanco o natural', '2 piezas', 'Sin soportes'],
    files: ownFiles('lampara-espiral', '1.4 MB', [
      ['pantalla', 'pantalla', '6.4 MB'],
      ['base', 'base', '0.1 MB'],
    ]),
    steps: LAMPARA_PASOS(
      'Pantalla en PLA blanco, natural o «translúcido» para que brille; los colores oscuros no dejan pasar la luz. La base de cualquier color (madera, negro, dorado).',
      ' La pantalla tiene pared de 1.2 mm: imprímela sin relleno (solo paredes), y baja la velocidad del contorno exterior para que las ondas salgan lisas.',
    ),
    stepsNote: 'La vela LED no viene incluida: se consigue en paquetes en tiendas de decoración o en línea.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'lampara-rombos',
    title: 'Lámpara Rombos para vela LED',
    summary:
      'Diseño propio de Paquito life 3D: pantalla con rombos calados que proyectan figuras de luz en la pared, y base con hueco para vela LED de 38 mm. Los rombos son altos para que se impriman sin soportes.',
    price: 'Gratis',
    category: 'Lámparas',
    added: ADDED_DIC21,
    keywords: 'lampara vela led tealight luz noche sombras rombos calada buro decoracion regalo',
    tagline: 'Rombos calados que proyectan luz en la pared.',
    ...ownImages('lampara-rombos'),
    specs: ['Ø 108 × 152 mm', 'PLA de cualquier color', '2 piezas', 'Sin soportes'],
    files: ownFiles('lampara-rombos', '0.1 MB', [
      ['pantalla', 'pantalla', '0.5 MB'],
      ['base', 'base', '0.1 MB'],
    ]),
    steps: LAMPARA_PASOS(
      'PLA de cualquier color. Los oscuros (negro, azul marino) dan el mejor contraste de luces en la pared; el blanco brilla todo.',
      ' Si salen hilitos entre rombos, activa «evitar cruzar perímetros» y seca el filamento.',
    ),
    stepsNote: 'La vela LED no viene incluida. En un cuarto oscuro las figuras se ven en las paredes.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'organizador-panal',
    title: 'Organizador Panal',
    summary:
      'Diseño propio de Paquito life 3D: 7 celdas hexagonales de distintas alturas, como panal, para plumas, pinceles, brochas de maquillaje o herramientas. Se imprime de una pieza sin soportes.',
    price: 'Gratis',
    category: 'Organizadores',
    added: ADDED_DIC21,
    keywords: 'organizador escritorio plumas lapices pinceles brochas maquillaje panal hexagono abeja oficina escuela',
    tagline: '7 celdas de panal para plumas o brochas.',
    ...ownImages('organizador-panal'),
    specs: ['101 × 104 × 100 mm', 'PLA', '1 pieza', 'Sin soportes'],
    files: ownFiles('organizador-panal', '4 KB', [['organizador', 'organizador', '16 KB']]),
    steps: [
      { title: 'Material', text: ORGANIZADOR_MATERIAL + ' En amarillo o dorado parece panal de abeja.' },
      { title: 'Imprime', text: 'Como viene, sin soportes: capa 0.2 mm, 3 paredes y relleno 15 %.' },
      {
        title: 'Consejo',
        text: 'Pon un fieltro o gomitas abajo para que no raye el escritorio. Para brochas de maquillaje, lávalo con agua y jabón (no con alcohol si es PLA seda).',
      },
    ],
    credit: PL3D_CREDIT,
  },
  {
    id: 'organizador-escalonado',
    title: 'Organizador de escritorio Escalonado',
    summary:
      'Diseño propio de Paquito life 3D: atrás 3 compartimentos altos para plumas y tijeras; enfrente una charola de fondo redondo para clips y USB, y 2 vasitos para gomas o tarjetas SD.',
    price: 'Gratis',
    category: 'Organizadores',
    added: ADDED_DIC21,
    keywords: 'organizador escritorio oficina plumas tijeras clips usb charola home office escuela',
    tagline: 'Plumas atrás, charola y vasitos enfrente.',
    ...ownImages('organizador-escalonado'),
    specs: ['200 × 100 × 82 mm', 'PLA', '1 pieza', 'Sin soportes'],
    files: ownFiles('organizador-escalonado', '25 KB', [['organizador', 'organizador', '0.1 MB']]),
    steps: [
      { title: 'Material', text: ORGANIZADOR_MATERIAL },
      {
        title: 'Imprime',
        text: 'Como viene, sin soportes: capa 0.2–0.28 mm, 3 paredes y relleno 10 % tipo giroide (es grande: así ahorras filamento y tiempo).',
      },
      {
        title: 'Que no se levante',
        text: 'Mide 20 cm: limpia bien la cama con jabón y, si las esquinas se levantan, agrega borde («brim») de 5 mm.',
      },
    ],
    stepsNote: 'Necesita cama de 200 × 100 mm o más (A1, P1S, X1, Ender 3 y similares).',
    credit: PL3D_CREDIT,
  },
  {
    id: 'soporte-ola',
    title: 'Soporte de celular Ola',
    summary:
      'Diseño propio de Paquito life 3D: respaldo a 65°, pata trasera en curva de ola y ranura al centro para el cable del cargador. El hueco de 14 mm entra el celular con funda.',
    price: 'Gratis',
    category: 'Soportes de teléfono',
    added: ADDED_DIC21,
    keywords: 'soporte celular telefono base escritorio cargador iphone android stand videollamada',
    tagline: 'Respaldo a 65°, con paso para el cargador.',
    ...ownImages('soporte-ola'),
    specs: ['80 × 100 × 110 mm', 'PLA o PETG', 'Celular con funda', 'Sin soportes'],
    files: ownFiles('soporte-ola', '11 KB', [['soporte', 'soporte', '52 KB']]),
    steps: SOPORTE_PASOS(' La ventana triangular sale sin soportes: no los actives.'),
    stepsNote: 'Sirve para celular parado o acostado (para ver videos). Fundas de hasta 13 mm de grueso.',
    credit: PL3D_CREDIT,
  },
  {
    id: 'soporte-cubo',
    title: 'Soporte de celular Cubo',
    summary:
      'Diseño propio de Paquito life 3D: un bloque firme con ranura inclinada a 70° y salida al frente para el cable del cargador. Ideal para el buró o el escritorio.',
    price: 'Gratis',
    category: 'Soportes de teléfono',
    added: ADDED_DIC21,
    keywords: 'soporte celular telefono base buro escritorio cargador bloque cubo stand',
    tagline: 'Bloque firme con ranura y paso para el cable.',
    ...ownImages('soporte-cubo'),
    specs: ['90 × 70 × 62 mm', 'PLA o PETG', 'Celular con funda', 'Sin soportes'],
    files: ownFiles('soporte-cubo', '3 KB', [['soporte', 'soporte', '9 KB']]),
    steps: SOPORTE_PASOS(' Imprímelo apoyado en su base, como viene.'),
    stepsNote: 'La ranura mide 13.5 mm: entra la mayoría de los celulares con funda.',
    credit: PL3D_CREDIT,
  },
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

/**
 * Paquetes de archivos de paga con licencia comercial (para vender las figuras impresas).
 * Regla del dueño: 5 archivos por paquete; US$29 si son sencillos, US$39 si lleva parejas o banda con escenario;
 * más la licencia comercial obligatoria de US$5 (unos $100 MXN), que se cobra en el mismo pago.
 * Cada modelo del paquete debe ser de paga (tener `venta`, con sus archivos en el bucket privado).
 */
export const LICENCIA_USD = 5;
type PaqueteSpec = Omit<LibraryModel, 'price' | 'venta' | 'paquete'> & { modelos: string[]; usd: number };
/** Un paquete no sale a la venta hasta juntar sus 5 modelos (con menos, sueltos salen más baratos). */
const MIN_PAQUETE = 5;
const PAQUETES: PaqueteSpec[] = [
  {
    // Para completarlo: agrega aquí los id que falten y sube su imagen a public/biblioteca/pack-oficios/.
    id: 'pack-oficios',
    modelos: ['paquitoy-mecatronico', 'paquitoy-mecatronica', 'paquitoy-dentista-hombre', 'paquitoy-dentista-mujer'],
    usd: 29,
    title: 'Pack de Oficios',
    summary:
      'Cinco Paqui-Toys de oficios en una sola compra, cada uno con su archivo 3MF y su guía de armado. Incluye la licencia comercial: puedes vender las figuras que imprimas.',
    category: 'Paqui-Toys',
    added: '2027-01-02',
    keywords: 'pack paquete oficios profesiones ingeniero ingeniera mecatronica dentista licencia comercial vender figuras paquitoys',
    tagline: 'Archivos digitales para imprimir tú (nada físico): 5 figuras con licencia comercial.',
    image: '/biblioteca/pack-oficios/pack-oficios.webp',
    imageNote: 'Renders 3D de los modelos armados',
    thumb: '/biblioteca/pack-oficios/pack-oficios-mini.webp',
    imageWidth: 720,
    imageHeight: 540,
    specs: ['5 figuras de unos 15 cm', '5 archivos 3MF y 5 guías en PDF', 'Licencia comercial incluida'],
    files: [],
    steps: [
      {
        title: 'Cómpralo y descárgalo',
        text: 'Pagas con tarjeta y en ese momento descargas todos los archivos. También te llega el enlace a tu correo.',
      },
      {
        title: 'Imprime figura por figura',
        text: 'Cada figura es un archivo 3MF aparte. Ábrelo en Bambu Studio u Orca Slicer.',
      },
      { title: 'Arma con la guía', text: 'Cada figura trae su guía en PDF con dibujos de cada paso.' },
    ],
    stepsNote: 'Puedes vender las figuras impresas, pero no compartir ni revender los archivos.',
    credit: 'Diseños de Paquito life 3D. Con licencia comercial para vender las figuras impresas; los archivos no se comparten ni se revenden.',
  },
];

for (const p of PAQUETES) {
  const { modelos, usd, ...resto } = p;
  if (modelos.length < MIN_PAQUETE) continue;
  const archivos = modelos.flatMap((id) => {
    const m = LIBRARY.find((x) => x.id === id);
    if (!m?.venta) throw new Error(`Paquete ${p.id}: ${id} no es un modelo de paga`);
    const corto = m.title.replace(/^Paqui-Toy /, '');
    return m.venta.archivos.map((a) => ({ ...a, id: `${m.id}~${a.id}`, label: `${corto}: ${a.label}` }));
  });
  LIBRARY.push({ ...resto, price: `US$${usd + LICENCIA_USD}`, paquete: modelos, venta: { usd, licenciaUsd: LICENCIA_USD, archivos } });
}

/**
 * Pack de San Valentín: todos los archivos de la temporada juntos, para uso personal (sin licencia comercial).
 * Toma los archivos de cada modelo; la Carta NFC es gratis por separado y aquí va incluida (copia en el bucket privado).
 */
const PACK_SV = ['libro-san-valentin', 'album-acordeon', 'bombones-clicker', 'carta-nfc'];
const PACK_SV_USD = 30;
const deVenta = (id: string) => LIBRARY.find((m) => m.id === id)!;
const sueltosSv = PACK_SV.reduce((t, id) => t + (deVenta(id).venta?.usd ?? 0), 0);
LIBRARY.unshift({
  id: 'pack-san-valentin',
  title: 'Pack de San Valentín',
  summary: `Todos los archivos de San Valentín en una sola compra: el Libro de San Valentín (chico y grande), el Álbum Acordeón, los Bombones Clicker y la Carta NFC, cada uno con su guía de armado. Por separado cuestan US$${sueltosSv}; aquí, US$${PACK_SV_USD}.`,
  price: `US$${PACK_SV_USD}`,
  paquete: PACK_SV,
  venta: {
    usd: PACK_SV_USD,
    archivos: [
      ...PACK_SV.flatMap((id) => {
        const m = deVenta(id);
        const corto = m.title.replace(/:.*$/, '');
        return (m.venta?.archivos ?? []).map((a) => ({ ...a, id: `${m.id}~${a.id}`, label: `${corto}: ${a.label}` }));
      }),
      {
        id: 'carta-nfc~3mf',
        label: 'Carta NFC: Archivo 3MF',
        ruta: 'carta-nfc/carta-nfc-paquitolife3d.3mf',
        download: 'carta-nfc-paquitolife3d.3mf',
        size: '0.8 MB',
        hint: 'Proyecto de Bambu Studio / Orca con las 5 piezas y sus 2 colores (Bambu Lab X2D).',
      },
      {
        id: 'carta-nfc~guia',
        label: 'Carta NFC: Guía de armado (PDF)',
        ruta: 'carta-nfc/guia-armado-carta-nfc.pdf',
        download: 'guia-armado-carta-nfc.pdf',
        size: '2 MB',
        hint: '5 pasos con dibujos: dónde va el chip, qué se pega y cómo entra el sobre en su base.',
      },
    ],
  },
  category: 'San Valentín',
  added: '2027-01-01',
  keywords: 'pack paquete todo junto san valentin 14 febrero amor regalo libro album acordeon bombones carta nfc',
  tagline: 'Archivos digitales para imprimir tú (nada físico): 2 libros, álbum, bombones y carta.',
  image: '/biblioteca/pack-san-valentin/pack-san-valentin.webp',
  imageNote: 'Renders 3D de los modelos armados',
  thumb: '/biblioteca/pack-san-valentin/pack-san-valentin-mini.webp',
  imageWidth: 720,
  imageHeight: 540,
  specs: [
    'Libro chico (15 cm) y grande (23 cm)',
    'Álbum para 5 fotos Instax Mini',
    'Caja con 4 bombones que hacen clic',
    'Carta con sello NFC',
    '5 archivos 3MF y 5 guías en PDF',
  ],
  files: [],
  steps: [
    {
      title: 'Cómpralo y descárgalo',
      text: 'Pagas con tarjeta y en ese momento descargas todos los archivos. También te llega el enlace a tu correo.',
    },
    {
      title: 'Elige qué imprimir primero',
      text: 'Cada diseño es un archivo 3MF aparte. Ábrelo en Bambu Studio u Orca Slicer y cambia los nombres por los suyos.',
    },
    {
      title: 'Consigue lo que no se imprime',
      text: 'Los libros y los bombones llevan interruptores tipo MX; el libro y la carta, chip NFC de 26 mm (en el álbum es opcional). Cada guía trae su lista.',
    },
  ],
  stepsNote:
    'Archivos solo para uso personal: no los compartas ni vendas las impresiones. Si los quieres ya impresos y armados, pídelos en la tienda.',
  credit: PL3D_CREDIT,
});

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
