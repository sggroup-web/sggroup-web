import { Icon } from './Icon';
import { SOCIALS } from '@/lib/site';

const COPY: Record<(typeof SOCIALS)[number]['id'], string> = {
  instagram: 'Piezas terminadas y pedidos especiales.',
  tiktok: 'La impresora trabajando, capa por capa.',
  facebook: 'Novedades, promociones y temporada.',
};

export function Social() {
  return (
    <section id="redes" className="section social" aria-labelledby="redes-title">
      <div className="section__head reveal">
        <p className="eyebrow">Síguenos</p>
        <h2 id="redes-title" className="section__title">
          Mira cómo se imprime <span className="hl">en tiempo real.</span>
        </h2>
      </div>
      <ul className="social__grid">
        {SOCIALS.map((s, i) => (
          <li key={s.id} className="reveal" style={{ '--d': `${i * 80}ms` } as React.CSSProperties}>
            <a className={`social-card social-card--${s.id} extrude`} href={s.href} target="_blank" rel="noopener noreferrer">
              <Icon name={s.id} size={34} />
              <span className="social-card__net">{s.label}</span>
              <strong>{s.handle}</strong>
              <span className="social-card__copy">{COPY[s.id]}</span>
              <span className="social-card__go" aria-hidden="true">
                <Icon name="arrow" size={20} />
              </span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}
