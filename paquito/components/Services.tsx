import { Icon } from './Icon';
import { waLink } from '@/lib/site';
import { workSrc } from '@/lib/work';

const SERVICES = [
  {
    n: '01',
    title: 'Regalos personalizados',
    text: 'Esferas navideñas con nombre, llaveros con la onda de tu canción y detalles únicos para fechas especiales.',
    photo: 'esferas-gato',
    cta: { label: 'Cotizar regalo', href: waLink('Hola Paquito life 3D, quiero cotizar un regalo personalizado.') },
  },
  {
    n: '02',
    title: 'Para tu negocio',
    text: 'Exhibidores de mostrador con QR y NFC, logos en relieve y señalética para que te encuentren en redes.',
    photo: 'barber-1930',
    cta: { label: 'Cotizar exhibidor', href: waLink('Hola Paquito life 3D, quiero cotizar un exhibidor para mi negocio.') },
  },
  {
    n: '03',
    title: 'Trofeos y reconocimientos',
    text: 'Piezas con tu logo o iniciales, frases grabadas y acabados en dorado, plata o el color que necesites.',
    photo: 'trofeo-corona',
    cta: { label: 'Cotizar trofeo', href: waLink('Hola Paquito life 3D, quiero cotizar un trofeo o reconocimiento.') },
  },
  {
    n: '04',
    title: 'Archivos STL',
    text: 'Una biblioteca de modelos diseñados por Paquito para imprimir en casa, gratis y de pago.',
    photo: null,
    cta: { label: 'Ver avance', href: '#stl' },
    soon: true,
  },
] as const;

export function Services() {
  return (
    <section id="servicios" className="section services" aria-labelledby="servicios-title">
      <div className="section__head reveal">
        <p className="eyebrow">Qué hacemos</p>
        <h2 id="servicios-title" className="section__title">
          Cuatro formas de darle <span className="hl">volumen</span> a una idea.
        </h2>
      </div>

      <ol className="services__grid">
        {SERVICES.map((s, i) => {
          const external = s.cta.href.startsWith('http');
          return (
            <li key={s.n} className="service-card extrude reveal" style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
              <div className="service-card__media">
                {s.photo ? (
                  <img src={workSrc(s.photo, 480)} alt="" loading="lazy" decoding="async" width={480} height={360} />
                ) : (
                  <div className="service-card__stl" aria-hidden="true">
                    <span>.STL</span>
                  </div>
                )}
                {'soon' in s && s.soon && <span className="tag tag--yellow">Próximamente</span>}
              </div>
              <div className="service-card__body">
                <span className="service-card__n" aria-hidden="true">
                  {s.n}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <a
                  className="link-arrow"
                  href={s.cta.href}
                  {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
                >
                  {s.cta.label}
                  <Icon name="arrow" size={18} />
                </a>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
