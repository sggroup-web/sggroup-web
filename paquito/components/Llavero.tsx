import { Icon } from './Icon';
import { SITE } from '@/lib/site';
import { SELF_SERVICE_PATH } from '@/lib/links';
import { buildQrSvg } from '@/lib/qr';

const STEPS = [
  { title: 'Escribe tu código y PIN', text: 'Vienen en la tarjetita que acompaña tu llavero.' },
  { title: 'Elige a dónde lleva', text: 'Tu WhatsApp, Instagram, TikTok, Facebook o cualquier enlace.' },
  { title: 'Cámbialo cuando quieras', text: 'El llavero sigue igual: solo cambia a dónde lleva.' },
];

/** Sección para quien ya compró un llavero QR/NFC: lo manda directo a configurarlo. */
export function Llavero() {
  // QR real (se genera al compilar): al escanearlo abre la página para configurar el llavero.
  const qr = buildQrSvg(`${SITE.url}${SELF_SERVICE_PATH}`, { margin: 0, background: false });

  return (
    <section id="llavero" className="section llavero" aria-labelledby="llavero-title">
      <div className="llavero__card extrude reveal">
        <div className="llavero__copy">
          <p className="eyebrow">Llaveros QR y NFC</p>
          <h2 id="llavero-title" className="section__title">
            ¿Ya tienes tu <span className="hl">llavero QR</span>?
          </h2>
          <p>Configúralo tú mismo en un minuto, desde tu celular y sin descargar nada.</p>
          <ol className="llavero__steps">
            {STEPS.map((s) => (
              <li key={s.title}>
                <strong>{s.title}</strong>
                <span>{s.text}</span>
              </li>
            ))}
          </ol>
          <a className="btn btn--primary btn--lg" href={SELF_SERVICE_PATH}>
            Configura tu llavero QR
            <Icon name="arrow" />
          </a>
        </div>

        <a className="llavero__tag" href={SELF_SERVICE_PATH} aria-label="Configura tu llavero QR">
          <span className="llavero__ring" aria-hidden="true" />
          <span className="llavero__qr" dangerouslySetInnerHTML={{ __html: qr }} />
          <span className="llavero__brand">Paquito life 3D</span>
          <span className="llavero__nfc">
            <Icon name="nfc" size={18} /> NFC
          </span>
        </a>
      </div>
    </section>
  );
}
