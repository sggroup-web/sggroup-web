import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('gamer')!;
const GUIA = '/biblioteca/paquitoy-gamer/guia-armado-paquitoy-gamer.pdf';

export const metadata: Metadata = {
  title: 'Paqui-Toy Gamer, figura impresa en 3D | Tienda Paquito life 3D',
  description: `Figura de colección impresa en 3D a color: gamer con audífonos, control, celular, su gato y billetes. Armada o para armar, ${mxn(F.precio)}.`,
  alternates: { canonical: '/tienda/paquitoy-gamer' },
  openGraph: {
    title: 'Paqui-Toy Gamer | Paquito life 3D',
    description: `Figura de colección impresa en 3D. ${mxn(F.precio)}, armada o para armar.`,
    url: `${SITE.url}/tienda/paquitoy-gamer`,
    images: [{ url: '/tienda/paquitoy-gamer-960.webp', width: 960, height: 1200, alt: 'Render 3D del Paqui-Toy Gamer' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'Unos 15 cm de alto, sobre una base de 11 × 5 cm.'],
  [
    '¿Cuál es la diferencia entre armada y para armar?',
    'Cuestan lo mismo. Armada te llega lista. Para armar te llegan las 42 piezas impresas a color (sin pintar) y la armas con la guía paso a paso; necesitas pegamento instantáneo.',
  ],
  ['¿Va pintada?', 'No. Cada pieza se imprime en su color, por eso no se despinta.'],
  ['¿Cuánto tarda?', `La imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te la entregamos o la mandamos.`],
  [
    '¿Es frágil?',
    'Es una figura de colección: aguanta bien en un escritorio o repisa, pero no es un juguete para niños pequeños (tiene piezas chicas).',
  ],
];

export default function PaquitoyGamerPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>Paqui-Toy Gamer</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · Colección Paqui-Toys</p>
          <h1 className="section__title">
            Paqui-Toy <span className="hl">Gamer</span>
          </h1>
          <p className="tienda__lead">
            Nuestra figura de colección: un gamer con audífonos, control, celular, su gato y su fajo de billetes, sobre una base con placa. Impresa en
            3D a color, pieza por pieza.
          </p>
          <ul className="tienda__bullets">
            <li>{mxn(F.precio)} · armada o para armar, mismo precio</li>
            <li>Unos 15 cm de alto · 42 piezas a color, sin pintar</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#armar">
            Comprar la mía <Icon name="arrow" />
          </a>
        </div>
        <div className="tienda__render">
          <img
            className="tienda__photo"
            src="/tienda/paquitoy-gamer-960.webp"
            alt="Render 3D del Paqui-Toy Gamer: figura con audífonos, control y celular, un gato naranja y billetes sobre una base con la placa GAMER"
            width={960}
            height={1200}
          />
          <span>Render 3D</span>
        </div>
      </section>

      <section id="armar" className="tienda__section" aria-labelledby="armar-title">
        <h2 id="armar-title" className="section__title">
          Pide tu <span className="hl">Paqui-Toy</span>
        </h2>
        <TiendaFigura id="gamer" guia={GUIA} />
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
          ¿Tienes impresora 3D? El archivo es <a href="/#paquitoy-gamer">gratis en nuestra biblioteca</a>.
        </p>
      </section>
    </main>
  );
}
