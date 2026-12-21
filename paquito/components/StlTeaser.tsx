import { Icon } from './Icon';
import { waLink } from '@/lib/site';
import { LIBRARY, LIBRARY_SORTED } from '@/lib/library';

const ROADMAP = [
  { label: 'Modelos gratis para descargar', state: 'ok' },
  { label: 'Diseños propios de Paquito', state: 'ok' },
  { label: 'Más modelos en camino', state: 'dev' },
  { label: 'Modelos de pago con Mercado Pago', state: 'ext' },
] as const;

const STATUS = { ok: 'Disponible', dev: 'En desarrollo', ext: 'Servicio externo' } as const;

/** Biblioteca STL: cada modelo se abre en una ventana con su propio enlace (ej. #benchy). */
export function StlTeaser() {
  return (
    <section id="stl" className="section stl" aria-labelledby="stl-title">
      <div className="stl__card extrude extrude--ink reveal">
        <div className="stl__copy">
          <span className="tag tag--yellow">¡Ya abrió!</span>
          <h2 id="stl-title" className="section__title">
            Biblioteca <span className="hl">STL</span> de Paquito.
          </h2>
          <p>
            Archivos para imprimir en casa, con el material recomendado y cómo imprimirlos. Ya puedes bajar gratis un clásico y nuestros propios
            diseños; poco a poco subiremos más.
          </p>
          <div className="stl__ctas">
            <a className="btn btn--primary btn--lg stl__enter" href="#biblioteca">
              Entrar a la biblioteca
              <span className="stl__enter-count">{LIBRARY.length} modelos gratis →</span>
            </a>
            <a
              className="stl__notify"
              href={waLink('Hola Paquito life 3D, avísenme cuando suban nuevos modelos a la biblioteca STL.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="whatsapp" />
              Avísame de nuevos modelos
            </a>
          </div>
          <ul className="stl__roadmap" aria-label="Avance de la biblioteca STL">
            {ROADMAP.map((r) => (
              <li key={r.label}>
                <span className={`status status--${r.state}`}>{STATUS[r.state]}</span>
                {r.label}
              </li>
            ))}
          </ul>
        </div>

        <div className="stl__models">
          {LIBRARY_SORTED.slice(0, 2).map((m) => (
            <a key={m.id} className="stl-model" href={`#${m.id}`}>
              <span className="stl-model__price">{m.price}</span>
              <img src={m.thumb} alt="" width={480} height={414} loading="lazy" decoding="async" />
              <span className="stl-model__text">
                <strong>{m.title}</strong>
                <span>{m.tagline}</span>
                <span className="stl-model__cta">Ver y descargar →</span>
              </span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
