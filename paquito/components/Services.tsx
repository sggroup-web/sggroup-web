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
    text: 'Una biblioteca de modelos para imprimir en casa. Ya puedes descargar el primero gratis.',
    photo: null,
    cta: { label: 'Ver biblioteca', href: '#biblioteca' },
  },
] as const;

const STEPS = [
  { title: 'Cuéntanos tu idea', text: 'Por WhatsApp: una foto, un boceto, tu logo o solo la idea.' },
  { title: 'Diseñamos contigo', text: 'Te mostramos una vista previa en 3D antes de imprimir.' },
  { title: 'Imprimimos', text: 'En multicolor, capa por capa, con acabado a mano.' },
  { title: 'La recibes', text: 'Entrega o envío; si lleva NFC o QR, ya va configurada.' },
];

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
                {s.photo === null && <span className="tag tag--yellow">¡Gratis el primero!</span>}
              </div>
              <div className="service-card__body">
                <span className="service-card__n" aria-hidden="true">
                  {s.n}
                </span>
                <h3>{s.title}</h3>
                <p>{s.text}</p>
                <a className="link-arrow" href={s.cta.href} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
                  {s.cta.label}
                  <Icon name="arrow" size={18} />
                </a>
              </div>
            </li>
          );
        })}
      </ol>
      <p className="swipe-hint" aria-hidden="true">
        Desliza para ver más →
      </p>

      <div id="proceso" className="howto reveal" aria-labelledby="proceso-title">
        <h3 id="proceso-title" className="howto__title">
          Cómo funciona: <span>de la idea a tus manos</span>
        </h3>
        <ol className="howto__steps">
          {STEPS.map((st, i) => (
            <li key={st.title}>
              <span className="howto__n" aria-hidden="true">
                {i + 1}
              </span>
              <div>
                <strong>{st.title}</strong>
                <p>{st.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
