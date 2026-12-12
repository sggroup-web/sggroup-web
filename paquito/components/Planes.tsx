import { Icon } from './Icon';
import { FREE_FEATURES, FREE_QR_LIMIT, PLANS, formatMxn } from '@/lib/plans';
import { SITE } from '@/lib/site';
import { buildQrSvg } from '@/lib/qr';

// QR de prueba: lleva a una página de ejemplo con varios botones (código «demo», se edita en el admin).
const DEMO_URL = `${SITE.url}/t/demo`;
const DEMO_SVG = buildQrSvg(DEMO_URL, { margin: 1 });

/** Planes de QR dinámicos para clientes (suscripción mensual). */
export function Planes() {
  return (
    <section id="planes" className="section planes" aria-labelledby="planes-title">
      <div className="section__head reveal">
        <p className="eyebrow">Planes de QR</p>
        <h2 id="planes-title" className="section__title">
          Tus propios <span className="hl">QR editables</span>, cada mes
        </h2>
        <p className="planes__lead">
          Crea tus códigos QR desde tu cuenta, ponlos en tus productos, menús o empaques y cambia a dónde llevan cuando quieras, sin volver a
          imprimirlos.
        </p>
      </div>

      <div className="planes__free reveal">
        <div>
          <p className="planes__free-tag">Gratis</p>
          <h3 className="planes__free-title">Empieza con {FREE_QR_LIMIT} QR gratis</h3>
          <p className="planes__free-list">{FREE_FEATURES.join(' · ')}</p>
        </div>
        <a className="btn btn--primary" href="#mi-qr&plan=gratis">
          Crear mis QR gratis
          <Icon name="arrow" />
        </a>
      </div>

      <div className="planes__demo reveal">
        <div className="planes__demo-qr" role="img" aria-label="Código QR de prueba" dangerouslySetInnerHTML={{ __html: DEMO_SVG }} />
        <div>
          <p className="planes__free-tag">Pruébalo ahora</p>
          <h3 className="planes__free-title">Escanea este QR con tu celular</h3>
          <p className="planes__free-list">
            Así se ve un QR con varios botones: WhatsApp, Instagram, TikTok y más, con el diseño y colores que tú elijas.
          </p>
          <a className="btn btn--ghost planes__demo-open" href="/t/demo" target="_blank" rel="noopener">
            Ábrelo aquí
            <Icon name="arrow" />
          </a>
        </div>
      </div>

      <ul className="planes__grid">
        {PLANS.map((p) => (
          <li key={p.id} className={`plan-card extrude reveal${p.featured ? ' plan-card--featured' : ''}`}>
            {p.featured && <span className="plan-card__badge">Más elegido</span>}
            <h3 className="plan-card__name">{p.name}</h3>
            <p className="plan-card__pitch">{p.pitch}</p>
            <p className="plan-card__price">
              <strong>{formatMxn(p.price)}</strong> <span>MXN / mes</span>
            </p>
            <ul className="plan-card__features">
              {p.features.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
            <a className={`btn ${p.featured ? 'btn--primary' : 'btn--ghost'} btn--block`} href={`#mi-qr&plan=${p.id}`}>
              Elegir {p.name}
              <Icon name="arrow" />
            </a>
          </li>
        ))}
      </ul>

      <p className="planes__note reveal">
        Pago mensual con tarjeta o Mercado Pago. Cancela cuando quieras desde tu cuenta. ¿Ya tienes cuenta? <a href="#mi-qr&cuenta">Entra aquí</a>.
      </p>
    </section>
  );
}
