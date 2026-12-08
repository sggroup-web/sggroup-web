'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import type { LinkRow, LinkStats } from '@/lib/links';
import { LinkForm, type LinkFormValues } from './LinkForm';
import { LinkCard } from './LinkCard';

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
  const [showForm, setShowForm] = useState(false);
  const [highlight, setHighlight] = useState<string | null>(null);

  const load = useCallback(async () => {
    const [linksRes, statsRes] = await Promise.all([
      supabase.from('links').select('*').order('created_at', { ascending: false }),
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
    setShowForm(false);
    setHighlight((data as LinkRow).id);
    await load();
    return null;
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return links;
    return links.filter((l) =>
      [l.title, l.client ?? '', l.code, l.destination].some((v) => v.toLowerCase().includes(q)),
    );
  }, [links, query]);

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
        <button type="button" className="btn btn--primary" onClick={() => setShowForm((v) => !v)} aria-expanded={showForm}>
          {showForm ? 'Cancelar' : '+ Nuevo enlace'}
        </button>
      </div>

      {showForm && (
        <div className="admin-card">
          <h2 className="admin-card__title">Nuevo enlace</h2>
          <LinkForm submitLabel="Crear enlace y QR" onSubmit={create} allowCode />
        </div>
      )}

      {loading && <p className="admin__muted">Cargando enlaces…</p>}
      {loadError && (
        <p className="admin-error" role="alert">
          No se pudieron cargar los enlaces: {loadError}
        </p>
      )}
      {!loading && !loadError && links.length === 0 && (
        <div className="admin-card admin-empty">
          <img src="/brand/paquito.webp" alt="" width={311} height={420} />
          <p>Todavía no hay enlaces. Crea el primero con “+ Nuevo enlace”.</p>
        </div>
      )}
      {!loading && links.length > 0 && filtered.length === 0 && (
        <p className="admin__muted">Ningún enlace coincide con “{query}”.</p>
      )}

      <ul className="link-list">
        {filtered.map((l) => (
          <li key={l.id}>
            <LinkCard link={l} onChanged={load} highlight={highlight === l.id} />
          </li>
        ))}
      </ul>
    </div>
  );
}
