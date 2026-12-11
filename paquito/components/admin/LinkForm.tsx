'use client';

import { useId, useState } from 'react';
import { CODE_PATTERN, slugifyCode, type LinkRow } from '@/lib/links';
import { SITE } from '@/lib/site';
import { buildTarget, parseTarget, type TargetDraft } from '@/lib/destinations';
import type { LinkPage } from '@/lib/link-page';
import { DestinationFields } from '@/components/selfservice/DestinationFields';
import { UploadAuthContext } from '@/components/selfservice/ImageUpload';
import '@/components/hub/myqr.css';

export type LinkFormValues = {
  title: string;
  client: string | null;
  destination: string | null;
  page: LinkPage | null;
  notes: string | null;
  code?: string;
  copies?: number;
  /** Llavero: el cliente puede armar su página con varios botones. */
  allow_page?: boolean;
};

type Props = {
  initial?: Partial<LinkRow>;
  submitLabel: string;
  /** Devuelve un mensaje de error o null si todo salió bien. */
  onSubmit: (values: LinkFormValues) => Promise<string | null>;
  onCancel?: () => void;
  /** Solo al crear: permite elegir el código. Después ya no se cambia, porque está impreso. */
  allowCode?: boolean;
  /** Llavero de cliente: el destino puede quedar vacío (lo elige el comprador). */
  destinationOptional?: boolean;
};

export function LinkForm({ initial, submitLabel, onSubmit, onCancel, allowCode, destinationOptional }: Props) {
  const id = useId();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [allowPage, setAllowPage] = useState(Boolean(initial?.allow_page));
  const [draft, setDraft] = useState<TargetDraft>(() => parseTarget(initial?.destination ?? null, initial?.page ?? null));
  // Vacío = sin destino (solo se permite en llaveros que configura el cliente).
  const empty = draft.kind === 'page' ? !draft.page.title.trim() && draft.page.buttons.every((b) => !b.draft.value.trim()) : !draft.value.trim();

  const handle = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const text = (k: string) => String(fd.get(k) ?? '').trim();

    let target: { destination: string | null; page: LinkPage | null } = {
      destination: null,
      page: null,
    };
    if (!empty) {
      const built = buildTarget(draft);
      if ('error' in built) return setError(built.error);
      target = built;
    } else if (!destinationOptional) return setError('Escribe a dónde debe llevar, por ejemplo tu Instagram o tu WhatsApp.');

    const values: LinkFormValues = {
      title: text('title'),
      client: text('client') || null,
      ...target,
      notes: text('notes') || null,
    };
    if (!values.title) return setError('Ponle un nombre al enlace.');
    if (destinationOptional) {
      const copies = Number(text('copies'));
      if (!Number.isInteger(copies) || copies < 1 || copies > 1000) return setError('Los llaveros con este QR deben ser de 1 a 1000.');
      values.copies = copies;
      values.allow_page = allowPage;
    }

    if (allowCode && text('code')) {
      const code = slugifyCode(text('code'));
      if (!CODE_PATTERN.test(code)) return setError('El código debe tener de 3 a 32 letras, números o guiones.');
      values.code = code;
    }

    setBusy(true);
    setError('');
    const err = await onSubmit(values);
    setBusy(false);
    if (err) setError(err);
  };

  return (
    <form className="link-form" onSubmit={handle} noValidate>
      <div className="field">
        <label htmlFor={`${id}-title`}>Nombre del enlace</label>
        <input id={`${id}-title`} name="title" defaultValue={initial?.title ?? ''} placeholder="Ej. Exhibidor mostrador" required maxLength={120} />
      </div>
      <div className="field">
        <label htmlFor={`${id}-client`}>
          Cliente <span className="opt">(opcional)</span>
        </label>
        <input id={`${id}-client`} name="client" defaultValue={initial?.client ?? ''} placeholder="Ej. Barber 1930" maxLength={120} />
      </div>
      <div className="field--wide link-form__target">
        {destinationOptional && (
          <>
            <label className="myqr-check">
              <input type="checkbox" checked={allowPage} onChange={(e) => setAllowPage(e.target.checked)} /> Permitir «Varios enlaces» en este llavero
              (página con botones, logo y portada)
            </label>
            <p className="field__hint">Si lo dejas vacío, lo configura el cliente con su código y PIN.</p>
          </>
        )}
        <UploadAuthContext.Provider value={{ kind: 'session' }}>
          <DestinationFields
            draft={draft}
            onChange={(p) => {
              setDraft((d) => ({ ...d, ...p }));
              setError('');
            }}
            allowPage={!destinationOptional || allowPage}
          />
        </UploadAuthContext.Provider>
      </div>
      {allowCode && (
        <div className="field">
          <label htmlFor={`${id}-code`}>
            Código personalizado <span className="opt">(opcional)</span>
          </label>
          <input id={`${id}-code`} name="code" placeholder="Se genera solo, ej. k7m2qa" autoCapitalize="off" maxLength={32} />
          <span className="field__hint">Quedará como {SITE.domain}/t/código. Ya no se podrá cambiar.</span>
        </div>
      )}
      {destinationOptional && (
        <div className="field">
          <label htmlFor={`${id}-copies`}>Llaveros con este QR</label>
          <input id={`${id}-copies`} name="copies" type="number" inputMode="numeric" min={1} max={1000} defaultValue={initial?.copies ?? 1} />
          <span className="field__hint">Todos comparten código y PIN, y cambian juntos.</span>
        </div>
      )}
      <div className="field">
        <label htmlFor={`${id}-notes`}>
          Notas internas <span className="opt">(opcional)</span>
        </label>
        <input id={`${id}-notes`} name="notes" defaultValue={initial?.notes ?? ''} placeholder="Ej. Pedido 12 de diciembre" maxLength={1000} />
      </div>

      {error && (
        <p className="admin-error field--wide" role="alert">
          {error}
        </p>
      )}

      <div className="link-form__actions field--wide">
        <button type="submit" className="btn btn--primary" disabled={busy}>
          {busy ? 'Guardando…' : submitLabel}
        </button>
        {onCancel && (
          <button type="button" className="btn btn--ghost" onClick={onCancel}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
