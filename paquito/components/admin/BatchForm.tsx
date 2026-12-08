'use client';

import { useId, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

/** "4 códigos de 5 llaveros" / "3 códigos de 6 llaveros y 1 código de 2". */
export function groupSummary(total: number, perCode: number) {
  if (!Number.isInteger(total) || !Number.isInteger(perCode) || total < 1 || perCode < 1) return '';
  const codes = Math.ceil(total / perCode);
  const last = total - perCode * (codes - 1);
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  if (perCode === 1) return `${plural(total, 'código distinto', 'códigos distintos')}, uno por llavero.`;
  const full = last === perCode ? codes : codes - 1;
  let text = `${plural(full, 'código', 'códigos')} de ${perCode} llaveros`;
  if (last !== perCode) text += ` y 1 código de ${plural(last, 'llavero', 'llaveros')}`;
  return `${text}. Los llaveros con el mismo código cambian juntos.`;
}

/** Crea un lote de llaveros: cada uno con su código, PIN y QR, listos para que el comprador los configure. */
export function BatchForm({ onCreated, onCancel }: { onCreated: (batch: string) => Promise<void>; onCancel: () => void }) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [total, setTotal] = useState(20);
  const [perCode, setPerCode] = useState(1);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const name = String(fd.get('name') ?? '').trim();
    if (!name) return setError('Ponle un nombre al lote, por ejemplo "Llaveros diciembre" o el nombre del negocio.');
    if (!Number.isInteger(total) || total < 1 || total > 3000) return setError('El total de llaveros debe ser de 1 a 3000.');
    if (!Number.isInteger(perCode) || perCode < 1 || perCode > total) return setError('Los llaveros por código deben ser de 1 al total.');
    if (Math.ceil(total / perCode) > 300) return setError('Máximo 300 códigos por lote: agrupa más llaveros por código o haz otro lote.');

    setBusy(true);
    setError('');
    const { error } = await getBrowserSupabase()!.rpc('create_link_batch', { p_batch: name, p_total: total, p_per_code: perCode });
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
        Cada código tiene su QR y su <strong>PIN</strong>. Tú imprimes los QR y las tarjetitas; el dueño entra a{' '}
        <strong>/mi-qr</strong> y elige a dónde lleva. Si varios llaveros comparten código (por ejemplo, los de un mismo
        negocio), al cambiar uno <strong>cambian todos los de ese código</strong>.
      </p>
      <div className="field">
        <label htmlFor={`${id}-name`}>Nombre del lote</label>
        <input id={`${id}-name`} name="name" placeholder="Ej. Llaveros diciembre o Barber 1930" maxLength={60} required />
      </div>
      <div className="field">
        <label htmlFor={`${id}-total`}>¿Cuántos llaveros en total?</label>
        <input
          id={`${id}-total`}
          name="total"
          type="number"
          inputMode="numeric"
          min={1}
          max={3000}
          value={Number.isNaN(total) ? '' : total}
          onChange={(e) => setTotal(e.target.valueAsNumber)}
          required
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-per`}>¿Cuántos comparten el mismo código y PIN?</label>
        <input
          id={`${id}-per`}
          name="per"
          type="number"
          inputMode="numeric"
          min={1}
          max={1000}
          value={Number.isNaN(perCode) ? '' : perCode}
          onChange={(e) => setPerCode(e.target.valueAsNumber)}
          required
        />
        <span className="field__hint">1 = cada llavero con su propio código (para vender sueltos).</span>
      </div>
      <p className="batch-summary field--wide" aria-live="polite">
        {groupSummary(total, perCode) || 'Escribe el total y cuántos comparten código.'}
      </p>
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
