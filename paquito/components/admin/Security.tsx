'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { describeTarget } from '@/lib/destinations';
import type { LinkPage } from '@/lib/link-page';

/*
 * Seguridad (solo admin): revisar los QR que crean los clientes, bloquear los que lleven a estafas
 * y mantener la lista de sitios prohibidos. Un QR bloqueado deja de funcionar al instante y el cliente no lo puede desbloquear.
 */

type Row = {
  id: string;
  code: string;
  title: string;
  destination: string | null;
  page: LinkPage | null;
  owner_id: string | null;
  self_service: boolean;
  batch: string | null;
  created_at: string;
  updated_at: string;
  blocked_at: string | null;
  blocked_reason: string | null;
};
type Domain = { domain: string; reason: string };

const COLS = 'id, code, title, destination, page, owner_id, self_service, batch, created_at, updated_at, blocked_at, blocked_reason';

/** "https://www.ejemplo.com/x?y" → "ejemplo.com" (lo que se guarda en la lista). */
function cleanDomain(input: string) {
  const v = input.trim().toLowerCase();
  try {
    return new URL(/^[a-z]+:\/\//.test(v) ? v : `https://${v}`).hostname.replace(/^www\./, '');
  } catch {
    return v;
  }
}

/** Todos los enlaces del QR (destino o botones de la página), para revisarlos. */
function urlsOf(r: Row) {
  return r.page ? r.page.buttons.map((b) => b.url) : r.destination ? [r.destination] : [];
}

export function Security() {
  const supabase = getBrowserSupabase()!;
  const id = useId();
  const [recent, setRecent] = useState<Row[]>([]);
  const [blocked, setBlocked] = useState<Row[]>([]);
  const [domains, setDomains] = useState<Domain[]>([]);
  const [emails, setEmails] = useState<Record<string, string>>({});
  const [code, setCode] = useState('');
  const [found, setFound] = useState<Row | null | undefined>(undefined);
  const [newDomain, setNewDomain] = useState('');
  const [newReason, setNewReason] = useState('');
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const [r, b, d, c] = await Promise.all([
      // Los QR que crean o cambian otras personas: clientes con cuenta y llaveros con PIN.
      supabase.from('links').select(COLS).or('owner_id.not.is.null,self_service.eq.true').order('updated_at', { ascending: false }).limit(40),
      supabase.from('links').select(COLS).not('blocked_at', 'is', null).order('blocked_at', { ascending: false }),
      supabase.from('blocked_domains').select('domain, reason').order('domain'),
      supabase.rpc('admin_customers'),
    ]);
    if (r.error || b.error || d.error) setError((r.error ?? b.error ?? d.error)!.message);
    setRecent(((r.data ?? []) as Row[]).filter((x) => x.destination || x.page));
    setBlocked((b.data ?? []) as Row[]);
    setDomains((d.data ?? []) as Domain[]);
    setEmails(Object.fromEntries(((c.data ?? []) as { user_id: string; email: string }[]).map((x) => [x.user_id, x.email])));
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const who = (r: Row) =>
    r.owner_id ? `Cliente: ${emails[r.owner_id] ?? 'con cuenta'}` : r.self_service ? `Llavero${r.batch ? ` (${r.batch})` : ''}` : 'Tuyo';

  const search = async (e: React.FormEvent) => {
    e.preventDefault();
    const c = code
      .trim()
      .toLowerCase()
      .replace(/^.*\/(t|d)\//, '')
      .replace(/[?#].*$/, '');
    if (!c) return;
    const { data } = await supabase.from('links').select(COLS).eq('code', c).maybeSingle();
    setFound((data as Row | null) ?? null);
  };

  const block = async (r: Row) => {
    const reason = window.prompt(`¿Por qué bloqueas el QR ${r.code}? (el cliente verá este motivo)`, 'lleva a un sitio sospechoso');
    if (reason === null) return;
    const { error } = await supabase
      .from('links')
      .update({ blocked_at: new Date().toISOString(), blocked_reason: reason.trim().slice(0, 120) || 'seguridad' })
      .eq('id', r.id);
    if (error) return setError(error.message);
    setMsg(`QR ${r.code} bloqueado. Ya no funciona al escanearlo.`);
    setFound(undefined);
    await load();
  };
  const unblock = async (r: Row) => {
    const { error } = await supabase.from('links').update({ blocked_at: null, blocked_reason: null }).eq('id', r.id);
    if (error) return setError(error.message);
    setMsg(`QR ${r.code} desbloqueado.`);
    await load();
  };

  const addDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const domain = cleanDomain(newDomain);
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(domain)) return setError('Escribe un sitio válido, por ejemplo sitio-falso.com');
    const { error } = await supabase.from('blocked_domains').upsert({ domain, reason: newReason.trim() || 'sitio no permitido' });
    if (error) return setError(error.message);
    setNewDomain('');
    setNewReason('');
    setMsg(`${domain} agregado. Los QR de clientes que lleven ahí ya no funcionan.`);
    await load();
  };
  const removeDomain = async (d: string) => {
    const { error } = await supabase.from('blocked_domains').delete().eq('domain', d);
    if (error) return setError(error.message);
    await load();
  };

  const card = (r: Row) => (
    <li key={r.id} className={`sec__item${r.blocked_at ? ' is-blocked' : ''}`}>
      <div>
        <strong>{r.title || r.code}</strong> <span className="admin__muted">· {r.code}</span>
        <p className="admin__muted">{who(r)}</p>
        <p>{describeTarget(r.destination, r.page)}</p>
        <ul className="sec__urls">
          {urlsOf(r).map((u, i) => (
            <li key={i}>{u}</li>
          ))}
        </ul>
        {r.blocked_at && (
          <p className="admin-error">
            Bloqueado el {new Date(r.blocked_at).toLocaleDateString('es-MX')} · {r.blocked_reason}
          </p>
        )}
      </div>
      {r.blocked_at ? (
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => unblock(r)}>
          Desbloquear
        </button>
      ) : (
        <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => block(r)}>
          Bloquear
        </button>
      )}
    </li>
  );

  return (
    <div className="sec">
      {msg && (
        <p className="sec__ok" role="status">
          {msg}
        </p>
      )}
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}

      <div className="admin-card">
        <h2 className="admin-card__title">Buscar un QR que te reportaron</h2>
        <form className="sec__search" onSubmit={search}>
          <label htmlFor={`${id}-code`} className="sr-only">
            Código o enlace del QR
          </label>
          <input
            id={`${id}-code`}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Código o enlace, ej. ab12cd"
            autoCapitalize="off"
          />
          <button type="submit" className="btn btn--sm">
            Buscar
          </button>
        </form>
        {found === null && <p className="admin__muted">No existe un QR con ese código.</p>}
        {found && <ul className="sec__list">{card(found)}</ul>}
        <p className="admin__muted">
          No abras los enlaces sospechosos: revisa el texto. Si es una estafa, bloquéalo y agrega el sitio a la lista de abajo.
        </p>
      </div>

      <div className="admin-card">
        <h2 className="admin-card__title">QR bloqueados ({blocked.length})</h2>
        {blocked.length ? <ul className="sec__list">{blocked.map(card)}</ul> : <p className="admin__muted">Ninguno.</p>}
      </div>

      <div className="admin-card">
        <h2 className="admin-card__title">Últimos QR de clientes y llaveros</h2>
        <p className="admin__muted">Los más recientes primero. Échales un ojo de vez en cuando.</p>
        {recent.length ? <ul className="sec__list">{recent.map(card)}</ul> : <p className="admin__muted">Todavía no hay.</p>}
      </div>

      <div className="admin-card">
        <h2 className="admin-card__title">Sitios prohibidos ({domains.length})</h2>
        <p className="admin__muted">
          Los QR de clientes y llaveros no pueden llevar a estos sitios (ni a sus subdominios). Tus propios QR no se revisan.
        </p>
        <form className="sec__add" onSubmit={addDomain}>
          <div className="field">
            <label htmlFor={`${id}-d`}>Sitio</label>
            <input
              id={`${id}-d`}
              value={newDomain}
              onChange={(e) => setNewDomain(e.target.value)}
              placeholder="sitio-falso.com"
              autoCapitalize="off"
            />
          </div>
          <div className="field">
            <label htmlFor={`${id}-r`}>
              Motivo <span className="opt">(lo ve el cliente)</span>
            </label>
            <input id={`${id}-r`} value={newReason} onChange={(e) => setNewReason(e.target.value)} maxLength={120} placeholder="sitio de estafas" />
          </div>
          <button type="submit" className="btn btn--sm">
            Agregar
          </button>
        </form>
        <ul className="sec__domains">
          {domains.map((d) => (
            <li key={d.domain}>
              <span>
                <strong>{d.domain}</strong> <span className="admin__muted">· {d.reason}</span>
              </span>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => removeDomain(d.domain)} aria-label={`Quitar ${d.domain}`}>
                Quitar
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
