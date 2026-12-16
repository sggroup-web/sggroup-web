'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LIBRARY, type LibraryModel } from '@/lib/library';
import { SITE, waLink } from '@/lib/site';
import './hub.css';

/** Abre un modelo de la biblioteca STL cuando el enlace trae su #id (ej. paquitolife3d.com.mx/#benchy). */
export function LibraryDialog() {
  const ref = useRef<HTMLDialogElement>(null);
  const [model, setModel] = useState<LibraryModel | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const check = () => setModel(LIBRARY.find((m) => window.location.hash === `#${m.id}`) ?? null);
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (model && !d.open) d.showModal();
    if (!model && d.open) d.close();
    if (model) {
      d.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
    } else if (!d.ownerDocument.querySelector('dialog[open]')) {
      document.documentElement.style.overflow = '';
    }
  }, [model]);

  const close = useCallback(() => {
    setModel(null);
    setCopied(false);
    if (LIBRARY.some((m) => window.location.hash === `#${m.id}`)) window.history.replaceState(null, '', '/#stl');
  }, []);

  const link = model ? `${SITE.url}/#${model.id}` : '';
  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <dialog ref={ref} className="hub" aria-labelledby="lib-title" onClose={() => model && close()}>
      {model && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span id="lib-title" className="hub__title">
              Biblioteca STL
            </span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>
          <div className="lib">
            <div className="lib__hero">
              <span className="lib__price">{model.price}</span>
              <img src={model.image} alt={`Modelo 3D: ${model.title}`} width={model.imageWidth} height={model.imageHeight} />
            </div>
            <h2 className="lib__name">{model.title}</h2>
            <ul className="lib__specs" aria-label="Datos del modelo">
              {model.specs.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>

            <div className="lib__files">
              {model.files.map((f) => (
                <a key={f.href} className="lib-file" href={f.href} download={f.download}>
                  <span className="lib-file__ext">{f.download.split('.').pop()?.toUpperCase()}</span>
                  <span className="lib-file__text">
                    <strong>
                      {f.label} <small>· {f.size}</small>
                    </strong>
                    <span>{f.hint}</span>
                  </span>
                </a>
              ))}
            </div>

            {model.steps && (
              <section className="lib-steps" aria-labelledby="lib-steps-title">
                <h3 id="lib-steps-title">Cómo imprimirlo</h3>
                <ol>
                  {model.steps.map((st) => (
                    <li key={st.title}>
                      <strong>{st.title}</strong>
                      <span>{st.text}</span>
                    </li>
                  ))}
                </ol>
                {model.stepsNote && <p>{model.stepsNote}</p>}
              </section>
            )}

            {model.guide && (
              <a className="lib-guide" href={model.guide.href} download={model.guide.download}>
                <img src={model.guide.cover} alt="" width={816} height={1056} loading="lazy" decoding="async" />
                <span className="lib-file__text">
                  <span className="lib-guide__tag">Incluye guía gratis</span>
                  <strong>
                    {model.guide.title} <small>· {model.guide.size}</small>
                  </strong>
                  <span>{model.guide.text}</span>
                  <span className="lib-guide__cta">Descargar guía →</span>
                </span>
              </a>
            )}

            <p className="lib__summary">{model.summary}</p>

            <div className="guide__actions">
              {model.guide?.view && (
                <a className="btn btn--ghost" href={model.guide.view}>
                  Leer la guía aquí, sin descargar
                </a>
              )}
              <button type="button" className="btn btn--ghost" onClick={copy}>
                {copied ? '¡Enlace copiado!' : 'Copiar enlace para compartir'}
              </button>
              <a
                className="btn btn--ghost"
                href={waLink(`Hola ${SITE.name}, vi el modelo ${model.title} en la biblioteca y quiero que me lo impriman.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                ¿Sin impresora? Te lo imprimimos
              </a>
            </div>
            <p className="guide__note">{model.credit}</p>
          </div>
        </>
      )}
    </dialog>
  );
}
