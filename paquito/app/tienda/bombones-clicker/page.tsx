import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Visor3D } from '@/components/Visor3D';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('bombones')!;
const ALT =
  'Render 3D de la caja Bombones Clicker abierta: caja roja en forma de corazón con trufa remolino, bombón con baño blanco, bombón cuadrado con hilos y bombón flor con corazón';

export const metadata: Metadata = {
  title: 'Bombones Clicker, caja de corazón impresa en 3D | Tienda Paquito life 3D',
  description: `Caja de corazón con 4 bombones que hacen clic y un «Te amo» escondido. Caja roja o rosa, te llega armada, ${mxn(F.precio)}.`,
  alternates: { canonical: `/tienda/${F.slug}` },
  openGraph: {
    title: 'Bombones Clicker | Paquito life 3D',
    description: `No se comen, se presionan. ${mxn(F.precio)}, armada.`,
    url: `${SITE.url}/tienda/${F.slug}`,
    images: [{ url: `/tienda/${F.slug}-960.webp`, width: 960, height: 1200, alt: 'Render 3D de la caja Bombones Clicker' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'La caja mide unos 10 × 8 cm y unos 3.5 cm de alto con la tapa puesta.'],
  ['¿Se comen?', 'No. Son de plástico impreso en 3D: se presionan. Cada bombón lleva un interruptor tipo teclado, hace clic y sube solo.'],
  [
    '¿Dónde está el mensaje?',
    'El bombón del centro (el del baño blanco) se gira a la izquierda y se levanta: abajo dice «Te amo». Se cierra girándolo a la derecha.',
  ],
  ['¿Qué colores hay?', 'La caja en rojo o rosa y los bombones en café claro o beige. Los eliges arriba y los ves en la vista 3D.'],
  ['¿Cuánto tarda?', `La imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te la entregamos o la mandamos.`],
  ['¿Es para niños?', 'Lleva piezas pequeñas: no es para menores de 3 años.'],
];

export default function BombonesClickerPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>{F.nombre}</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · San Valentín</p>
          <h1 className="section__title">
            Bombones <span className="hl">Clicker</span>
          </h1>
          <p className="tienda__lead">
            Una caja de corazón con 4 bombones que no se comen: se presionan y hacen clic. El del centro esconde un «Te amo».
          </p>
          <ul className="tienda__bullets">
            <li>{mxn(F.precio)} · caja roja o rosa</li>
            <li>Te llega armada · unos 10 × 8 cm</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#pedir">
            Pedir la mía <Icon name="arrow" />
          </a>
        </div>
        <Visor3D
          src="/modelos/bombones-clicker.glb"
          poster="/modelos/bombones-clicker.webp"
          alt={ALT}
          width={960}
          height={720}
          pieza="la caja"
          apertura={100}
          nota="Render 3D del modelo armado. Toca «Abrir la caja» para quitar la tapa."
        />
      </section>

      <section id="pedir" className="tienda__section" aria-labelledby="pedir-title">
        <h2 id="pedir-title" className="section__title">
          Pide tu <span className="hl">caja</span>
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
          ¿Tienes impresora 3D? Compra el archivo en <a href="/#bombones-clicker">nuestra biblioteca</a> (US$8). También viene en el{' '}
          <a href="/#pack-san-valentin">Pack de San Valentín</a> (US$30, con todos los archivos).
        </p>
      </section>
    </main>
  );
}
