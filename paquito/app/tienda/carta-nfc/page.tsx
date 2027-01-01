import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Visor3D } from '@/components/Visor3D';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('carta-nfc')!;
const ALT =
  'Render 3D de la Carta NFC: sobre blanco con sello de lacre rojo en forma de corazón, los nombres «Ana & Luis», la carta asomada y su base roja que dice «Acerca tu celular»';

export const metadata: Metadata = {
  title: 'Carta NFC personalizada, impresa en 3D | Tienda Paquito life 3D',
  description: `Sobre con sello de corazón: acercas el celular y se abre su canción, video o página. Con sus nombres, te llega armada, ${mxn(F.precio)}.`,
  alternates: { canonical: `/tienda/${F.slug}` },
  openGraph: {
    title: 'Carta NFC | Paquito life 3D',
    description: `Personalizada con sus nombres. ${mxn(F.precio)}, armada.`,
    url: `${SITE.url}/tienda/${F.slug}`,
    images: [{ url: `/tienda/${F.slug}-960.webp`, width: 960, height: 1200, alt: 'Render 3D de la Carta NFC' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'El sobre mide unos 9.5 × 6.8 cm y se para solo en su base.'],
  [
    '¿Qué abre el sello?',
    'Lo que tú quieras: una canción, un video, un álbum de fotos o una página. Debajo del sello va un chip NFC: al acercar el celular se abre solo. Nos das el enlace al pedirla o después por WhatsApp.',
  ],
  ['¿Qué nombres puedo poner?', 'Los que quieras, hasta 40 letras, por ejemplo «Ana & Luis». Van impresos en el frente del sobre.'],
  ['¿Y la carta?', 'Adentro va una carta impresa que dice «Te elijo cada día». Se saca y se vuelve a meter.'],
  [
    '¿Funciona con cualquier celular?',
    'Con casi todos los que tienen NFC: iPhone XS o más nuevo y la mayoría de los Android (hay que tener el NFC encendido).',
  ],
  ['¿Cuánto tarda?', `La imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te la entregamos o la mandamos.`],
];

export default function CartaNfcPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>{F.nombre}</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · San Valentín</p>
          <h1 className="section__title">
            Carta <span className="hl">NFC</span>
          </h1>
          <p className="tienda__lead">
            Un sobre con sello de corazón: acercas el celular y se abre su canción, su video o la página que tú quieras. Con sus nombres y una carta
            adentro.
          </p>
          <ul className="tienda__bullets">
            <li>{mxn(F.precio)} · personalizada con sus nombres</li>
            <li>Te llega armada, con el chip grabado</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#pedir">
            Pedir la mía <Icon name="arrow" />
          </a>
        </div>
        <Visor3D
          src="/modelos/carta-nfc.glb"
          poster="/modelos/carta-nfc.webp"
          alt={ALT}
          width={960}
          height={720}
          pieza="la carta"
          verbos={['Sacar', 'Guardar']}
          apertura={40}
          vista={[0.45, 0.4, 1]}
          nota="Render 3D del modelo armado. Los nombres de ejemplo se cambian por los tuyos."
        />
      </section>

      <section id="pedir" className="tienda__section" aria-labelledby="pedir-title">
        <h2 id="pedir-title" className="section__title">
          Pide tu <span className="hl">carta</span>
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
          ¿Tienes impresora 3D? Descarga el archivo <b>gratis</b> en <a href="/#carta-nfc">nuestra biblioteca</a>.
        </p>
      </section>
    </main>
  );
}
