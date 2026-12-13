import { Icon } from './Icon';
import { FREE_FEATURES, FREE_QR_LIMIT } from '@/lib/plans';
import { PlanGrid } from './PlanGrid';
import { SITE } from '@/lib/site';
import { buildQrSvg } from '@/lib/qr';

// QR de prueba: lleva a una página de ejemplo con varios botones (código «demo», se edita en el admin).
const DEMO_URL = `${SITE.url}/t/demo`;
const DEMO_SVG = buildQrSvg(DEMO_URL, { margin: 1 });

/** Planes de QR dinámicos para clientes (pago mensual o anual). */
export function Planes() {
  return (
    <section id="planes" className="section planes" aria-labelledby="planes-title">
      <div className="section__head reveal">
        <p className="eyebrow">Planes de QR</p>
        <h2 id="planes-title" className="section__title">
          Tus propios <span className="hl">QR editables</span>, desde $99 al mes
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

      <PlanGrid />

      <p className="planes__note reveal">
        Paga cada mes o una vez al año con tarjeta. El descuento del primer mes es para cuentas que nunca han tenido un plan y pagan con tarjeta.
        Cancela cuando quieras desde tu cuenta. ¿Ya tienes cuenta? <a href="#mi-qr&cuenta">Entra aquí</a>.
      </p>
    </section>
  );
}
