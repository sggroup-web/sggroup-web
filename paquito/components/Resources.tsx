import { GUIDES } from '@/lib/guides';

/** Material de apoyo: guías gratis (cada una se abre en una ventana con su propio enlace, ej. #filamentos). */
export function Resources() {
  return (
    <section id="material" className="section resources" aria-labelledby="resources-title">
      <p className="eyebrow">Material de apoyo</p>
      <h2 id="resources-title" className="section__title">
        Guías gratis para <span className="hl">imprimir mejor</span>
      </h2>
      <div className="resources__grid">
        {GUIDES.map((g) => (
          <a key={g.id} className="resource-card reveal" href={`#${g.id}`}>
            <img src={g.thumb.src} alt="" width={g.thumb.width} height={g.thumb.height} loading="lazy" decoding="async" />
            <span className="resource-card__text">
              <strong>{g.title}</strong>
              <span>{g.summary}</span>
              <span className="resource-card__cta">Ver la guía →</span>
            </span>
          </a>
        ))}
      </div>
    </section>
  );
}
