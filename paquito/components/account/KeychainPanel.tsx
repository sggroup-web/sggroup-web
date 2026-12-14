'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { CODE_PATTERN, formatPin, normalizePin, perksLabel, perksUntil } from '@/lib/links';
import { describeTarget } from '@/lib/destinations';
import type { LinkPage } from '@/lib/link-page';
import { ScanStats, StatsLock } from './ScanStats';

/** Llavero (código + PIN de su tarjetita) que el cliente agregó a su cuenta. */
export type Keychain = {
  id: string;
  code: string;
  title: string;
  destination: string | null;
  page: LinkPage | null;
  allow_page: boolean;
  pin: string;
  copies: number;
  account_at: string;
  perks: boolean;
  perks_months: number | null;
  perks_on: boolean;
  scans: number;
  last_scan: string | null;
};

export type KeychainCreds = { code: string; pin: string };

/** Llavero que quiere agregar a su cuenta mientras crea su cuenta o entra (sobrevive al correo de confirmación). */
const PENDING_KEY = 'paquito-agregar-llavero';
const PENDING_MAX_MS = 2 * 24 * 60 * 60 * 1000;

export function savePendingKeychain(c: KeychainCreds) {
  localStorage.setItem(PENDING_KEY, JSON.stringify({ ...c, at: Date.now() }));
}
export function readPendingKeychain(): KeychainCreds | null {
  try {
    const v = JSON.parse(localStorage.getItem(PENDING_KEY) ?? 'null');
    if (v && typeof v.code === 'string' && typeof v.pin === 'string' && Date.now() - v.at < PENDING_MAX_MS) return { code: v.code, pin: v.pin };
  } catch {
    /* nada */
  }
  localStorage.removeItem(PENDING_KEY);
  return null;
}
const clearPending = () => localStorage.removeItem(PENDING_KEY);

const ATTACH_MESSAGES: Record<string, string> = {
  not_found: 'No encontramos ese código. Revísalo en la tarjetita de tu llavero.',
  wrong_pin: 'El PIN no coincide. Revisa la tarjetita y vuelve a escribirlo.',
  locked: 'Demasiados intentos. Por seguridad, espera 15 minutos y vuelve a intentarlo.',
  paused: 'Este llavero está en pausa. Escríbenos por WhatsApp y lo revisamos.',
  already: 'Ese llavero ya está en tu cuenta.',
  auth: 'Entra a tu cuenta para agregar tu llavero.',
};

const dateFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });

