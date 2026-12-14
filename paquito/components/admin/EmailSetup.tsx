'use client';

import { useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';

async function call(method: 'GET' | 'POST') {
  const { data } = await getBrowserSupabase()!.auth.getSession();
  const res = await fetch('/api/avisos/prueba', { method, headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` } });
  return { ok: res.ok, body: (await res.json().catch(() => ({}))) as Record<string, unknown> };
}

/** Cuadro "Correos" del panel: si las claves están puestas y un botón para mandarte un ejemplo de cada aviso. */
export function EmailSetup() {
  const [status, setStatus] = useState<{ email: boolean; cron: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    call('GET').then((r) => r.ok && setStatus(r.body as { email: boolean; cron: boolean }));
  }, []);

  const test = async () => {
    setBusy(true);
    setMsg(null);
    const r = await call('POST');
    setBusy(false);
    setMsg(
      r.ok
        ? {
            ok: true,
            text: `Listo: te mandamos 3 correos de prueba a ${String(r.body.to)}. Si no los ves en unos minutos, revisa en «Spam» o «Promociones».`,
          }
        : { ok: false, text: `No se pudo mandar: ${String(r.body.message ?? r.body.error ?? 'error')}` },
    );
  };

  if (!status) return null;
  return (
    <section className="admin-card pay-setup" aria-labelledby="email-setup-title">
      <h2 id="email-setup-title" className="admin-card__title">
        Correos a clientes
      </h2>
      <ul className="pay-setup__list">
        <li className={`pay-setup__item${status.email ? ' is-ok' : ''}`}>
          <span aria-hidden="true">{status.email ? '✓' : '•'}</span> Clave de Resend{' '}
          {status.email ? (
            ''
          ) : (
            <>
              — falta <code>RESEND_API_KEY</code> en Vercel
            </>
          )}
        </li>
        <li className={`pay-setup__item${status.cron ? ' is-ok' : ''}`}>
          <span aria-hidden="true">{status.cron ? '✓' : '•'}</span> Envío automático diario{' '}
          {status.cron ? (
            ''
          ) : (
            <>
              — falta <code>CRON_SECRET</code> en Vercel
            </>
          )}
        </li>
      </ul>
      {status.email && (
        <button type="button" className="btn btn--primary" onClick={test} disabled={busy}>
          {busy ? 'Mandando…' : 'Mandarme correos de prueba'}
        </button>
      )}
      <p className="admin__muted">
        La prueba te manda a ti un ejemplo del resumen semanal, uno de logro y uno de «no pudimos cobrar», con datos inventados (dicen «[Prueba]»). A
        tus clientes se les mandan solos: los logros cualquier día, el resumen los lunes en la mañana y el de cobro en cuanto falla un pago.
      </p>
      {msg && (
        <p className={msg.ok ? 'admin__muted' : 'admin-error'} role="status">
          {msg.text}
        </p>
      )}
    </section>
  );
}
