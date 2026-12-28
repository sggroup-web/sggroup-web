import type { Metadata } from 'next';
import { TiendaSpotify } from '@/components/tienda/TiendaSpotify';
import { Icon } from '@/components/Icon';
import { COLORES, PAQUETES_SPOTIFY, mxn } from '@/lib/tienda';
import { SITE } from '@/lib/site';

const desde = Math.min(...PAQUETES_SPOTIFY.map((p) => p.precio));

export const metadata: Metadata = {
  title: 'Llaveros Spotify con tu canción | Tienda Paquito life 3D',
  description: `Llaveros con el código de Spotify de tu canción favorita, en los colores que elijas. Se escanean con la app de Spotify. Paquetes desde ${mxn(desde)}.`,
  alternates: { canonical: '/tienda/llaveros-spotify' },
  openGraph: {
    title: 'Llaveros Spotify con tu canción | Paquito life 3D',
    description: `Escanéalo con Spotify y suena tu canción. Paquetes desde ${mxn(desde)}.`,
    url: `${SITE.url}/tienda/llaveros-spotify`,
    images: [{ url: '/tienda/spotify-llaveros-960.webp', width: 960, height: 1200, alt: 'Llaveros con código de Spotify en verde y negro' }],
  },
};

const PREGUNTAS = [
  ['¿Cómo se escanea?', 'Abre Spotify, toca la lupa (Buscar) y luego el ícono de la cámara. Apunta al llavero y se abre la canción.'],
  ['¿Lleva NFC?', 'No. El código está impreso en relieve y lo lee la cámara de Spotify. Por eso es más económico.'],
  ['¿Puedo poner un álbum o una playlist?', 'Sí. Pega el enlace de la canción, el álbum o la playlist que quieras.'],
  ['¿Puedo combinar colores?', `Sí. Cada llavero lleva el color de base y de ondas que elijas, entre ${COLORES.length} colores.`],
];

export default function SpotifyPage() {
  return (
    <main>
      <nav className="tienda__crumbs" aria-label="Ruta">
        <a href="/tienda">Tienda</a> <span aria-hidden="true">›</span> <span>Llaveros Spotify</span>
      </nav>
      <section className="tienda__hero">
        <div className="tienda__copy">
          <p className="eyebrow">Tienda · Regalo personalizado</p>
          <h1 className="section__title">
            Llaveros <span className="hl">Spotify</span> con tu canción
          </h1>
          <p className="tienda__lead">
            Tu canción favorita en un llavero: escanéalo con la app de Spotify y empieza a sonar. Tú eliges la canción y los colores de cada uno.
          </p>
          <ul className="tienda__bullets">
            <li>Desde {mxn(desde)} por 3 llaveros · lleva los que quieras</li>
            <li>{COLORES.length} colores para la base y las ondas</li>
            <li>Entrega gratis en Toluca y Metepec · Envío a todo México</li>
          </ul>
          <a className="btn btn--primary btn--lg" href="#armar">
            Armar mi paquete <Icon name="arrow" />
          </a>
        </div>
        <img
          className="tienda__photo"
          src="/tienda/spotify-llaveros-960.webp"
          alt="Cuatro llaveros con código de Spotify: base negra con ondas verdes y base verde con ondas negras"
          width={960}
          height={1200}
        />
      </section>

      <section id="armar" className="tienda__section" aria-labelledby="armar-title">
        <h2 id="armar-title" className="section__title">
          Arma tu <span className="hl">paquete</span>
        </h2>
        <TiendaSpotify />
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
  );
}
