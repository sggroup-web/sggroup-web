'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import type { LinkRow, LinkStats } from '@/lib/links';
import { LinkForm, type LinkFormValues } from './LinkForm';
import { LinkCard } from './LinkCard';
import { BatchForm } from './BatchForm';
import { BatchView } from './BatchView';
import { Customers } from './Customers';
import { CostCalculator } from './CostCalculator';
import { Security } from './Security';
import { SocialAuto } from './SocialAuto';

/** "mine" = enlaces normales; "__clientes" = clientes con plan; cualquier otro valor es el nombre de un lote. */
type View = 'mine' | string;
const CUSTOMERS = '__clientes';
const CALC = '__calculadora';
const SECURITY = '__seguridad';
const SOCIAL = '__redes';

export type LinkWithStats = LinkRow & { stats: LinkStats | null };

/** Traduce los errores de la base de datos a mensajes entendibles. */
export function friendlyError(err: { code?: string; message: string }) {
  if (err.code === '23505') return 'Ese código ya está en uso. Elige otro.';
  if (err.code === '23514') return 'Revisa los datos: el código o el enlace de destino no son válidos.';
  if (err.code === '42501') return 'Tu usuario no tiene permiso para hacer esto.';
  return `No se pudo guardar: ${err.message}`;
}

export function Dashboard() {
  const supabase = getBrowserSupabase()!;
  const [links, setLinks] = useState<LinkWithStats[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState<'link' | 'batch' | null>(null);
  const [view, setView] = useState<View>('mine');
  const [highlight, setHighlight] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [linksRes, statsRes] = await Promise.all([
      // Los QR de clientes con plan se ven en la pestaña Clientes, no aquí.
      supabase.from('links').select('*').is('owner_id', null).order('created_at', { ascending: false }),
      supabase.from('link_stats').select('*'),
    ]);
    if (linksRes.error || statsRes.error) {
      setLoadError((linksRes.error ?? statsRes.error)!.message);
    } else {
      const stats = new Map((statsRes.data as LinkStats[]).map((s) => [s.link_id, s]));
      setLinks((linksRes.data as LinkRow[]).map((l) => ({ ...l, stats: stats.get(l.id) ?? null })));
      setLoadError('');
    }
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const create = async (values: LinkFormValues) => {
    const { data, error } = await supabase.from('links').insert(values).select().single();
    if (error) return friendlyError(error);
    setShowForm(null);
    setView('mine');
    setHighlight((data as LinkRow).id);
    await load();
    return null;
  };

  const createdBatch = async (batch: string) => {
    setShowForm(null);
    await load();
    setView(batch);
  };

  /** Lotes en orden de creación (el más nuevo primero), con cuántos llaveros tiene cada uno. */
  const batches = useMemo(() => {
    const map = new Map<string, number>();
    for (const l of links) if (l.batch) map.set(l.batch, (map.get(l.batch) ?? 0) + 1);
    return [...map.entries()];
  }, [links]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const inView = links
      .filter((l) => (view === 'mine' ? !l.batch : l.batch === view))
      .sort((a, b) => (view === 'mine' ? 0 : a.title.localeCompare(b.title, 'es', { numeric: true })));
    if (!q) return inView;
    return inView.filter((l) =>
      [l.title, l.client ?? '', l.code, l.destination ?? '', l.page?.title ?? '', l.pin ?? ''].some((v) => v.toLowerCase().includes(q)),
    );
  }, [links, query, view]);

  const totals = useMemo(
    () => ({
      active: links.filter((l) => l.active).length,
      scans: links.reduce((n, l) => n + (l.stats?.total ?? 0), 0),
    }),
    [links],
  );

  return (
    <div className="dashboard">
      <section className="dashboard__head">
        <div>
          <h1>Enlaces dinámicos</h1>
          <p className="admin__muted">
            Cada enlace tiene un QR y una dirección para NFC. Cambia el destino cuando quieras: la pieza impresa no se toca.
          </p>
        </div>
        <dl className="dashboard__totals">
          <div>
            <dt>Enlaces activos</dt>
            <dd>{totals.active}</dd>
          </div>
          <div>
            <dt>Escaneos totales</dt>
            <dd>{totals.scans}</dd>
          </div>
        </dl>
      </section>

      <div className="dashboard__bar">
        <input
          type="search"
          className="dashboard__search"
          placeholder="Buscar por nombre, cliente o código…"
          aria-label="Buscar enlaces"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setShowForm((v) => (v === 'link' ? null : 'link'))}
          aria-expanded={showForm === 'link'}
        >
          {showForm === 'link' ? 'Cancelar' : '+ Nuevo enlace'}
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setShowForm((v) => (v === 'batch' ? null : 'batch'))}
          aria-expanded={showForm === 'batch'}
        >
          + Lote de llaveros
        </button>
      </div>

      {showForm === 'link' && (
        <div className="admin-card">
          <h2 className="admin-card__title">Nuevo enlace</h2>
          <LinkForm submitLabel="Crear enlace y QR" onSubmit={create} allowCode />
        </div>
      )}
      {showForm === 'batch' && (
        <div className="admin-card">
          <h2 className="admin-card__title">Nuevo lote de llaveros para vender</h2>
          <BatchForm onCreated={createdBatch} onCancel={() => setShowForm(null)} />
        </div>
      )}

      <div className="dashboard__tabs" role="tablist" aria-label="Qué enlaces ver">
        <button type="button" role="tab" aria-selected={view === 'mine'} className="chip" onClick={() => setView('mine')}>
          Mis enlaces ({links.filter((l) => !l.batch).length})
        </button>
        {batches.map(([name, count]) => (
          <button key={name} type="button" role="tab" aria-selected={view === name} className="chip" onClick={() => setView(name)}>
            Lote: {name} ({count})
          </button>
        ))}
        <button type="button" role="tab" aria-selected={view === CUSTOMERS} className="chip" onClick={() => setView(CUSTOMERS)}>
          Clientes con plan
        </button>
        <button type="button" role="tab" aria-selected={view === CALC} className="chip" onClick={() => setView(CALC)}>
          Calculadora de precios
        </button>
        <button type="button" role="tab" aria-selected={view === SECURITY} className="chip" onClick={() => setView(SECURITY)}>
          Seguridad
        </button>
        <button type="button" role="tab" aria-selected={view === SOCIAL} className="chip" onClick={() => setView(SOCIAL)}>
          Respuestas en redes
        </button>
      </div>

      {loading && <p className="admin__muted">Cargando enlaces…</p>}
      {loadError && (
        <p className="admin-error" role="alert">
          No se pudieron cargar los enlaces: {loadError}
        </p>
      )}
      {view !== CUSTOMERS && view !== CALC && view !== SECURITY && view !== SOCIAL && !loading && !loadError && links.length === 0 && (
        <div className="admin-card admin-empty">
          <img src="/brand/paquito.webp" alt="" width={311} height={420} />
          <p>Todavía no hay enlaces. Crea el primero con “+ Nuevo enlace”.</p>
        </div>
      )}
      {view !== CUSTOMERS && view !== CALC && view !== SECURITY && view !== SOCIAL && !loading && links.length > 0 && filtered.length === 0 && (
        <p className="admin__muted">{query ? `Ningún enlace coincide con “${query}”.` : 'Aquí todavía no hay enlaces.'}</p>
      )}

      {view === SOCIAL ? (
        <SocialAuto />
      ) : view === SECURITY ? (
        <Security />
      ) : view === CALC ? (
        <CostCalculator />
      ) : view === CUSTOMERS ? (
        <Customers />
      ) : view === 'mine' ? (
        <ul className="link-list">
          {filtered.map((l) => (
            <li key={l.id}>
              <LinkCard link={l} onChanged={load} highlight={highlight === l.id} />
            </li>
          ))}
        </ul>
      ) : (
        filtered.length > 0 && <BatchView batch={view} links={filtered} onChanged={load} />
      )}
    </div>
  );
}
