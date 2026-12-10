'use client';

import { useCallback, useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

type Status = {
  serverKey: boolean;
  stripe: boolean;
  stripeMode: 'test' | 'live' | null;
  stripeConnected: boolean;
  mercadopago: boolean;
  domains: boolean;
};

async function call(method: 'GET' | 'POST') {
  const { data } = await getBrowserSupabase()!.auth.getSession();
  const res = await fetch('/api/stripe/setup', {
    method,
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  });
  return { ok: res.ok, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

const Item = ({ ok, children }: { ok: boolean; children: React.ReactNode }) => (
  <li className={`pay-setup__item${ok ? ' is-ok' : ''}`}>
    <span aria-hidden="true">{ok ? '✓' : '•'}</span> {children}
  </li>
);

/** Cuadro "Cobros" del panel: qué falta para cobrar y botón para conectar Stripe solo. */
export function PaymentsSetup() {
  const [status, setStatus] = useState<Status | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const load = useCallback(async () => {
    const r = await call('GET');
    if (r.ok) setStatus(r.body as unknown as Status);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const connect = async () => {
    setBusy(true);
    setMsg('');
    const r = await call('POST');
    setBusy(false);
    if (r.ok) {
      setMsg('¡Listo! Stripe quedó conectado: ya avisa a tu página de cada pago y tus clientes pueden cambiar su tarjeta.');
      await load();
    } else {
      setMsg(`No se pudo conectar: ${String(r.body.message ?? r.body.error ?? 'error')}. Revisa que la clave de Stripe esté bien copiada.`);
    }
  };

  if (!status) return null;
  const ready = status.serverKey && status.stripe && status.stripeConnected;

  return (
    <section className="admin-card pay-setup" aria-labelledby="pay-setup-title">
      <h2 id="pay-setup-title" className="admin-card__title">
        Cobros {ready && <span className="pay-setup__badge">{status.stripeMode === 'test' ? 'Stripe en modo PRUEBA' : 'Stripe activo'}</span>}
      </h2>
      <ul className="pay-setup__list">
        <Item ok={status.serverKey}>
          Clave del servidor de Supabase {status.serverKey ? '' : <>— falta <code>SUPABASE_SECRET_KEY</code> en Vercel</>}
        </Item>
        <Item ok={status.stripe}>
          Clave de Stripe {status.stripe ? `(${status.stripeMode === 'test' ? 'prueba' : 'real'})` : <>— falta <code>STRIPE_SECRET_KEY</code> en Vercel</>}
        </Item>
        <Item ok={status.stripeConnected}>Stripe conectado (aviso de pagos y página para cambiar tarjeta)</Item>
        <Item ok={status.mercadopago}>Mercado Pago (opcional)</Item>
        <Item ok={status.domains}>Dominios propios automáticos (opcional)</Item>
      </ul>
      {status.serverKey && status.stripe && (
        <button type="button" className="btn btn--primary" onClick={connect} disabled={busy}>
          {busy ? 'Conectando…' : status.stripeConnected ? 'Volver a conectar Stripe' : 'Conectar Stripe automáticamente'}
        </button>
      )}
      {status.stripeMode === 'test' && status.stripeConnected && (
        <p className="admin__muted">
          Modo prueba: paga con la tarjeta 4242 4242 4242 4242 (fecha futura y cualquier CVC). Cuando todo funcione, cambia
          <code> STRIPE_SECRET_KEY</code> por la clave real, haz Redeploy y vuelve a presionar este botón.
        </p>
      )}
      {msg && (
        <p className={ready ? 'admin__muted' : 'admin-error'} role="status">
          {msg}
        </p>
      )}
    </section>
  );
}
