'use client';

import { useId, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

/** Crea un lote de llaveros: cada uno con su código, PIN y QR, listos para que el comprador los configure. */
export function BatchForm({ onCreated, onCancel }: { onCreated: (batch: string) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    const count = Number(fd.get('count'));
    if (!name) return setError('Ponle un nombre al lote, por ejemplo "Llaveros diciembre".');
    if (!Number.isInteger(count) || count < 1 || count > 300) return setError('La cantidad debe ser de 1 a 300.');

    setBusy(true);
    setError('');
    const { error } = await getBrowserSupabase()!.rpc('create_link_batch', { p_batch: name, p_count: count });
    if (error) {
      setBusy(false);
      // Los mensajes de create_link_batch ya vienen en español.
      return setError(error.code === '42501' ? 'Tu usuario no tiene permiso para hacer esto.' : error.message);
    }
    await onCreated(name);
    setBusy(false);
  };

  return (
    <form className="link-form" onSubmit={submit} noValidate>
      <p className="field--wide admin__muted">
        Se crea un QR por llavero, cada uno con su <strong>código</strong> y <strong>PIN</strong>. Tú imprimes los QR y las
        tarjetitas; el comprador entra a <strong>/mi-qr</strong> y elige a dónde lleva su llavero.
      </p>
      <div className="field">
        <label htmlFor={`${id}-name`}>Nombre del lote</label>
        <input id={`${id}-name`} name="name" placeholder="Ej. Llaveros diciembre" maxLength={60} required />
      </div>
      <div className="field">
        <label htmlFor={`${id}-count`}>¿Cuántos llaveros?</label>
        <input id={`${id}-count`} name="count" type="number" inputMode="numeric" min={1} max={300} defaultValue={100} required />
      </div>
      {error && (
        <p className="admin-error field--wide" role="alert">
          {error}
        </p>
      )}
      <div className="link-form__actions field--wide">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Creando…' : 'Crear lote'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
