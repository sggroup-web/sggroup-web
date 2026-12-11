'use client';

import { useId } from 'react';
import {
  DEFAULT_LABEL,
  KINDS,
  PAGE_KIND,
  buildDestination,
  emptyButton,
  type DestinationDraft,
  type DestinationKind,
  type PageDraft,
  type TargetDraft,
  type TargetKind,
} from '@/lib/destinations';
import { PAGE_LIMITS, THEMES } from '@/lib/link-page';
import { Icon } from '@/components/Icon';
import { ImageField } from './ImageUpload';

const KIND_ICON: Record<TargetKind, 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'arrow' | 'menu'> = {
  whatsapp: 'whatsapp',
  instagram: 'instagram',
  tiktok: 'tiktok',
  facebook: 'facebook',
  link: 'arrow',
  page: 'menu',
};

/**
 * Elegir a dónde lleva un QR: WhatsApp, Instagram, TikTok, Facebook, otro enlace
 * o «Varios enlaces» (una mini página con botones). Lo usan los llaveros, las cuentas con plan y el admin.
 */
export function DestinationFields({
  draft,
  onChange,
  allowPage,
  pageNote,
}: {
  draft: TargetDraft;
  onChange: (patch: Partial<TargetDraft>) => void;
  /** «Varios enlaces» solo para QR que lo tienen permitido (planes Negocio/Marca o llaveros que el admin eligió). */
  allowPage: boolean;
  /** Texto que se muestra cuando no está permitido (p. ej. en qué planes viene). */
  pageNote?: React.ReactNode;
}) {
  // Si ya tenía página y dejó de estar permitida, se sigue mostrando para que pueda cambiarla.
  const showPage = allowPage || draft.kind === 'page';
  const id = useId();
  const all = [
    ...KINDS.map((k) => ({ id: k.id as TargetKind, label: k.label })),
    ...(showPage ? [{ id: PAGE_KIND.id as TargetKind, label: PAGE_KIND.label }] : []),
  ];

  return (
    <>
      <fieldset className="myqr-kinds">
        <legend>Elige a dónde lleva</legend>
        {all.map((k) => (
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

      {!allowPage && draft.kind === 'page' && (
        <p className="myqr-error" role="status">
          Este QR ya no incluye la página con varios botones, así que por ahora no se muestra. Elige un solo destino o escríbenos.
        </p>
      )}
      {!allowPage && draft.kind !== 'page' && pageNote && <p className="field__hint">{pageNote}</p>}

      {draft.kind === 'page' ? (
        <PageEditor page={draft.page} onChange={(page) => onChange({ page })} />
      ) : (
        <SingleFields
          draft={{
            kind: draft.kind,
            value: draft.value,
            message: draft.message,
          }}
          onChange={(p) => onChange(p)}
          showPreview
        />
      )}
    </>
  );
}

/** Campo del enlace (número, @usuario o página) + mensaje de WhatsApp. */
function SingleFields({
  draft,
  onChange,
  showPreview = false,
  compact = false,
}: {
  draft: DestinationDraft;
  onChange: (patch: Partial<DestinationDraft>) => void;
  showPreview?: boolean;
  compact?: boolean;
}) {
  const id = useId();
  const kind = KINDS.find((k) => k.id === draft.kind)!;
  const built = draft.value.trim() ? buildDestination(draft) : null;
  const preview = built && 'url' in built ? built.url : null;

  return (
    <>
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
        {!compact && <span className="field__hint">{kind.hint}</span>}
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
          {!compact && <span className="field__hint">Aparece ya escrito cuando te escriban.</span>}
        </div>
      )}

      {showPreview && preview && (
        <p className="myqr-preview">
          Llevará a: <span>{prettyUrl(preview)}</span>{' '}
          <a href={preview} target="_blank" rel="noopener noreferrer">
            Probar ↗
          </a>
        </p>
      )}
      {!showPreview && built && 'error' in built && <span className="field__hint linkpage-ed__warn">{built.error}</span>}
    </>
  );
}

/** Editor de la página de enlaces: título, descripción, color y hasta 8 botones. */
function PageEditor({ page, onChange }: { page: PageDraft; onChange: (page: PageDraft) => void }) {
  const id = useId();
  const set = (patch: Partial<PageDraft>) => onChange({ ...page, ...patch });
  const setButton = (i: number, b: PageDraft['buttons'][number]) => set({ buttons: page.buttons.map((x, j) => (j === i ? b : x)) });
  const move = (i: number, to: number) => {
    const next = [...page.buttons];
    const [b] = next.splice(i, 1);
    next.splice(to, 0, b);
    set({ buttons: next });
  };

  return (
    <div className="linkpage-ed">
      <p className="field__hint">{PAGE_KIND.hint}</p>
      <div className="field">
        <label htmlFor={`${id}-title`}>Título</label>
        <input
          id={`${id}-title`}
          value={page.title}
          onChange={(e) => set({ title: e.target.value })}
          maxLength={PAGE_LIMITS.title}
          placeholder="Ej. Tacos Don Paco"
        />
      </div>
      <div className="field">
        <label htmlFor={`${id}-bio`}>
          Descripción <span className="opt">(opcional)</span>
        </label>
        <input
          id={`${id}-bio`}
          value={page.bio}
          onChange={(e) => set({ bio: e.target.value })}
          maxLength={PAGE_LIMITS.bio}
          placeholder="Ej. Pedidos a domicilio de 1 a 10 pm"
        />
      </div>

      <ImageField kind="avatar" value={page.avatar} onChange={(avatar) => set({ avatar })} />
      <ImageField kind="cover" value={page.cover} onChange={(cover) => set({ cover })} />

      <fieldset className="linkpage-ed__themes">
        <legend>Color</legend>
        {THEMES.map((t) => (
          <label key={t.id} className={`linkpage-ed__theme${page.theme === t.id ? ' is-on' : ''}`}>
            <input type="radio" name={`${id}-theme`} value={t.id} checked={page.theme === t.id} onChange={() => set({ theme: t.id })} />
            <span
              className="linkpage-ed__swatch"
              style={{
                background: `linear-gradient(135deg, ${t.bg} 55%, ${t.btn} 55%)`,
              }}
              aria-hidden="true"
            />
            {t.label}
          </label>
        ))}
      </fieldset>

      <ol className="linkpage-ed__buttons">
        {page.buttons.map((b, i) => (
          <li key={i} className="linkpage-ed__button">
            <div className="linkpage-ed__bhead">
              <strong>Botón {i + 1}</strong>
              <span className="linkpage-ed__tools">
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => move(i, i - 1)}
                  disabled={i === 0}
                  aria-label={`Subir botón ${i + 1}`}
                >
                  ↑
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => move(i, i + 1)}
                  disabled={i === page.buttons.length - 1}
                  aria-label={`Bajar botón ${i + 1}`}
                >
                  ↓
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm account__danger"
                  onClick={() => set({ buttons: page.buttons.filter((_, j) => j !== i) })}
                  disabled={page.buttons.length === 1}
                  aria-label={`Quitar botón ${i + 1}`}
                >
                  Quitar
                </button>
              </span>
            </div>
            <div className="field">
              <label htmlFor={`${id}-k${i}`}>Tipo</label>
              <select
                id={`${id}-k${i}`}
                value={b.draft.kind}
                onChange={(e) =>
                  setButton(i, {
                    ...b,
                    draft: {
                      kind: e.target.value as DestinationKind,
                      value: '',
                      message: '',
                    },
                  })
                }
              >
                {KINDS.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.label}
                  </option>
                ))}
              </select>
            </div>
            <SingleFields draft={b.draft} onChange={(p) => setButton(i, { ...b, draft: { ...b.draft, ...p } })} compact />
            <div className="field">
              <label htmlFor={`${id}-l${i}`}>
                Texto del botón <span className="opt">(opcional)</span>
              </label>
              <input
                id={`${id}-l${i}`}
                value={b.label}
                onChange={(e) => setButton(i, { ...b, label: e.target.value })}
                maxLength={PAGE_LIMITS.label}
                placeholder={DEFAULT_LABEL[b.draft.kind]}
              />
            </div>
          </li>
        ))}
      </ol>

      {page.buttons.length < PAGE_LIMITS.buttons && (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ buttons: [...page.buttons, emptyButton('link')] })}>
          + Agregar botón
        </button>
      )}
      <p className="field__hint">Los botones vacíos no se guardan. Máximo {PAGE_LIMITS.buttons}.</p>
    </div>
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
