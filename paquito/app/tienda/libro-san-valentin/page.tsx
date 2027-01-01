import type { Metadata } from 'next';
import { TiendaFigura } from '@/components/tienda/TiendaFigura';
import { Visor3D } from '@/components/Visor3D';
import { Icon } from '@/components/Icon';
import { PREPARACION, figura, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const F = figura('libro-sv')!;
const G = figura('libro-sv-grande')!;
const ALT =
  'Render 3D del Libro de San Valentín abierto: página «Capítulo 1, Tú y yo» con los nombres y página con botones de carta, beso, flor, anillo, corazón y el sello NFC';

export const metadata: Metadata = {
  title: 'Libro de San Valentín personalizado, impreso en 3D | Tienda Paquito life 3D',
  description: `Libro con sus nombres, botones que suenan, sello NFC con su canción o video y carta secreta. Te llega armado: chico ${mxn(F.precio)}, grande con su foto ${mxn(G.precio)}.`,
  alternates: { canonical: `/tienda/${F.slug}` },
  openGraph: {
    title: 'Libro de San Valentín | Paquito life 3D',
    description: `Personalizado con sus nombres. Chico ${mxn(F.precio)}, grande con su foto ${mxn(G.precio)}.`,
    url: `${SITE.url}/tienda/${F.slug}`,
    images: [{ url: `/tienda/${F.slug}-960.webp`, width: 960, height: 1200, alt: 'Render 3D del Libro de San Valentín cerrado' }],
  },
};

const PREGUNTAS = [
  ['¿Cuánto mide?', 'Cerrado, el chico mide unos 15 × 12 cm y el grande unos 23 × 18 cm. Abiertos quedan como un libro de verdad sobre la mesa.'],
  [
    '¿Qué hacen los botones?',
    'Son recuerdos: la carta, el beso, la flor, el sí y el corazón. El grande suma «Te amo» y el candado. Llevan un interruptor tipo teclado: al presionarlos hacen clic y suben solos.',
  ],
  [
    '¿Cómo va la foto en el grande?',
    'Lleva un marco dorado para una foto impresa de 5 × 7 cm, que pones tú. El marco se desliza para abrirlo, sin pegamento ni tornillos, así que puedes cambiarla cuando quieras.',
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
            Un libro que se abre con sus nombres, recuerdos que suenan al presionarlos, un sello NFC con su canción o video y un hueco secreto para tu
            carta.
          </p>
          <ul className="tienda__bullets">
            <li>
              Chico (15 × 12 cm), 5 botones: <strong>{mxn(F.precio)}</strong>
            </li>
            <li>
              Grande (23 × 18 cm), 7 botones y marco para su foto: <strong>{mxn(G.precio)}</strong>
            </li>
            <li>Con sus nombres y te llega armado</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México, gratis en compras desde {mxn(F.envioGratisDesde!)}</li>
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
          nota="Render 3D del libro chico armado. Los nombres de ejemplo se cambian por los tuyos."
        />
      </section>

      <section className="tienda__section" aria-labelledby="grande-title">
        <h2 id="grande-title" className="section__title">
          Versión <span className="hl">grande</span>, con su foto
        </h2>
        <p className="tienda__lead">
          Mide 23 cm de alto. Lleva un marco dorado para una foto de 5 × 7 cm al centro y dos botones más: «Te amo» y el candado.
        </p>
        <Visor3D
          src="/modelos/libro-san-valentin-grande.glb"
          poster="/modelos/libro-san-valentin-grande.webp"
          alt="Render 3D del Libro de San Valentín grande abierto: página «Nuestros recuerdos» con marco dorado para foto, sello NFC y botones de carta, beso, rosa, anillo, Te amo, candado y corazón"
          width={960}
          height={720}
          nota="Render 3D del libro grande armado. La foto la pones tú."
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
          ¿Tienes impresora 3D? Compra el archivo en <a href="/#libro-san-valentin">nuestra biblioteca</a> (US$25, trae los dos tamaños). También
          viene en el <a href="/#pack-san-valentin">Pack de San Valentín</a> (US$30, con todos los archivos).
        </p>
      </section>
    </main>
  );
}
