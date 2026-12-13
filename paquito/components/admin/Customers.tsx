'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { PLANS, planById } from '@/lib/plans';
import { SITE } from '@/lib/site';
import { normalizeDomain } from '@/lib/domains';
import { api } from '@/components/account/api';
import { friendlyError } from './Dashboard';
import { PaymentsSetup } from './PaymentsSetup';
import { EmailSetup } from './EmailSetup';

type Customer = {
  user_id: string;
  email: string;
  created_at: string;
  plan_id: string | null;
  status: string | null;
  provider: 'stripe' | 'mercadopago' | null;
  next_payment_at: string | null;
  qr_count: number;
  domain: string | null;
  domain_verified: boolean | null;
};

const STATUS: Record<string, string> = {
  authorized: 'Activo',
  pending: 'Pago pendiente',
  paused: 'En pausa (no se cobró)',
  cancelled: 'Cancelado',
};

const PROVIDER = { stripe: 'Tarjeta (Stripe)', mercadopago: 'Mercado Pago' } as const;

const fmt = (d: string | null) => (d ? new Date(d).toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

/** Clientes que crearon cuenta en «Mi QR», con su plan. Permite activar un plan a mano (pago en efectivo, cortesía…). */
export function Customers() {
  return (
    <div className="customers">
      <PaymentsSetup />
      <EmailSetup />
      <CustomerList />
    </div>
  );
}

function CustomerList() {
  const supabase = getBrowserSupabase()!;
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('admin_customers');
    if (error) return setError(friendlyError(error));
    setRows(data as Customer[]);
    setError('');
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const setPlan = async (c: Customer, plan: string) => {
    const label = plan ? `el plan ${planById(plan)?.name}` : 'quitar el plan';
    if (!confirm(`¿${plan ? 'Activar' : ''} ${label} a ${c.email}?${c.provider && c.status !== 'cancelled' ? `\n\nOjo: este cliente paga con ${PROVIDER[c.provider]}. Cambiarlo aquí no cancela su cobro allá.` : ''}`)) return;
    setBusy(c.user_id);
    const { error } = await supabase.rpc('admin_set_plan', { p_user: c.user_id, p_plan: plan || null });
    setBusy(null);
    if (error) return setError(friendlyError(error));
    await load();
  };

  if (error)
    return (
      <p className="admin-error" role="alert">
        {error}
      </p>
    );
  if (!rows) return <p className="admin__muted">Cargando clientes…</p>;
  if (rows.length === 0)
    return (
      <div className="admin-card">
        <p className="admin__muted">
          Todavía no hay clientes. Cuando alguien cree su cuenta en <strong>Mi QR</strong> (página principal) aparecerá aquí.
        </p>
      </div>
    );

  return (
    <div className="batch__table-wrap">
      <table className="batch__table">
        <thead>
          <tr>
            <th>Correo</th>
            <th>Plan</th>
            <th>Estado</th>
            <th>QR</th>
            <th>Dominio</th>
            <th>Próximo cobro</th>
            <th>Cambiar plan</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((c) => (
            <tr key={c.user_id}>
              <td>
                {c.email}
                <br />
                <small className="admin__muted">desde {fmt(c.created_at)}</small>
              </td>
              <td>{planById(c.plan_id)?.name ?? '—'}</td>
              <td>
                {c.status ? STATUS[c.status] ?? c.status : 'Gratis (2 QR)'}
                {c.status && <small className="admin__muted"> · {c.provider ? PROVIDER[c.provider] : 'a mano'}</small>}
              </td>
              <td>{c.qr_count}</td>
              <td>
                <DomainCell c={c} onChanged={load} />
              </td>
              <td>{c.status === 'authorized' ? fmt(c.next_payment_at) : '—'}</td>
              <td>
                <select
                  aria-label={`Plan de ${c.email}`}
                  value={c.status === 'authorized' ? (c.plan_id ?? '') : ''}
                  disabled={busy === c.user_id}
                  onChange={(e) => setPlan(c, e.target.value)}
                >
                  <option value="">Sin plan</option>
                  {PLANS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const DOMAIN_ERRORS: Record<string, string> = {
  invalid: `No es válido. Escríbelo así: negocio.${SITE.domain}`,
  in_use: 'Ese dominio ya lo usa otro cliente o lote.',
  plan: 'El cliente necesita el plan Marca propia activo.',
  has_domain: 'Este cliente ya tiene un dominio.',
  domains_off: 'Falta activar los dominios (claves de Vercel).',
};

/**
 * Columna "Dominio": muestra el dominio del cliente y, si tiene Marca propia y no compró dominio,
 * permite asignarle uno gratis dentro del nuestro (ej. tunegocio.paquitolife3d.com.mx).
 */
function DomainCell({ c, onChanged }: { c: Customer; onChanged: () => Promise<void> }) {
  const [input, setInput] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const own = c.domain?.endsWith(`.${SITE.domain}`);

  const call = async (init?: RequestInit) => {
    const { data } = await getBrowserSupabase()!.auth.getSession();
    if (!data.session) return null;
    return api(data.session, init ? '/api/cliente-dominio' : `/api/cliente-dominio?usuario=${c.user_id}`, init);
  };

  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = normalizeDomain(input, { allowOwnSubdomain: true });
    if (!d) return setMsg(DOMAIN_ERRORS.invalid);
    setBusy(true);
    setMsg('');
    const r = await call({ method: 'POST', body: JSON.stringify({ user_id: c.user_id, domain: d }) });
    setBusy(false);
    if (!r?.ok) return setMsg(DOMAIN_ERRORS[String(r?.body.error)] ?? 'No se pudo asignar. Intenta de nuevo.');
    setInput('');
    await onChanged();
  };

  const check = async () => {
    setBusy(true);
    const r = await call();
    setBusy(false);
    if (!r?.ok) return setMsg(DOMAIN_ERRORS[String(r?.body.error)] ?? 'No se pudo revisar.');
    setMsg((r.body.status as { ready?: boolean } | null)?.ready ? '' : 'Todavía no funciona. Puede tardar unos minutos.');
    await onChanged();
  };

  if (c.domain)
    return (
      <>
        {c.domain}
        {!c.domain_verified && (
          <>
            <br />
            <small className="admin__muted">
              Falta DNS
              {own ? (
                <>
                  : en Hostinger agrega CNAME <code>{c.domain.slice(0, -(SITE.domain.length + 1))}</code> →{' '}
                  <code>cname.vercel-dns.com</code>
                </>
              ) : (
                ' (lo agrega el cliente donde compró su dominio)'
              )}
            </small>
            <br />
            <button type="button" className="btn btn--ghost btn--sm" onClick={check} disabled={busy}>
              {busy ? 'Revisando…' : 'Revisar'}
            </button>
          </>
        )}
        {msg && (
          <>
            <br />
            <small className="admin__muted">{msg}</small>
          </>
        )}
      </>
    );

  if (c.plan_id !== 'marca' || c.status !== 'authorized') return <>—</>;
  const suggestion = `${(c.email.split('@')[0] || 'cliente').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente'}.${SITE.domain}`;
  return (
    <form onSubmit={assign} className="customers__domain">
      <small className="admin__muted">Sin dominio propio: asígnale uno.</small>
      <input
        aria-label={`Dominio para ${c.email}`}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        placeholder={suggestion}
        autoCapitalize="off"
        spellCheck={false}
      />
      <button type="submit" className="btn btn--primary btn--sm" disabled={busy || !input.trim()}>
        {busy ? 'Asignando…' : 'Asignar'}
      </button>
      {msg && <small className="admin__muted">{msg}</small>}
    </form>
  );
}
