'use client';

import { useId, useMemo, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { CODE_PATTERN, formatPin, normalizePin, shortUrl, slugifyCode, type LinkRow, type LinkStats } from '@/lib/links';
import { buildTarget, describeTarget, parseTarget, type TargetDraft } from '@/lib/destinations';
import { buildQrSvg, downloadBlob, qrPngDataUrl } from '@/lib/qr';
import { DestinationFields, prettyUrl } from '@/components/selfservice/DestinationFields';
import { UploadAuthContext } from '@/components/selfservice/ImageUpload';
import { SITE, waLink } from '@/lib/site';
import { ScanStats, StatsLock } from './ScanStats';

const SESSION = { kind: 'session' } as const;
const PAGE_NOTE = '¿Quieres una página con varios botones, tu logo y portada? Viene desde el plan Básico.';

export type CustomerLink = LinkRow & { stats: LinkStats | null };

/** Dirección que va en el QR: en el dominio propio del cliente (si ya funciona) o en el nuestro. */
function qrUrl(code: string, domain: string | null) {
  return domain ? `https://${domain}/${code}` : shortUrl(code);
}

function dbMessage(err: { code?: string; message: string }) {
  if (err.code === 'P0001') return err.message; // límite del plan / sin plan (ya viene en español)
  if (err.code === '23505') return 'Ese código corto ya lo usa alguien más. Prueba con otro.';
  if (err.code === '23514') return 'Revisa los datos: el nombre o el código corto no son válidos.';
  return 'No pudimos guardar. Revisa tu internet e intenta de nuevo.';
}

const empty = (): TargetDraft => parseTarget(null, null);

export function QrPanel({
  uid,
  links,
  limit,
  domain,
  allowPage,
  free,
  welcome,
  onShowPlans,
  onChanged,
}: {
  uid: string;
  links: CustomerLink[];
  limit: number;
  domain: string | null;
  /** Su plan incluye la página con varios botones (Negocio, Marca propia). */
  allowPage: boolean;
  /** Sin plan de pago: está en el plan gratis. */
  free: boolean;
  /** Nunca ha tenido plan: aplica el descuento del primer mes. */
  welcome: boolean;
  onShowPlans: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [allStats, setAllStats] = useState(false);
  const full = links.length >= limit;
  // Funcionan los QR más antiguos hasta el límite del plan (igual que en la base de datos).
  const working = useMemo(() => {
    const sorted = [...links].sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    return new Set(sorted.slice(0, limit).map((l) => l.id));
  }, [links, limit]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return links;
    return links.filter((l) => [l.title, l.code, l.destination ?? '', l.page?.title ?? ''].some((v) => v.toLowerCase().includes(q)));
  }, [links, query]);

  return (
    <section className="account-qrs" aria-labelledby="qrs-title">
      <div className="account-qrs__head">
        <h2 id="qrs-title" className="account__h2">
          Tus códigos QR{' '}
          <span className="myqr__muted">
            ({links.length} de {limit})
          </span>
        </h2>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={() => setCreating((v) => !v)}
          disabled={full && !creating}
          aria-expanded={creating}
        >
          {creating ? 'Cancelar' : '+ Nuevo QR'}
        </button>
      </div>
      {free ? (
        <p className="myqr__muted myqr__small">
          Tu plan gratis incluye {limit} QR. No se pueden borrar ni cambiar por otros nuevos, pero puedes cambiar a dónde llevan cuando quieras.{' '}
          <button type="button" className="account__link" onClick={onShowPlans}>
            Ver planes para crear más
          </button>
        </p>
      ) : (
        full && (
          <p className="myqr__muted myqr__small">
            Llegaste al límite de tu plan.{' '}
            <button type="button" className="account__link" onClick={onShowPlans}>
              Cambia de plan para crear más
            </button>
          </p>
        )
      )}

      {creating && (
        <NewQr
          uid={uid}
          allowPage={allowPage}
          onCreated={async () => {
            setCreating(false);
            await onChanged();
          }}
        />
      )}

      {links.length > 0 &&
        (free ? (
          <StatsLock onShowPlans={onShowPlans} welcome={welcome} />
        ) : (
          links.length > 1 && (
            <div className="myqr-card">
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setAllStats((v) => !v)} aria-expanded={allStats}>
                {allStats ? 'Cerrar estadísticas' : '📊 Estadísticas de todos tus QR'}
              </button>
              {allStats && <ScanStats onShowPlans={onShowPlans} />}
            </div>
          )
        ))}

      {links.length > 4 && (
        <input
          type="search"
          className="account-qrs__search"
          placeholder="Buscar por nombre, código o destino…"
          aria-label="Buscar tus QR"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      )}

      {links.length === 0 && !creating && (
        <div className="myqr-card account-empty">
          <p>Todavía no tienes códigos QR. Crea el primero con “+ Nuevo QR”.</p>
        </div>
      )}

      <ul className="account-qrs__list">
        {shown.map((l) => (
          <li key={l.id}>
            <QrItem
              link={l}
              domain={domain}
              allowPage={allowPage}
              free={free}
              stopped={!working.has(l.id)}
              onShowPlans={onShowPlans}
              onChanged={onChanged}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function NewQr({ uid, allowPage, onCreated }: { uid: string; allowPage: boolean; onCreated: () => void }) {
  const id = useId();
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [draft, setDraft] = useState<TargetDraft>(empty);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Ponle un nombre a tu QR (ej. “Menú de la sucursal centro”).');
    const dest = buildTarget(draft);
    if ('error' in dest) return setError(dest.error);
    const slug = slugifyCode(code);
    if (code.trim() && !CODE_PATTERN.test(slug)) return setError('El código corto debe tener de 3 a 32 letras, números o guiones.');

    setBusy(true);
    setError('');
    const values: Record<string, unknown> = {
      title: title.trim(),
      destination: dest.destination,
      page: dest.page,
      owner_id: uid,
    };
    if (slug) values.code = slug;
    const { error } = await getBrowserSupabase()!.from('links').insert(values);
    setBusy(false);
    if (error) return setError(dbMessage(error));
    onCreated();
  };

  return (
    <form className="myqr-card" onSubmit={submit} noValidate>
      <h3 className="account__h3">Nuevo código QR</h3>
      <div className="field">
        <label htmlFor={`${id}-title`}>Nombre (solo lo ves tú)</label>
        <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} placeholder="Ej. Menú sucursal centro" />
      </div>
      <UploadAuthContext.Provider value={SESSION}>
        <DestinationFields draft={draft} onChange={(p) => setDraft((d) => ({ ...d, ...p }))} allowPage={allowPage} pageNote={PAGE_NOTE} />
      </UploadAuthContext.Provider>
      <details className="account-adv">
        <summary>Código corto personalizado (opcional)</summary>
        <div className="field">
          <label htmlFor={`${id}-code`}>Código corto</label>
          <input
            id={`${id}-code`}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Ej. menu-centro"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            maxLength={32}
          />
          <span className="field__hint">Si lo dejas vacío, se crea uno al azar. Después de imprimir el QR ya no lo cambies.</span>
        </div>
      </details>
      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
        {busy ? 'Creando…' : 'Crear QR'}
      </button>
    </form>
  );
}

function QrItem({
  link,
  domain,
  allowPage,
  free,
  stopped,
  onShowPlans,
  onChanged,
}: {
  link: CustomerLink;
  domain: string | null;
  allowPage: boolean;
  free: boolean;
  /** No entra en el límite de su plan: no funciona al escanearlo. */
  stopped: boolean;
  onShowPlans: () => void;
  onChanged: () => Promise<unknown>;
}) {
  const id = useId();
  const [editing, setEditing] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [pin, setPin] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [title, setTitle] = useState(link.title);
  const [draft, setDraft] = useState<TargetDraft>(() => parseTarget(link.destination, link.page));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const url = qrUrl(link.code, domain);
  const svg = useMemo(() => buildQrSvg(url), [url]);

  const supabase = getBrowserSupabase()!;

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return setError('Ponle un nombre a tu QR.');
    const dest = buildTarget(draft);
    if ('error' in dest) return setError(dest.error);
    setBusy(true);
    const { error } = await supabase
      .from('links')
      .update({
        title: title.trim(),
        destination: dest.destination,
        page: dest.page,
      })
      .eq('id', link.id);
    setBusy(false);
    if (error) return setError(dbMessage(error));
    setEditing(false);
    setError('');
    await onChanged();
  };

  const toggle = async () => {
    setBusy(true);
    const { error } = await supabase.from('links').update({ active: !link.active }).eq('id', link.id);
    setBusy(false);
    if (error) return setError(dbMessage(error));
    await onChanged();
  };

  // Borrar pide el PIN de este QR: así no se borra por un toque accidental.
  const remove = async (e: React.FormEvent) => {
    e.preventDefault();
    if (normalizePin(pin).length !== 8) return setDeleteError('Escribe el PIN completo: son 8 letras y números.');
    setBusy(true);
    setDeleteError('');
    const { data, error } = await supabase.rpc('link_delete', { p_link: link.id, p_pin: pin });
    setBusy(false);
    if (error) return setDeleteError(dbMessage(error));
    if (data === 'wrong_pin') return setDeleteError('El PIN no coincide. Revísalo y vuelve a escribirlo.');
    if (data === 'locked') return setDeleteError('Demasiados intentos. Espera 15 minutos y vuelve a intentarlo.');
    if (data !== 'ok') return setDeleteError('No pudimos borrarlo. Intenta de nuevo.');
    await onChanged();
  };

  const file = slugifyCode(link.title) || link.code;

  return (
    <article className={`myqr-card account-qr${link.active && !stopped && !link.blocked_at ? '' : ' is-paused'}`}>
      <div className="account-qr__top">
        <img
          className="account-qr__img"
          src={`data:image/svg+xml;utf8,${encodeURIComponent(svg)}`}
          alt={`Código QR de ${link.title}`}
          width={96}
          height={96}
        />
        <div className="account-qr__info">
          <h3 className="account__h3">
            {link.title} {!link.active && <span className="account-plan__state">En pausa</span>}
            {stopped && <span className="account-plan__state">Detenido</span>}
            {link.blocked_at && <span className="account-plan__state">Bloqueado</span>}
          </h3>
          <p className="account-qr__dest">
            Lleva a: <strong>{describeTarget(link.destination, link.page)}</strong>
          </p>
          <p className="myqr__muted myqr__small account-qr__url">{prettyUrl(url)}</p>
          {!free && link.pin && (
            <p className="myqr__muted myqr__small">
              PIN para borrarlo: <strong className="account-qr__pin">{formatPin(link.pin)}</strong>
            </p>
          )}
          {!free && (
            <p className="myqr__muted myqr__small">
              {link.stats?.total ?? 0} escaneos
              {link.stats?.last_scan && ` · último ${new Date(link.stats.last_scan).toLocaleDateString('es-MX', { day: 'numeric', month: 'short' })}`}
            </p>
          )}
        </div>
      </div>

      {link.blocked_at && (
        <p className="myqr-error account-qr__stopped">
          Este QR está bloqueado por seguridad{link.blocked_reason ? ` (${link.blocked_reason})` : ''}. Si crees que es un error,{' '}
          <a href={waLink(`Hola ${SITE.name}, mi QR ${link.code} aparece bloqueado.`)} target="_blank" rel="noopener noreferrer">
            escríbenos por WhatsApp
          </a>
          .
        </p>
      )}
      {stopped && (
        <p className="myqr-error account-qr__stopped">
          Este QR no funciona porque tu plan no lo incluye.{' '}
          <button type="button" className="account__link" onClick={onShowPlans}>
            Ver planes
          </button>
        </p>
      )}

      <div className="account__row">
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? 'Cerrar' : 'Cambiar destino'}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={async () => downloadBlob(await qrPngDataUrl(url), `qr-${file}.png`)}>
          PNG
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() =>
            downloadBlob(
              new Blob([buildQrSvg(url, { background: false })], {
                type: 'image/svg+xml',
              }),
              `qr-${file}.svg`,
            )
          }
          title="Para impresión 3D o diseño (solo los cuadritos)"
        >
          SVG
        </button>
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => (free ? onShowPlans() : setShowStats((v) => !v))}
          aria-expanded={free ? undefined : showStats}
          title={free ? 'Disponible desde el plan Básico' : undefined}
        >
          {free ? '🔒 Estadísticas' : showStats ? 'Cerrar estadísticas' : '📊 Estadísticas'}
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={toggle} disabled={busy}>
          {link.active ? 'Pausar' : 'Activar'}
        </button>
        {!free && (
          <button
            type="button"
            className="btn btn--ghost btn--sm account__danger"
            onClick={() => {
              setDeleting((v) => !v);
              setPin('');
              setDeleteError('');
            }}
            aria-expanded={deleting}
          >
            {deleting ? 'No borrar' : 'Borrar'}
          </button>
        )}
      </div>

      {deleting && !free && (
        <form className="account-qr__delete" onSubmit={remove} noValidate>
          <p>
            <strong>¿Seguro que quieres borrar “{link.title}”?</strong> Si ya lo imprimiste, ese QR dejará de funcionar y no se puede recuperar.
          </p>
          <div className="field">
            <label htmlFor={`${id}-pin`}>Escribe el PIN de este QR para confirmar (está arriba, junto a su nombre)</label>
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
          {deleteError && (
            <p className="myqr-error" role="alert">
              {deleteError}
            </p>
          )}
          <div className="account__row">
            <button type="submit" className="btn btn--sm account__danger-solid" disabled={busy}>
              {busy ? 'Borrando…' : 'Borrar QR para siempre'}
            </button>
          </div>
        </form>
      )}

      {showStats && !free && <ScanStats linkId={link.id} onShowPlans={onShowPlans} />}

      {editing && (
        <form className="account-qr__edit" onSubmit={save} noValidate>
          <div className="field">
            <label htmlFor={`${id}-title`}>Nombre</label>
            <input id={`${id}-title`} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} />
          </div>
          <UploadAuthContext.Provider value={SESSION}>
            <DestinationFields
              draft={draft}
              onChange={(p) => setDraft((d) => ({ ...d, ...p }))}
              allowPage={allowPage}
              pageNote={PAGE_NOTE}
              pageKept
            />
          </UploadAuthContext.Provider>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy}>
            {busy ? 'Guardando…' : 'Guardar cambios'}
          </button>
        </form>
      )}
      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
    </article>
  );
}
