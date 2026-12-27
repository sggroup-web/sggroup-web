import type { Metadata } from 'next';
import { Icon } from '@/components/Icon';
import { PRODUCTOS } from '@/lib/catalogo';
import { SITE, waLink } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Tienda | Paquito life 3D',
  description:
    'Productos impresos en 3D listos para comprar en línea: llaveros NFC y más. Pago con tarjeta, entrega en Toluca y Metepec o envío a todo México.',
  alternates: { canonical: '/tienda' },
  openGraph: {
    title: 'Tienda Paquito life 3D',
    description: 'Productos impresos en 3D listos para comprar en línea.',
    url: `${SITE.url}/tienda`,
    images: [{ url: '/tienda/clicker-coleccion-960.webp', width: 960, height: 1280, alt: 'Llaveros NFC clicker de colores' }],
  },
};

export default function Catalogo() {
  return (
    <main className="tienda__section">
      <p className="eyebrow">Tienda en línea</p>
      <h1 className="section__title">
        Compra tus piezas <span className="hl">impresas en 3D</span>
      </h1>
      <p className="tienda__lead">
        Pagas con tarjeta y te lo entregamos gratis en Toluca o Metepec, o te lo enviamos a todo México. Cada pieza la imprimimos nosotros.
      </p>

      <ul className="catalogo">
        {PRODUCTOS.map((p) => (
          <li key={p.slug}>
            <a className="producto" href={`/tienda/${p.slug}`}>
              <span className="producto__img">
                <img
                  src={`/tienda/${p.foto}-480.webp`}
                  srcSet={`/tienda/${p.foto}-480.webp 480w, /tienda/${p.foto}-960.webp 960w`}
                  sizes="(max-width: 640px) 92vw, 360px"
                  alt={p.alt}
                  width={480}
                  height={640}
                />
                {p.etiqueta && <span className="producto__tag">{p.etiqueta}</span>}
              </span>
              <span className="producto__body">
                <span className="producto__name">{p.nombre}</span>
                <span className="producto__text">{p.resumen}</span>
                <span className="producto__price">{p.precio}</span>
                <span className="btn btn--primary btn--sm producto__cta">
                  Ver y comprar <Icon name="arrow" />
                </span>
              </span>
            </a>
          </li>
        ))}
        <li>
          <a
            className="producto producto--custom"
            href={waLink('Hola, quiero cotizar una pieza personalizada')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="producto__body">
              <img src="/brand/paquito.webp" alt="" width={311} height={420} className="producto__mascot" />
              <span className="producto__name">¿No ves lo que buscas?</span>
              <span className="producto__text">Diseñamos e imprimimos tu idea: con tu logo, tu nombre o tus fotos. Cotiza sin compromiso.</span>
              <span className="btn btn--ghost btn--sm producto__cta">
                <Icon name="whatsapp" /> Cotizar por WhatsApp
              </span>
            </span>
          </a>
        </li>
      </ul>
    </main>
  );
}
