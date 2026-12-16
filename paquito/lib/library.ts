// Biblioteca STL: modelos para descargar. Cada uno se abre en la página principal con su propio enlace (#id).
// Para agregar otro: sube sus archivos a public/biblioteca/<id>/ y agrega un elemento aquí.

export type LibraryFile = { label: string; href: string; download: string; size: string; hint: string };

export type LibraryModel = {
  /** Va en el enlace: paquitolife3d.com.mx/#<id> */
  id: string;
  title: string;
  summary: string;
  price: 'Gratis';
  image: string;
  thumb: string;
  imageWidth: number;
  imageHeight: number;
  specs: string[];
  files: LibraryFile[];
  guide?: { href: string; download: string; size: string; cover: string; title: string; text: string; view?: string };
  credit: string;
};

export const LIBRARY: LibraryModel[] = [
  {
    id: 'benchy',
    title: 'Benchy · tu primera prueba',
    summary: 'El barquito clásico para probar tu impresora 3D, con una guía para revisar el resultado paso a paso.',
    price: 'Gratis',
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
