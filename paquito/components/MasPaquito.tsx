import { Icon } from './Icon';
import { workSrc, workSrcSet } from '@/lib/work';
import { GUIDES } from '@/lib/guides';

const SECCIONES = [
  {
    href: '/a-tu-medida',
    eyebrow: 'A tu medida',
    titulo: 'Lo diseñamos para ti',
    texto: 'Regalos con nombre, exhibidores para tu negocio, logos en relieve y trofeos. Te decimos cómo trabajamos y cotizas sin compromiso.',
    cta: 'Ver servicios y cotizar',
    img: { src: workSrc('esferas-gato', 480), srcSet: workSrcSet('esferas-gato') },
  },
  {
    href: '/nfc-qr',
    eyebrow: 'NFC y QR',
    titulo: 'Acercan el celular y te siguen',
    texto: 'Exhibidores y llaveros con NFC y QR que abren tu WhatsApp, Instagram o reseñas. QR editables desde $99 al mes.',
    cta: 'Conocer NFC y QR',
    img: { src: workSrc('barber-1930', 480), srcSet: workSrcSet('barber-1930') },
  },
  {
    href: '/material',
    eyebrow: 'Material de apoyo',
    titulo: 'Guías para imprimir mejor',
    texto: 'Guías gratis con temperaturas, retracción y trucos para que tus impresiones salgan bien a la primera.',
    cta: 'Ver las guías',
    img: { src: GUIDES[0].thumb.src, srcSet: undefined },
  },
];

/** En el inicio: acceso a las demás secciones, cada una con su propia página. */
export function MasPaquito() {
  return (
    <section id="mas" className="section mas" aria-labelledby="mas-title">
      <div className="section__head reveal">
        <p className="eyebrow">Más de Paquito life 3D</p>
        <h2 id="mas-title" className="section__title">
          ¿Buscas algo <span className="hl">especial</span>?
        </h2>
      </div>
      <ul className="mas__grid">
        {SECCIONES.map((s) => (
          <li key={s.href} className="reveal">
            <a className="mas__card" href={s.href}>
              <img src={s.img.src} srcSet={s.img.srcSet} sizes="(max-width: 640px) 92vw, 380px" alt="" loading="lazy" decoding="async" />
              <span className="mas__body">
                <span className="mas__eyebrow">{s.eyebrow}</span>
                <h3>{s.titulo}</h3>
                <span className="mas__text">{s.texto}</span>
                <span className="mas__cta">
                  {s.cta} <Icon name="arrow" size={18} />
                </span>
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