export function KeychainPanel({
  keychains,
  paid,
  onShowPlans,
  onEdit,
  onChanged,
}: {
  keychains: Keychain[];
  /** Tiene un plan de pago activo (ve las estadísticas de todos sus llaveros). */
  paid: boolean;
  onShowPlans: () => void;
  /** Abre «Tengo un llavero» con este código y PIN para cambiar a dónde lleva. */
  onEdit: (c: KeychainCreds) => void;
  onChanged: () => Promise<unknown>;
}) {
  const id = useId();
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState('');
  const ref = useRef<HTMLElement>(null);

  const attach = async (c: KeychainCreds) => {
    setBusy(true);
    setError('');
    setDone('');
    const { data, error } = await getBrowserSupabase()!.rpc('link_attach', { p_code: c.code, p_pin: c.pin });
    setBusy(false);
    if (error) return setError('No pudimos agregarlo. Revisa tu internet e intenta de nuevo.');
    if (data === 'ok' || data === 'already') {
      clearPending();
      setAdding(false);
      setCode('');
      setPin('');
      setDone(data === 'ok' ? `¡Listo! Tu llavero ${c.code} ya está en tu cuenta.` : ATTACH_MESSAGES.already);
      await onChanged();
      requestAnimationFrame(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
      return;
    }
    if (data !== 'locked') clearPending();
    setAdding(true);
    setCode(c.code);
    setError(ATTACH_MESSAGES[data as string] ?? 'No pudimos agregarlo. Intenta de nuevo.');
  };

  // Viene de «Agregarlo a mi cuenta» (en «Tengo un llavero»): se agrega solo en cuanto entra a su cuenta.
  useEffect(() => {
    const pending = readPendingKeychain();
    if (pending) attach(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const c = code.trim().toLowerCase();
    if (!CODE_PATTERN.test(c)) return setError('Escribe el código tal como viene en la tarjetita.');
    if (normalizePin(pin).length !== 8) return setError('El PIN tiene 8 letras y números.');
    attach({ code: c, pin: normalizePin(pin) });
  };

  return (
    <section ref={ref} className="account-qrs account-keys" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="account__h2">
        Mis llaveros
      </h2>
      {keychains.length === 0 && (
        <p className="myqr__muted">
          ¿Tienes un llavero de Paquito life 3D? Agrégalo con el código y PIN de su tarjetita para ver aquí cuántas veces lo escanean.
        </p>
      )}
      {done && (
        <p className="account-keys__done" role="status">
          {done}
        </p>
      )}

      {keychains.map((k) => (
        <KeychainCard key={k.id} k={k} paid={paid} onShowPlans={onShowPlans} onEdit={onEdit} onChanged={onChanged} />
      ))}

      {adding ? (
        <form className="myqr-card account-keys__add" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor={`${id}-code`}>Código del llavero</label>
            <input
              id={`${id}-code`}
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="Ej. be7m88"
              maxLength={32}
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-pin`}>PIN</label>
            <input
              id={`${id}-pin`}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="Ej. K7M2-QA9P"
              maxLength={12}
            />
          </div>
          {error && (
            <p className="myqr-error" role="alert">
              {error}
            </p>
          )}
          <div className="account__row">
            <button type="submit" className="btn btn--primary btn--sm" disabled={busy}>
              {busy ? 'Agregando…' : 'Agregar a mi cuenta'}
            </button>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAdding(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <>
          {error && (
            <p className="myqr-error" role="alert">
              {error}
            </p>
          )}
          <div className="account__row">
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setAdding(true);
                setError('');
                setDone('');
              }}
              disabled={busy}
            >
              {busy ? 'Agregando tu llavero…' : '+ Agregar un llavero'}
            </button>
          </div>
        </>
      )}
    </section>
  );
}

function KeychainCard({
  k,
  paid,
  onShowPlans,
  onEdit,
  onChanged,
}: {
  k: Keychain;
  paid: boolean;
  onShowPlans: () => void;
  onEdit: (c: KeychainCreds) => void;
  onChanged: () => Promise<unknown>;
}) {
  const [showStats, setShowStats] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const until = perksUntil(k.account_at, k.perks_months);
  const canSee = paid || k.perks_on;

  const detach = async () => {
    if (
      !window.confirm(`¿Quitar el llavero ${k.code} de tu cuenta?\n\nVa a seguir funcionando igual y lo puedes volver a agregar con su código y PIN.`)
    )
      return;
    setBusy(true);
    const { error } = await getBrowserSupabase()!.rpc('link_detach', { p_link: k.id });
    setBusy(false);
    if (error) return setError('No pudimos quitarlo. Intenta de nuevo.');
    await onChanged();
  };

  return (
    <article className="myqr-card account-qr account-key">
      <h3 className="account__h3">
        Llavero <span className="account-key__code">{k.code}</span>
        {k.copies > 1 && <span className="myqr__muted myqr__small"> · {k.copies} llaveros con este QR</span>}
      </h3>
      {k.perks && (
        <p className={`account-key__perks${k.perks_on ? '' : ' is-off'}`}>
          {k.perks_on
            ? `🎁 Ventajas incluidas ${until ? `hasta el ${dateFmt.format(until)}` : perksLabel(null)}: estadísticas completas, Excel y resumen semanal.`
            : `Las ventajas incluidas de este llavero terminaron el ${until ? dateFmt.format(until) : ''}.`}
        </p>
      )}
      <p className="account-qr__dest">
        Lleva a: <strong>{k.destination || k.page ? describeTarget(k.destination, k.page) : 'todavía no lo configuras'}</strong>
      </p>
      <p className="myqr__muted myqr__small">
        {k.scans} escaneos
        {k.last_scan && ` · último ${new Date(k.last_scan).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}`} · PIN{' '}
        <strong className="account-qr__pin">{formatPin(k.pin)}</strong>
      </p>
      <div className="account__row">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => onEdit({ code: k.code, pin: k.pin })}>
          Cambiar a dónde lleva
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setShowStats((v) => !v)} aria-expanded={showStats}>
          {showStats ? 'Cerrar estadísticas' : canSee ? '📊 Estadísticas' : '🔒 Estadísticas'}
        </button>
        <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={detach} disabled={busy}>
          Quitar de mi cuenta
        </button>
      </div>
      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
      {showStats && (canSee ? <ScanStats linkId={k.id} onShowPlans={onShowPlans} /> : <StatsLock onShowPlans={onShowPlans} welcome={false} />)}
    </article>
  );
}
