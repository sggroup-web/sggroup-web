'use client';

import { useId } from 'react';
import { KINDS, buildDestination, type DestinationDraft, type DestinationKind } from '@/lib/destinations';
import { Icon } from '@/components/Icon';

const KIND_ICON: Record<DestinationKind, 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'arrow'> = {
  whatsapp: 'whatsapp',
  instagram: 'instagram',
  tiktok: 'tiktok',
  facebook: 'facebook',
  link: 'arrow',
};

/** Elegir a dónde lleva un QR: WhatsApp, Instagram, TikTok, Facebook u otro enlace. Lo usan los llaveros y las cuentas con plan del panel «Mi QR». */
export function DestinationFields({
  draft,
  onChange,
}: {
  draft: DestinationDraft;
  onChange: (patch: Partial<DestinationDraft>) => void;
}) {
  const id = useId();
  const kind = KINDS.find((k) => k.id === draft.kind)!;
  const built = draft.value.trim() ? buildDestination(draft) : null;
  const preview = built && 'url' in built ? built.url : null;

  return (
    <>
      <fieldset className="myqr-kinds">
        <legend>Elige a dónde lleva</legend>
        {KINDS.map((k) => (
          <label key={k.id} className={`myqr-kind${draft.kind === k.id ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={`${id}-kind`}
              value={k.id}
              checked={draft.kind === k.id}
              onChange={() => onChange({ kind: k.id, value: '', message: '' })}
            />
            <Icon name={KIND_ICON[k.id]} size={20} />
            {k.label}
          </label>
        ))}
      </fieldset>

      <div className="field">
        <label htmlFor={`${id}-value`}>{kind.field}</label>
        <input
          id={`${id}-value`}
          value={draft.value}
          onChange={(e) => onChange({ value: e.target.value })}
          placeholder={kind.placeholder}
          inputMode={draft.kind === 'whatsapp' ? 'tel' : draft.kind === 'link' ? 'url' : 'text'}
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <span className="field__hint">{kind.hint}</span>
      </div>

      {draft.kind === 'whatsapp' && (
        <div className="field">
          <label htmlFor={`${id}-msg`}>
            Mensaje automático <span className="opt">(opcional)</span>
          </label>
          <input
            id={`${id}-msg`}
            value={draft.message}
            onChange={(e) => onChange({ message: e.target.value })}
            placeholder="Ej. Hola, vi tu llavero y quiero información"
            maxLength={200}
          />
          <span className="field__hint">Aparece ya escrito cuando te escriban.</span>
        </div>
      )}

      {preview && (
        <p className="myqr-preview">
          Llevará a: <span>{prettyUrl(preview)}</span>{' '}
          <a href={preview} target="_blank" rel="noopener noreferrer">
            Probar ↗
          </a>
        </p>
      )}
    </>
  );
}

/** "https://wa.me/52…?text=Hola%2C%20vi" → "wa.me/52…?text=Hola, vi" (solo para mostrar). */
export function prettyUrl(url: string) {
  const short = url.replace(/^https?:\/\//, '');
  try {
    return decodeURIComponent(short);
  } catch {
    return short;
  }
}
