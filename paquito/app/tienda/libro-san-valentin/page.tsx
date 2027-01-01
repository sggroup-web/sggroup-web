import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Visor3D } from '@/components/Visor3D';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('libro-sv')!;
const ALT =
  'Render 3D del Libro de San Valentín abierto: página «Capítulo 1, Tú y yo» con los nombres y página con botones de carta, beso, flor, anillo, corazón y el sello NFC';

export const metadata: Metadata = {
  title: 'Libro de San Valentín personalizado, impreso en 3D | Tienda Paquito life 3D',
  description: `Libro con sus nombres, 5 botones que suenan, sello NFC con su canción o video y carta secreta. Te llega armado, ${mxn(F.precio)}.`,
  alternates: { canonical: `/tienda/${F.slug}` },
  openGraph: {
    title: 'Libro de San Valentín | Paquito life 3D',
    description: `Personalizado con sus nombres. ${mxn(F.precio)}, armado.`,
    url: `${SITE.url}/tienda/${F.slug}`,
    images: [{ url: `/tienda/${F.slug}-960.webp`, width: 960, height: 1200, alt: 'Render 3D del Libro de San Valentín cerrado' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'Cerrado, unos 15 × 12 cm. Abierto queda como un libro de verdad sobre la mesa.'],
  [
    '¿Qué hacen los botones?',
    'Son 5 recuerdos: la carta, el beso, la flor, el sí y el corazón. Llevan un interruptor tipo teclado: al presionarlos hacen clic y suben solos.',
  ],
  [
    '¿Qué abre el sello NFC?',
    'Lo que tú quieras: una canción, un video, un álbum de fotos o una página. Al acercar el celular al sello se abre solo. Nos das el enlace al pedirlo o después por WhatsApp.',
  ],
  ['¿Dónde va la carta?', 'Bajo la página que dice «ábreme» hay un hueco para una hoja doblada con tu mensaje. La carta la pones tú.'],
  ['¿Qué nombres puedo poner?', 'Los que quieras, hasta 40 letras, por ejemplo «Ana & Luis». Van impresos en la portada y en la primera página.'],
  ['¿Cuánto tarda?', `Lo imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te lo entregamos o lo mandamos.`],
  ['¿Va pintado?', 'No. Cada pieza se imprime en su color, por eso no se despinta.'],
];

export default function LibroSanValentinPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>{F.nombre}</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · San Valentín</p>
          <h1 className="section__title">
            Libro de <span className="hl">San Valentín</span>
          </h1>
          <p className="tienda__lead">
            Un libro que se abre con sus nombres, 5 recuerdos que suenan al presionarlos, un sello NFC con su canción o video y un hueco secreto para
            tu carta.
          </p>
          <ul className="tienda__bullets">
            <li>{mxn(F.precio)} · personalizado con sus nombres</li>
            <li>Te llega armado · cerrado mide unos 15 × 12 cm</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#pedir">
            Pedir el mío <Icon name="arrow" />
          </a>
        </div>
        <Visor3D
          src="/modelos/libro-san-valentin.glb"
          poster="/modelos/libro-san-valentin.webp"
          alt={ALT}
          width={960}
          height={720}
          nota="Render 3D del modelo armado. Los nombres de ejemplo se cambian por los tuyos."
        />
      </section>

      <section id="pedir" className="tienda__section" aria-labelledby="pedir-title">
        <h2 id="pedir-title" className="section__title">
          Pide tu <span className="hl">libro</span>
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
          ¿Tienes impresora 3D? Compra el archivo en <a href="/#libro-san-valentin">nuestra biblioteca</a> (US$15).
        </p>
      </section>
    </main>
  );
}
