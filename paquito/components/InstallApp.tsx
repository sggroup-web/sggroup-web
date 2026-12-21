'use client';

import { useEffect, useRef, useState } from 'react';

/** Evento de Chrome/Edge/Android que permite mostrar el aviso de «Instalar app». */
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

// Se comparte entre los botones (hero y pie de página): el navegador lo manda una sola vez.
let saved: InstallEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    saved = e as InstallEvent;
    listeners.forEach((f) => f());
  });
  window.addEventListener('appinstalled', () => {
    saved = null;
    listeners.forEach((f) => f());
  });
}

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isStandalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** Botón «Instala la app»: abre el aviso del navegador o, si no hay (iPhone), muestra los pasos. */
export function InstallApp({ variant = 'pill' }: { variant?: 'pill' | 'link' }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [hidden, setHidden] = useState(false);
  const [ios, setIos] = useState(false);
  const [, force] = useState(0);

  useEffect(() => {
    setHidden(isStandalone());
    setIos(isIos());
    const f = () => force((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);

  if (hidden) return null;

  const click = async () => {
    if (saved) {
      const ev = saved;
      await ev.prompt();
      const { outcome } = await ev.userChoice;
      if (outcome === 'accepted') saved = null;
      return;
    }
    ref.current?.showModal();
  };

  return (
    <>
      <button type="button" className={variant === 'pill' ? 'install-app' : 'site-footer__link install-app--link'} onClick={click}>
        {variant === 'pill' && (
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <rect x="6" y="2.5" width="12" height="19" rx="3" />
            <path d="M12 7v7m-3-3 3 3 3-3M10 18.5h4" />
          </svg>
        )}
        Instala la app de Paquito
      </button>
      <dialog ref={ref} className="install-dlg" aria-labelledby="install-title" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <img src="/app/icon-192.png" alt="" width={72} height={72} />
        <h2 id="install-title">Instala la app de Paquito</h2>
        <p>Cotiza, calcula costos, lee las guías y baja archivos gratis desde un icono en tu pantalla. Es gratis y no ocupa espacio.</p>
        {ios ? (
          <ol>
            <li>
              Abre esta página en <strong>Safari</strong>.
            </li>
            <li>
              Toca el botón de compartir{' '}
              <svg className="install-dlg__share" viewBox="0 0 24 24" aria-label="compartir">
                <path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" />
              </svg>
              .
            </li>
            <li>
              Elige <strong>«Agregar a pantalla de inicio»</strong> y luego <strong>Agregar</strong>.
            </li>
          </ol>
        ) : (
          <ol>
            <li>
              Abre esta página en <strong>Chrome</strong> o <strong>Edge</strong>.
            </li>
            <li>
              Toca el menú <strong>⋮</strong> (arriba a la derecha).
            </li>
            <li>
              Elige <strong>«Instalar app»</strong> o <strong>«Agregar a pantalla principal»</strong>.
            </li>
          </ol>
        )}
        <div className="install-dlg__actions">
          <a className="btn btn--primary" href="/app">
            Abrir la app aquí
          </a>
          <button type="button" className="btn btn--ghost" onClick={() => ref.current?.close()}>
            Cerrar
          </button>
        </div>
      </dialog>
    </>
  );
}
