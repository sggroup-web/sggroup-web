'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GUIDES, type Guide } from '@/lib/guides';
import { SITE, SOCIALS, waLink } from '@/lib/site';
import { Icon } from '@/components/Icon';
import './hub.css';

/** Abre una guía del material de apoyo cuando el enlace trae su #id (ej. paquitolife3d.com.mx/#filamentos). */
export function GuideDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [guide, setGuide] = useState<Guide | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const check = () => setGuide(GUIDES.find((g) => window.location.hash === `#${g.id}`) ?? null);
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (guide && !d.open) d.showModal();
    if (!guide && d.open) d.close();
    if (guide) {
      d.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
    } else if (!d.ownerDocument.querySelector('dialog[open]')) {
      document.documentElement.style.overflow = '';
    }
  }, [guide]);

  const close = useCallback(() => {
    setGuide(null);
    setCopied(false);
    if (GUIDES.some((g) => window.location.hash === `#${g.id}`)) window.history.replaceState(null, '', `${window.location.pathname}#material`);
  }, []);

  const link = guide ? `${SITE.url}/#${guide.id}` : '';
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <dialog ref={ref} className="hub" aria-labelledby="guide-title" onClose={() => guide && close()}>
      {guide && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span id="guide-title" className="hub__title">
              {guide.title}
            </span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>
          <div className={guide.picks?.length ? 'guide guide--pick' : 'guide'}>
            {guide.pages.map((pg, i) => (
              <img
                key={pg.src}
                className="guide__img"
                src={pg.src}
                alt={guide.pages.length > 1 ? `${guide.title}, hoja ${i + 1} de ${guide.pages.length}` : `${guide.title}: ${guide.summary}`}
                width={pg.width}
                height={pg.height}
                loading={i === 0 ? 'eager' : 'lazy'}
                decoding="async"
              />
            ))}
            <div className="guide__side">
              {guide.picks?.length ? (
                <div className={`guide-picks${guide.picks.length > 1 ? ' guide-picks--multi' : ''}${guide.picksLast ? ' guide-picks--last' : ''}`}>
                  {guide.picks.map((pk, i) => (
                    <aside key={pk.href} className="guide-pick" aria-labelledby={`guide-pick-${i}`}>
                      <span className="guide-pick__label">★ {pk.label}</span>
                      <img src={pk.image.src} alt={pk.name} width={pk.image.width} height={pk.image.height} />
                      <h3 id={`guide-pick-${i}`}>{pk.name}</h3>
                      <p>{pk.text}</p>
                      <ul>
                        {pk.points.map((pt) => (
                          <li key={pt}>{pt}</li>
                        ))}
                      </ul>
                      <a className="btn btn--primary guide-pick__cta" href={pk.href} target="_blank" rel="noopener noreferrer sponsored">
                        {pk.cta} →
                      </a>
                      <small>Revisa el precio actual en Mercado Libre antes de comprar.</small>
                    </aside>
                  ))}
                </div>
              ) : null}
              <div className="guide__actions">
                <a className="btn btn--primary" href={guide.download.href} download={guide.download.filename}>
                  {guide.download.label}
                </a>
                {guide.related && (
                  <a className="btn btn--ink" href={guide.related.href}>
                    {guide.related.label}
                  </a>
                )}
                <button type="button" className="btn btn--ghost" onClick={copy}>
                  {copied ? '¡Enlace copiado!' : 'Copiar enlace'}
                </button>
                <a
                  className="btn btn--ghost"
                  href={waLink(`Hola ${SITE.name}, vi la ${guide.title.toLowerCase()} y quiero cotizar una pieza.`)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Que me la impriman (cotizar)
                </a>
              </div>
              <section className="lib__social guide__social" aria-labelledby="guide-social-title">
                <h3 id="guide-social-title">Sígueme para más guías y archivos gratis</h3>
                <p>Subo tips de impresión 3D y diseños nuevos en mis redes.</p>
                <div>
                  {SOCIALS.map((so) => (
                    <a key={so.id} className={`lib__soc lib__soc--${so.id}`} href={so.href} target="_blank" rel="noopener noreferrer">
                      <Icon name={so.id} />
                      <span>
                        <strong>{so.label}</strong>
                        <small>{so.handle}</small>
                      </span>
                    </a>
                  ))}
                </div>
              </section>
              <details className="guide__text">
                <summary>Ver la guía en texto</summary>
                {guide.rows && (
                  <dl>
                    {guide.rows.map((r) => (
                      <div key={r.name}>
                        <dt>
                          {r.name} <span>· {r.use}</span>
                        </dt>
                        <dd>{r.data}</dd>
                        <dd>{r.note}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {guide.sections?.map((sec) => (
                  <div key={sec.title} className="guide__sec">
                    <h3>{sec.title}</h3>
                    <ul>
                      {sec.items.map((it) => (
                        <li key={it}>{it}</li>
                      ))}
                    </ul>
                  </div>
                ))}
                {guide.note && <p className="guide__note">{guide.note}</p>}
              </details>
            </div>
          </div>
        </>
      )}
    </dialog>
  );
}
