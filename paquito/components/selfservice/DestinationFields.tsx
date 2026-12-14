'use client';

import { useDeferredValue, useId, useMemo } from 'react';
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
import { PAGE_LIMITS, THEMES, pageColors, renderLinkPage, themeById, type LinkPage, type PageTheme } from '@/lib/link-page';
import { Icon } from '@/components/Icon';
import { ImageField } from './ImageUpload';

const KIND_ICON: Partial<Record<TargetKind, 'whatsapp' | 'instagram' | 'tiktok' | 'facebook' | 'arrow' | 'menu'>> = {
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
  pageKept = false,
}: {
  draft: TargetDraft;
  onChange: (patch: Partial<TargetDraft>) => void;
  /** «Varios enlaces» solo para QR que lo tienen permitido (planes Negocio/Marca o llaveros que el admin eligió). */
  allowPage: boolean;
  /** Texto que se muestra cuando no está permitido (p. ej. en qué planes viene). */
  pageNote?: React.ReactNode;
  /** QR de cliente sin plan: su página se sigue mostrando, pero ya no la puede cambiar. */
  pageKept?: boolean;
}) {
  // Si ya tenía página y dejó de estar permitida, se sigue mostrando para que pueda cambiarla.
  const showPage = allowPage || draft.kind === 'page';
  const id = useId();
  const all = [
    ...KINDS.filter((k) => !k.pageOnly).map((k) => ({ id: k.id as TargetKind, label: k.label })),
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
            <Icon name={KIND_ICON[k.id] ?? 'arrow'} size={20} />
            {k.label}
          </label>
        ))}
      </fieldset>

      {!allowPage && draft.kind === 'page' && (
        <p className="myqr-error" role="status">
          {pageKept
            ? 'Tu página con varios botones se sigue mostrando, pero para cambiarla necesitas un plan. También puedes elegir un solo destino.'
            : 'Este QR ya no incluye la página con varios botones, así que por ahora no se muestra. Elige un solo destino o escríbenos.'}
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
        <label htmlFor={`${id}-handle`}>
          Línea debajo del nombre <span className="opt">(opcional)</span>
        </label>
        <input
          id={`${id}-handle`}
          value={page.handle}
          onChange={(e) => set({ handle: e.target.value })}
          maxLength={PAGE_LIMITS.handle}
          placeholder="Ej. @tacosdonpaco"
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
            <div className="field">
              <label htmlFor={`${id}-s${i}`}>
                Texto pequeño <span className="opt">(opcional)</span>
              </label>
              <input
                id={`${id}-s${i}`}
                value={b.sub}
                onChange={(e) => setButton(i, { ...b, sub: e.target.value })}
                maxLength={PAGE_LIMITS.sub}
                placeholder={SUB_HINT[b.draft.kind]}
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

      <DesignPicker page={page} set={set} />
    </div>
  );
}

const SUB_HINT: Record<DestinationKind, string> = {
  whatsapp: 'Ej. Pedidos y cotizaciones',
  instagram: 'Ej. Fotos de nuestros trabajos',
  tiktok: 'Ej. Videos diarios',
  facebook: 'Ej. Página oficial',
  youtube: 'Ej. Videos musicales',
  linkedin: 'Ej. Perfil profesional',
  pinterest: 'Ej. Ideas e inspiración',
  link: 'Ej. Menú completo',
};

/** Página de ejemplo para las miniaturas de cada diseño. */
const SAMPLE: Omit<LinkPage, 'theme'> = {
  title: 'Tu nombre',
  handle: '@tunegocio',
  buttons: [
    { kind: 'whatsapp', label: 'WhatsApp', sub: 'Escríbenos', url: '#' },
    { kind: 'instagram', label: 'Instagram', sub: 'Fotos', url: '#' },
    { kind: 'facebook', label: 'Facebook', sub: 'Página', url: '#' },
    { kind: 'tiktok', label: 'TikTok', sub: 'Videos', url: '#' },
  ],
};

/** Lo que se está editando, como página (aunque falten datos), para la vista previa. */
function previewPage(page: PageDraft): LinkPage {
  const buttons = page.buttons
    .filter((b) => b.draft.value.trim() || b.label.trim())
    .map((b) => ({ kind: b.draft.kind, label: b.label.trim() || DEFAULT_LABEL[b.draft.kind], sub: b.sub.trim() || undefined, url: '#' }));
  return {
    title: page.title.trim() || 'Tu nombre',
    handle: page.handle.trim() || undefined,
    bio: page.bio.trim() || undefined,
    theme: page.theme,
    colors: page.colors,
    mono: page.mono,
    avatar: page.avatar ?? undefined,
    cover: page.cover ?? undefined,
    buttons: buttons.length ? buttons : SAMPLE.buttons,
  };
}

/** Elegir uno de los 7 diseños, cambiar sus colores y ver cómo queda. */
function DesignPicker({ page, set }: { page: PageDraft; set: (patch: Partial<PageDraft>) => void }) {
  const id = useId();
  const theme = themeById(page.theme);
  const { bg, accent } = pageColors(page);
  const thumbs = useMemo(
    () => Object.fromEntries(THEMES.map((t) => [t.id, renderLinkPage({ ...SAMPLE, theme: t.id }, { withBrand: false, preview: true })])),
    [],
  );
  const html = useDeferredValue(renderLinkPage(previewPage(page), { preview: true }));
  const custom = Boolean(page.colors.bg || page.colors.accent || page.mono);

  return (
    <>
      <fieldset className="linkpage-ed__designs">
        <legend>Diseño</legend>
        {THEMES.map((t) => (
          <label key={t.id} className={`linkpage-ed__design${page.theme === t.id ? ' is-on' : ''}`}>
            <input
              type="radio"
              name={`${id}-theme`}
              value={t.id}
              checked={page.theme === t.id}
              onChange={() => set({ theme: t.id as PageTheme, colors: {}, mono: false })}
            />
            <span className="linkpage-ed__thumb" aria-hidden="true">
              <iframe srcDoc={thumbs[t.id]} sandbox="" tabIndex={-1} title="" loading="lazy" />
            </span>
            {t.label}
          </label>
        ))}
      </fieldset>

      <fieldset className="linkpage-ed__colors">
        <legend>Colores</legend>
        <label className="linkpage-ed__color">
          <input type="color" value={bg} onChange={(e) => set({ colors: { ...page.colors, bg: e.target.value } })} />
          Fondo
        </label>
        <label className="linkpage-ed__color">
          <input type="color" value={accent} onChange={(e) => set({ colors: { ...page.colors, accent: e.target.value } })} />
          Detalles
        </label>
        {theme.brandable && (
          <label className="linkpage-ed__mono">
            <input type="checkbox" checked={page.mono} onChange={(e) => set({ mono: e.target.checked })} />
            Todos los botones del color de detalles
          </label>
        )}
        {custom && (
          <button type="button" className="btn btn--ghost btn--sm" onClick={() => set({ colors: {}, mono: false })}>
            Volver a los colores de {theme.label}
          </button>
        )}
      </fieldset>

      <div className="linkpage-ed__preview">
        <strong>Así se verá al escanear</strong>
        <iframe srcDoc={html} sandbox="" title="Vista previa de tu página" />
      </div>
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
