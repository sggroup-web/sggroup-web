import type { Metadata } from 'next';
import { TiendaClicker } from '@/components/tienda/TiendaClicker';
import { Icon } from '@/components/Icon';
import { PAQUETES, mxn } from '@/lib/tienda';
import { SITE, waLink } from '@/lib/site';
import './tienda.css';

const desde = Math.min(...PAQUETES.map((p) => p.precio));

export const metadata: Metadata = {
  title: 'Llaveros NFC clicker por paquete | Tienda Paquito life 3D',
  description: `Llaveros NFC clicker de WhatsApp, Instagram, Facebook, YouTube y Spotify. Paquetes desde ${mxn(desde)}, configurados con tus enlaces o listos para que tú los programes. Entrega en Toluca y Metepec o envío a todo México.`,
  alternates: { canonical: '/tienda' },
  openGraph: {
    title: 'Llaveros NFC clicker | Paquito life 3D',
    description: `Acerca el celular y abre tu WhatsApp, Instagram o Facebook. Paquetes desde ${mxn(desde)}.`,
    url: `${SITE.url}/tienda`,
    images: [{ url: '/tienda/clicker-coleccion-960.webp', width: 960, height: 1280, alt: 'Llaveros NFC clicker de colores' }],
  },
};

const PASOS_IPHONE = [
  'Descarga gratis la app «NFC Tools» de la App Store.',
  'Ábrela y toca «Escribir» → «Agregar un registro» → «URL / URI».',
  'Pega tu enlace (por ejemplo https://wa.me/527221234567) y toca «OK».',
  'Toca «Escribir» y acerca la parte de arriba del iPhone al frente del llavero hasta que vibre.',
];
const PASOS_ANDROID = [
  'Activa el NFC: Ajustes → Conexiones (o Dispositivos conectados) → NFC.',
  'Descarga gratis «NFC Tools» de Google Play.',
  'Toca «Escribir» → «Agregar un registro» → «URL / URI», pega tu enlace y toca «OK».',
  'Toca «Escribir» y acerca el centro de la parte trasera del celular al llavero.',
];
const ENLACES = [
  ['WhatsApp', 'https://wa.me/52 + tus 10 dígitos, todo junto. Ej.: https://wa.me/527221234567'],
  ['Instagram', 'https://instagram.com/tu_usuario'],
  ['Facebook', 'Abre tu página → Compartir → Copiar enlace'],
  ['YouTube', 'https://youtube.com/@tucanal'],
  ['Spotify', 'En tu perfil, canción o playlist: ··· → Compartir → Copiar enlace'],
];
const PREGUNTAS = [
  [
    '¿Qué celulares lo leen?',
    'Casi todos los Android con NFC y los iPhone XR o más nuevos con solo acercarlos. En iPhone 7, 8 y X se abre el lector NFC desde el Centro de control.',
  ],
  ['¿Necesita batería o internet?', 'El llavero no lleva batería. El celular que lo lee necesita internet para abrir el enlace.'],
  ['¿Puedo cambiar el enlace después?', 'Sí. Vuelve a escribir encima con NFC Tools siguiendo los mismos pasos.'],
  ['¿Puedo combinar diseños?', 'Sí, en cada paquete eliges cuántos quieres de cada red.'],
];

export default function TiendaPage() {
  return (
    <div className="tienda">
      <header className="tienda__top">
        <a href="/" className="tienda__brand" aria-label="Ir al inicio de Paquito life 3D">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        <a
          className="btn btn--ghost btn--sm"
          href={waLink('Hola, tengo una duda sobre los llaveros NFC clicker')}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Icon name="whatsapp" /> Dudas
        </a>
      </header>

      <main>
        <section className="tienda__hero">
          <div className="tienda__copy">
            <p className="eyebrow">Tienda · Diseño propio</p>
            <h1 className="section__title">
              Llaveros <span className="hl">NFC clicker</span>
            </h1>
            <p className="tienda__lead">
              Acercas el celular y se abre tu WhatsApp, Instagram, Facebook, YouTube o Spotify. Impresos en 3D por nosotros, con botón clicker al
              frente.
            </p>
            <ul className="tienda__bullets">
              <li>Paquetes desde {mxn(desde)}</li>
              <li>Configurados con tus enlaces, sin costo extra</li>
              <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
            </ul>
            <a className="btn btn--primary btn--lg" href="#armar">
              Armar mi paquete <Icon name="arrow" />
            </a>
          </div>
          <img
            className="tienda__photo"
            src="/tienda/clicker-coleccion-960.webp"
            alt="Cinco llaveros NFC clicker: WhatsApp, YouTube, Spotify, Instagram y Facebook"
            width={960}
            height={1280}
          />
        </section>

        <section id="armar" className="tienda__section" aria-labelledby="armar-title">
          <h2 id="armar-title" className="section__title">
            Arma tu <span className="hl">paquete</span>
          </h2>
          <TiendaClicker />
        </section>

        <section id="configurar" className="tienda__section" aria-labelledby="config-title">
          <h2 id="config-title" className="section__title">
            Cómo <span className="hl">configurar</span> tu llavero NFC
          </h2>
          <p className="tienda__lead">Solo si los pediste sin configurar o quieres cambiar el enlace. Toma un minuto y no se paga nada.</p>
          <div className="tnfc">
            <article className="tnfc__card">
              <h3>En iPhone</h3>
              <ol>
                {PASOS_IPHONE.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </article>
            <article className="tnfc__card">
              <h3>En Android</h3>
              <ol>
                {PASOS_ANDROID.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
            </article>
            <article className="tnfc__card">
              <h3>¿Qué enlace pongo?</h3>
              <dl>
                {ENLACES.map(([k, v]) => (
                  <div key={k}>
                    <dt>{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
              </dl>
              <p className="tnfc__tip">Pruébalo: acerca otro celular al llavero y debe abrirse tu enlace.</p>
            </article>
          </div>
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
        </section>
      </main>

      <footer className="tienda__foot">
        <a href="/">← Volver a Paquito life 3D</a>
        <span>
          ¿Más de 20 piezas o un diseño con tu logo?{' '}
          <a href={waLink('Hola, quiero cotizar llaveros NFC por mayoreo')} target="_blank" rel="noopener noreferrer">
            Cotiza por WhatsApp
          </a>
        </span>
      </footer>
    </div>
  );
}
