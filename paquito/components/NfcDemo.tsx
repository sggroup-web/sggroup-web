'use client';

import { useState } from 'react';
import { Icon } from './Icon';
import { waLink } from '@/lib/site';

/** Demostración visual de cómo funciona una etiqueta NFC. No lee etiquetas reales. */
export function NfcDemo() {
  const [tapped, setTapped] = useState(false);

  return (
    <section id="nfc" className="section nfc" aria-labelledby="nfc-title">
      <div className="nfc__copy reveal">
        <p className="eyebrow">Tecnología NFC y QR</p>
        <h2 id="nfc-title" className="section__title">
          Acercan el teléfono y <span className="hl">ya te están siguiendo.</span>
        </h2>
        <p className="nfc__lead">
          Dentro de cada exhibidor colocamos un chip NFC. Tus clientes acercan el celular y se abre tu Instagram, tu menú,
          tu WhatsApp o tus reseñas de Google, sin descargar nada. Para teléfonos sin NFC, el mismo enlace va en un código QR.
        </p>

        <ul className="status-list" aria-label="Estado de las funciones NFC">
          <li>
            <span className="status status--ok">Disponible</span>
            Exhibidores con NFC y QR programados con tu enlace
          </li>
          <li>
            <span className="status status--dev">En desarrollo</span>
            Enlaces dinámicos: cambiar el destino desde tu panel sin reprogramar la etiqueta
          </li>
        </ul>

        <a
          className="btn btn--primary"
          href={waLink('Hola Paquito life 3D, quiero un exhibidor con NFC y QR para mi negocio.')}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="whatsapp" />
          Quiero uno para mi negocio
        </a>
      </div>

      {/* La animación de entrada va en un contenedor aparte: así el cambio de estado no borra la clase .is-visible. */}
      <div className="reveal">
      <div className={`nfc-demo${tapped ? ' is-tapped' : ''}`}>
        <span className="tag tag--yellow nfc-demo__label">Demostración visual</span>
        <div className="nfc-demo__stage" aria-hidden="true">
          <div className="nfc-demo__tag extrude">
            <Icon name="nfc" size={34} />
            <span>Acerca tu celular</span>
          </div>
          <span className="nfc-demo__wave" />
          <span className="nfc-demo__wave nfc-demo__wave--2" />
          <div className="nfc-demo__phone">
            <div className="nfc-demo__screen">
              <span className="nfc-demo__notch" />
              <div className="nfc-demo__idle">
                <Icon name="nfc" size={28} />
                <span>Listo para leer</span>
              </div>
              <div className="nfc-demo__result">
                <span className="nfc-demo__avatar">
                  <img src="/brand/paquito.webp" alt="" width={311} height={420} loading="lazy" />
                </span>
                <strong>@tu.negocio</strong>
                <span>Instagram</span>
                <span className="nfc-demo__follow">Seguir</span>
              </div>
            </div>
          </div>
        </div>
        <button type="button" className="btn btn--ink nfc-demo__btn" onClick={() => setTapped((v) => !v)} aria-pressed={tapped}>
          {tapped ? 'Alejar el teléfono' : 'Acercar el teléfono'}
        </button>
        <p className="sr-only" aria-live="polite">
          {tapped ? 'El teléfono leyó la etiqueta y abrió el perfil de Instagram del negocio.' : ''}
        </p>
      </div>
      </div>
    </section>
  );
}
