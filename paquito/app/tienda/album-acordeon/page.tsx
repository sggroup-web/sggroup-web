import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Visor3D } from '@/components/Visor3D';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('album-acordeon')!;
const ALT =
  'Render 3D del Álbum Acordeón abierto: portada roja «Nuestra historia» con los nombres, 5 marcos para fotos Instax Mini, página con mensaje y fajilla con corazón y rosas doradas';

export const metadata: Metadata = {
  title: 'Álbum Acordeón para fotos Instax, impreso en 3D | Tienda Paquito life 3D',
  description: `Álbum que se abre como acordeón con 5 marcos para fotos Instax Mini y un mensaje al final. Con sus nombres, te llega armado, ${mxn(F.precio)}.`,
  alternates: { canonical: `/tienda/${F.slug}` },
  openGraph: {
    title: 'Álbum Acordeón | Paquito life 3D',
    description: `Con sus nombres y 5 marcos para fotos Instax Mini. ${mxn(F.precio)}, armado.`,
    url: `${SITE.url}/tienda/${F.slug}`,
    images: [{ url: `/tienda/${F.slug}-960.webp`, width: 960, height: 1200, alt: 'Render 3D del Álbum Acordeón cerrado' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'Cerrado, unos 8 cm de ancho × 10.5 cm de alto. Abierto se estira en zigzag y se para solo.'],
  [
    '¿Qué fotos lleva?',
    '5 fotos Instax Mini, que pones tú: no vienen incluidas. Entran por atrás de cada marco, sin pegamento, así que las puedes cambiar.',
  ],
  [
    '¿Qué dicen los marcos?',
    '«Donde empezó todo», «Nuestra primera cita», «Mi sonrisa favorita», «Juntos a todos lados» y «Siempre tú y yo». Al final va el mensaje «De todas las fotos, mi favorita será la que nos falta por tomar».',
  ],
  ['¿Qué nombres puedo poner?', 'Los que quieras, hasta 40 letras, por ejemplo «Ana & Luis». Van impresos en la portada.'],
  [
    '¿Qué abre el sello NFC?',
    'Lo que tú quieras: una canción, un video o una página. El chip va dentro del corazón de la fajilla. Nos das el enlace al pedirlo o después por WhatsApp.',
  ],
  ['¿Cuánto tarda?', `Lo imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te lo entregamos o lo mandamos.`],
];

export default function AlbumAcordeonPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>{F.nombre}</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · San Valentín</p>
          <h1 className="section__title">
            Álbum <span className="hl">Acordeón</span>
          </h1>
          <p className="tienda__lead">
            Quitas la fajilla, lo estiras y aparecen sus 5 fotos Instax Mini hasta llegar a un mensaje. Con sus nombres en la portada y un corazón que
            abre su canción o video con el celular.
          </p>
          <ul className="tienda__bullets">
            <li>{mxn(F.precio)} · personalizado con sus nombres</li>
            <li>Te llega armado; las fotos las pones tú</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#pedir">
            Pedir el mío <Icon name="arrow" />
          </a>
        </div>
        <Visor3D
          src="/modelos/album-acordeon.glb"
          poster="/modelos/album-acordeon.webp"
          alt={ALT}
          width={960}
          height={720}
          pieza="el álbum"
          apertura={100}
          vista={[0.15, 0.42, 1]}
          nota="Render 3D del modelo armado. Los nombres son de ejemplo y en los marcos van tus fotos."
        />
      </section>

      <section id="pedir" className="tienda__section" aria-labelledby="pedir-title">
        <h2 id="pedir-title" className="section__title">
          Pide tu <span className="hl">álbum</span>
        </h2>
        <TiendaFigura id={F.id} guia="" />
      </section>

      <section className="tienda__section" aria-labelledby="faq-title">
        <h2 id="faq-title" className="section__title">
          Preguntas <span className="hl">frecuentes</span>
        </h2>
        <div className="faq">
          {PREGUNTAS.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <p className="shop__hint">
          ¿Tienes impresora 3D? Compra el archivo en <a href="/#album-acordeon">nuestra biblioteca</a> (US$8). También viene en el{' '}
          <a href="/#pack-san-valentin">Pack de San Valentín</a> (US$30, con todos los archivos).
        </p>
      </section>
    </main>
  );
}
