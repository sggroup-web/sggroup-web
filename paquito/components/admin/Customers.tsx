'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { PLANS, planById } from '@/lib/plans';
import { friendlyError } from './Dashboard';
import { PaymentsSetup } from './PaymentsSetup';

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
                {c.status ? STATUS[c.status] ?? c.status : 'Sin plan'}
                {c.status && <small className="admin__muted"> · {c.provider ? PROVIDER[c.provider] : 'a mano'}</small>}
              </td>
              <td>{c.qr_count}</td>
              <td>{c.domain ?? '—'}</td>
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
