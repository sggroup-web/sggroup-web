'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { GUIDES, type Guide } from '@/lib/guides';
import { SITE, waLink } from '@/lib/site';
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
    if (GUIDES.some((g) => window.location.hash === `#${g.id}`)) window.history.replaceState(null, '', '/#material');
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
          <div className="guide">
            <img
              className="guide__img"
              src={guide.webp}
              alt={`${guide.title}: ${guide.summary}`}
              width={guide.width}
              height={guide.height}
              decoding="async"
            />
            <div className="guide__actions">
              <a className="btn btn--primary" href={guide.png} download={`paquito-${guide.id}.png`}>
                Descargar imagen
              </a>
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
            <details className="guide__text">
              <summary>Ver la guía en texto</summary>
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
              <p className="guide__note">Valores de referencia. Revisa siempre lo que indica tu carrete: cada marca cambia un poco.</p>
            </details>
          </div>
        </>
      )}
    </dialog>
  );
}
