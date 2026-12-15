// Material de apoyo: guías en imagen que se abren en la página principal con su propio enlace (#id).
// Para agregar otra guía: sube la imagen a public/guias/ y agrega un elemento aquí.

export type Guide = {
  /** Va en el enlace: paquitolife3d.com.mx/#<id> */
  id: string;
  title: string;
  summary: string;
  /** Imagen completa (PNG para descargar) y versiones ligeras para la página. */
  png: string;
  webp: string;
  thumb: string;
  width: number;
  height: number;
  /** El contenido de la imagen en texto (lectores de pantalla y buscadores). */
  rows: { name: string; use: string; data: string; note: string }[];
};

export const GUIDES: Guide[] = [
  {
    id: 'filamentos',
    title: 'Guía de filamentos',
    summary: 'PLA, PETG, TPU, ABS y ASA: para qué sirve cada uno, temperaturas y qué cuidar al imprimir.',
    png: '/guias/guia-filamentos.png',
    webp: '/guias/guia-filamentos.webp',
    thumb: '/guias/guia-filamentos-mini.webp',
    width: 1080,
    height: 1920,
    rows: [
      {
        name: 'PLA',
        use: 'Figuras, decoración, prototipos',
        data: 'Boquilla ≈210 °C · cama 60 °C · sin impresora cerrada · se ablanda arriba de 60 °C',
        note: 'El más fácil: mucho detalle, casi no se deforma, barato. No lo dejes al sol ni en el coche.',
      },
      {
        name: 'PETG',
        use: 'Piezas mecánicas, soportes, exterior',
        data: 'Boquilla 230–240 °C · cama 85–90 °C · sin impresora cerrada · aguanta menos de 80 °C',
        note: 'Resistente, algo flexible, aguanta agua y humedad. En placa lisa se pega de más: usa texturizada o pegamento. Hace hilitos.',
      },
      {
        name: 'TPU',
        use: 'Fundas, llantas, sellos, suelas',
        data: 'Boquilla 230–245 °C · cama 60–75 °C · velocidad 20–40 mm/s · filamento seco',
        note: 'El flexible. Imprímelo lento y bien seco: absorbe humedad.',
      },
      {
        name: 'ABS',
        use: 'Piezas técnicas, calor, acabado con acetona',
        data: 'Boquilla ≈255 °C · cama ≈100 °C · impresora cerrada · con ventilación',
        note: 'Duro, aguanta el calor, se alisa con acetona. Se deforma sin impresora cerrada; el sol lo pone amarillo y quebradizo.',
      },
      {
        name: 'ASA',
        use: 'Exterior, sol, calor',
        data: 'Boquilla ≈260 °C · cama 105–110 °C · impresora cerrada · aguanta ≈93 °C',
        note: 'Como el ABS pero resistente a los rayos UV: ideal para piezas al aire libre. Necesita ventilación.',
      },
    ],
  },
];
