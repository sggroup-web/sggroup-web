import { Icon } from './Icon';
import { waLink } from '@/lib/site';

const ROADMAP = [
  { label: 'Catálogo de modelos con fichas técnicas', state: 'dev' },
  { label: 'Visor 3D para girar el modelo antes de descargar', state: 'dev' },
  { label: 'Descargas gratuitas con cuenta de usuario', state: 'dev' },
  { label: 'Pagos con Mercado Pago y descarga protegida', state: 'ext' },
] as const;

export function StlTeaser() {
  return (
    <section id="stl" className="section stl" aria-labelledby="stl-title">
      <div className="stl__card extrude extrude--ink reveal">
        <div className="stl__copy">
          <span className="tag tag--yellow">Próximamente</span>
          <h2 id="stl-title" className="section__title">
            Biblioteca <span className="hl">STL</span> de Paquito.
          </h2>
          <p>
            Estamos preparando una tienda de archivos para imprimir en casa: modelos gratuitos y de pago, diseñados y probados
            en nuestra propia impresora. Todavía no está abierta.
          </p>
          <a
            className="btn btn--primary"
            href={waLink('Hola Paquito life 3D, avísenme cuando abra la biblioteca de archivos STL.')}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Icon name="whatsapp" />
            Avísame cuando abra
          </a>
        </div>

        <ul className="stl__roadmap" aria-label="Avance de la biblioteca STL">
          {ROADMAP.map((r) => (
            <li key={r.label}>
              <span className={`status ${r.state === 'dev' ? 'status--dev' : 'status--ext'}`}>
                {r.state === 'dev' ? 'En desarrollo' : 'Servicio externo'}
              </span>
              {r.label}
            </li>
          ))}
        </ul>

        <div className="stl__cube" aria-hidden="true">
          <div className="cube">
            <span className="cube__face cube__face--front" />
            <span className="cube__face cube__face--back" />
            <span className="cube__face cube__face--right" />
            <span className="cube__face cube__face--left" />
            <span className="cube__face cube__face--top" />
            <span className="cube__face cube__face--bottom" />
          </div>
        </div>
      </div>
    </section>
  );
}
