'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { WA_DEFAULT } from '@/lib/site';
import { MyQrApp } from '@/components/selfservice/MyQrApp';
import { AccountApp } from '@/components/account/AccountApp';
import { savePendingKeychain, type KeychainCreds } from '@/components/account/KeychainPanel';
import './myqr.css';
import './account.css';
import './hub.css';

type Tab = 'llavero' | 'cuenta';
type Opening = {
  tab: Tab | null;
  code: string;
  isNew: boolean;
  plan: string | null;
  period: string | null;
  paid: boolean;
  recovery: boolean;
};

const HASH = '#mi-qr';

/**
 * Lee cómo se abrió el panel:
 *  - #mi-qr, #mi-qr&plan=negocio, #mi-qr&cuenta  (botones de la página)
 *  - ?c=código&nuevo=1, ?qr=1                      (QR y tarjetitas impresas)
 *  - ?plan=, ?pago=1, ?cuenta=1                     (regreso del pago, correos de la cuenta)
 *  - #access_token=…&type=recovery                  (enlace de "olvidé mi contraseña")
 */
function readOpening(): Opening | null {
  const q = new URLSearchParams(window.location.search);
  const rawHash = window.location.hash;
  const h = new URLSearchParams(rawHash.startsWith(HASH) ? rawHash.slice(HASH.length + 1) : rawHash.slice(1));
  const fromAuth = h.has('access_token') || h.has('error_description') || (q.has('code') && q.has('cuenta'));
  const code = (q.get('c') ?? '').toLowerCase();
  const plan = h.get('plan') ?? q.get('plan');
  const period = h.get('periodo') ?? q.get('periodo');
  const paid = q.has('pago');
  const recovery = h.get('type') === 'recovery';
  const wantsAccount = h.has('cuenta') || q.has('cuenta') || !!plan || paid || fromAuth;

  const opened = rawHash.startsWith(HASH) || q.has('qr') || !!code || wantsAccount;
  if (!opened) return null;
  return {
    tab: code || q.has('nuevo') ? 'llavero' : wantsAccount ? 'cuenta' : null,
    code,
    isNew: q.has('nuevo'),
    plan,
    period,
    paid,
    recovery,
  };
}

export function QrHub() {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opening, setOpening] = useState<Opening | null>(null);
  const [tab, setTab] = useState<Tab>('llavero');
  // Cambia cada vez que se abre, para empezar limpio (p. ej. si eligen otro plan).
  const [openKey, setOpenKey] = useState(0);
  // Pasar de una pestaña a la otra con un llavero: «Agregarlo a mi cuenta» y «Cambiar a dónde lleva».
  const [keyCreds, setKeyCreds] = useState<KeychainCreds | null>(null);
  const addToAccount = useCallback((c: KeychainCreds) => {
    savePendingKeychain(c);
    setOpenKey((k) => k + 1);
    setTab('cuenta');
  }, []);
  const editKeychain = useCallback((c: KeychainCreds) => {
    setKeyCreds(c);
    setOpenKey((k) => k + 1);
    setTab('llavero');
  }, []);

  const open = useCallback(async (o: Opening) => {
    // Si viene de un correo de la cuenta, esperamos a que Supabase lea la sesión del enlace
    // antes de limpiar la dirección (si no, se perdería).
    const supabase = getBrowserSupabase();
    const session = supabase ? (await supabase.auth.getSession()).data.session : null;
    window.history.replaceState(null, '', `${window.location.pathname}${HASH}`);
    setTab(o.tab ?? (session ? 'cuenta' : 'llavero'));
    setKeyCreds(null);
    setOpening(o);
    setOpenKey((k) => k + 1);
  }, []);

  const close = useCallback(() => {
    setOpening(null);
    if (window.location.hash.startsWith(HASH)) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  // Al cargar la página y cuando cambian el #: botones "Mi QR", "Elegir plan", botón Atrás.
  useEffect(() => {
    const check = () => {
      // Aviso de privacidad / Términos se abren encima: el panel se queda como está.
      if (/^#(privacidad|terminos)$/.test(window.location.hash)) return;
      // Regresar de ellos (botón Atrás) a #mi-qr no debe reiniciar lo que el cliente iba escribiendo.
      if (dialogRef.current?.open && window.location.hash === HASH && !window.location.search) return;
      const o = readOpening();
      if (o) open(o);
      else setOpening(null);
    };
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, [open]);

  // Mostrar/ocultar como ventana encima de la página (Esc cierra, el fondo no se mueve).
  useEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    if (opening && !d.open) d.showModal();
    if (!opening && d.open) d.close();
    document.documentElement.style.overflow = opening ? 'hidden' : '';
  }, [opening]);

  return (
    <dialog ref={dialogRef} className="hub myqr account" aria-labelledby="hub-title" onClose={() => opening && close()}>
      {opening && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span id="hub-title" className="hub__title">
              Mi QR
            </span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>

          <div className="hub__tabs" role="tablist" aria-label="¿Qué quieres hacer?">
            <button type="button" role="tab" className="hub__tab" aria-selected={tab === 'llavero'} onClick={() => setTab('llavero')}>
              Tengo un llavero
            </button>
            <button type="button" role="tab" className="hub__tab" aria-selected={tab === 'cuenta'} onClick={() => setTab('cuenta')}>
              Mi cuenta y planes
            </button>
          </div>

          <div role="tabpanel">
            {tab === 'llavero' ? (
              <MyQrApp
                key={`l${openKey}`}
                code={keyCreds?.code ?? opening.code}
                isNew={opening.isNew}
                creds={keyCreds}
                onAddToAccount={addToAccount}
                onOpenAccount={() => setTab('cuenta')}
              />
            ) : (
              <AccountApp
                key={`c${openKey}`}
                plan={opening.plan}
                period={opening.period}
                paid={opening.paid}
                recovery={opening.recovery}
                onEditKeychain={editKeychain}
              />
            )}
          </div>
        </>
      )}
    </dialog>
  );
}

/** Aviso cuando alguien escanea un QR que no existe o está en pausa (?aviso=enlace). */
export function LinkNotice() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('aviso') !== 'enlace') return;
    setShow(true);
    window.history.replaceState(null, '', window.location.pathname);
  }, []);
  if (!show) return null;
  return (
    <div className="link-notice" role="alert">
      <h2>Este código no existe o está en pausa.</h2>
      <p>Si lo escaneaste en un negocio, avísales. Si la pieza es tuya, escríbenos y lo revisamos.</p>
      <div className="link-notice__row">
        <a className="btn btn--primary btn--sm" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
          Escribir por WhatsApp
        </a>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShow(false)}>
          Cerrar
        </button>
      </div>
    </div>
  );
}
