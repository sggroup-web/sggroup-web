import { Icon } from '@/components/Icon';
import { PRODUCTOS } from '@/lib/catalogo';
import { waLink } from '@/lib/site';
import './catalogo.css';

/** Ventajas reales de comprar en la tienda (todo esto ya funciona). */
export function Ventajas() {
  return (
    <ul className="ventajas">
      <li>
        <span aria-hidden="true">💳</span> Pago seguro con tarjeta
      </li>
      <li>
        <span aria-hidden="true">📍</span> Entrega gratis en Toluca y Metepec
      </li>
      <li>
        <span aria-hidden="true">🚚</span> Envío a todo México
      </li>
      <li>
        <span aria-hidden="true">🖨️</span> Hecho por nosotros
      </li>
    </ul>
  );
}

/** Tarjetas de los productos de la tienda + tarjeta para cotizar algo a la medida. */
export function Catalogo({ titulo: Tag = 'span' }: { titulo?: 'span' | 'h3' }) {
  return (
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
                loading="lazy"
              />
              {p.etiqueta && <span className="producto__tag">{p.etiqueta}</span>}
            </span>
            <span className="producto__body">
              <Tag className="producto__name">{p.nombre}</Tag>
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
            <img src="/brand/paquito.webp" alt="" width={311} height={420} className="producto__mascot" loading="lazy" />
            <Tag className="producto__name">¿No ves lo que buscas?</Tag>
            <span className="producto__text">Diseñamos e imprimimos tu idea: con tu logo, tu nombre o tus fotos. Cotiza sin compromiso.</span>
            <span className="btn btn--ghost btn--sm producto__cta">
              <Icon name="whatsapp" /> Cotizar por WhatsApp
            </span>
          </span>
        </a>
      </li>
    </ul>
  );
}
