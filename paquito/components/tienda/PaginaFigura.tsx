import type { Metadata } from 'next';
import { TiendaFigura } from './TiendaFigura';
import { Icon } from '../Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

/** Lo que cambia entre un Paqui-Toy y otro. Las fotos van en /public/tienda/<slug>-480.webp y -960.webp. */
export type DatosFigura = {
  id: string;
  /** Lo que se resalta en azul del título, por ejemplo "Gamer". */
  personaje: string;
  /** Qué trae, en una frase: "un gamer con audífonos, control…". */
  descripcion: string;
  piezas: number;
  alt: string;
  /** true mientras la imagen sea un render y no una foto real. */
  render: boolean;
  /** Medidas si no es la figura sencilla de siempre (15 cm, base 11 × 5). */
  medida?: string;
  /** Precio del archivo en la biblioteca si es de paga (ej. 'US$12'); si no, es gratis. */
  archivo?: string;
};

export function metadataFigura(d: DatosFigura): Metadata {
  const f = figura(d.id)!;
  return {
    title: `${f.nombre}, figura impresa en 3D | Tienda Paquito life 3D`,
    description: `Figura de colección impresa en 3D a color: ${d.descripcion}. Armada o para armar, ${mxn(f.precio)}.`,
    alternates: { canonical: `/tienda/${f.slug}` },
    openGraph: {
      title: `${f.nombre} | Paquito life 3D`,
      description: `Figura de colección impresa en 3D. ${mxn(f.precio)}, armada o para armar.`,
      url: `${SITE.url}/tienda/${f.slug}`,
      images: [{ url: `/tienda/${f.slug}-960.webp`, width: 960, height: 1200, alt: d.alt }],
    },
  };
}

export function PaginaFigura({ d }: { d: DatosFigura }) {
  const f = figura(d.id)!;
  const preguntas = [
    ['¿Cuánto mide?', d.medida ?? 'Unos 15 cm de alto, sobre una base de 11 × 5 cm.'],
    [
      '¿Cuál es la diferencia entre armada y para armar?',
      `Cuestan lo mismo. Armada te llega lista. Para armar te llegan las ${d.piezas} piezas impresas a color (sin pintar) y la armas con la guía paso a paso; necesitas pegamento instantáneo.`,
    ],
    ['¿Va pintada?', 'No. Cada pieza se imprime en su color, por eso no se despinta.'],
    ['¿Cuánto tarda?', `La imprimimos en ${PREPARACION.paquitoy} días de trabajo y luego te la entregamos o la mandamos.`],
    [
      '¿Es frágil?',
      'Es una figura de colección: aguanta bien en un escritorio o repisa, pero no es un juguete para niños pequeños (tiene piezas chicas).',
    ],
  ];

  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>{f.nombre}</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · Colección Paqui-Toys</p>
          <h1 className="section__title">
            Paqui-Toy <span className="hl">{d.personaje}</span>
          </h1>
          <p className="tienda__lead">Figura de colección: {d.descripcion}, sobre una base con placa. Impresa en 3D a color, pieza por pieza.</p>
          <ul className="tienda__bullets">
            <li>{mxn(f.precio)} · armada o para armar, mismo precio</li>
            <li>Unos 15 cm de alto · {d.piezas} piezas a color, sin pintar</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#armar">
            Comprar la mía <Icon name="arrow" />
          </a>
        </div>
        <div className={d.render ? 'tienda__render' : undefined}>
          <img className="tienda__photo" src={`/tienda/${f.slug}-960.webp`} alt={d.alt} width={960} height={1200} />
          {d.render && <span>Render 3D</span>}
        </div>
      </section>

      <section id="armar" className="tienda__section" aria-labelledby="armar-title">
        <h2 id="armar-title" className="section__title">
          Pide tu <span className="hl">Paqui-Toy</span>
        </h2>
        <TiendaFigura id={d.id} guia={f.guia} />
      </section>

      <section className="tienda__section" aria-labelledby="faq-title">
        <h2 id="faq-title" className="section__title">
          Preguntas <span className="hl">frecuentes</span>
        </h2>
        <div className="faq">
          {preguntas.map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
        <p className="shop__hint">
          ¿Tienes impresora 3D?{' '}
          {d.archivo ? (
            <>
              Compra el archivo en <a href={`/#${f.slug}`}>nuestra biblioteca</a> ({d.archivo}).
            </>
          ) : (
            <>
              El archivo es <a href={`/#${f.slug}`}>gratis en nuestra biblioteca</a>.
            </>
          )}
        </p>
      </section>
    </main>
  );
}
