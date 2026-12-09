'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { normalizeDomain } from '@/lib/domains';
import { waLink } from '@/lib/site';
import { api } from './api';

export type DomainRow = { domain: string; verified: boolean };

type Status = {
  ready: boolean;
  dns: { type: string; name: string; value: string };
  verification: { type: string; domain: string; value: string }[];
};

const ERRORS: Record<string, string> = {
  invalid: 'Ese dominio no es válido. Escríbelo así: qr.tunegocio.com',
  in_use: 'Ese dominio ya está conectado en otra cuenta o en otro sitio.',
  plan: 'El dominio propio es parte del plan Marca propia.',
  domains_off: 'La conexión automática de dominios todavía no está activada. Escríbenos por WhatsApp y lo conectamos por ti.',
};

/** Plan Marca propia: el cliente conecta su dominio (ej. qr.sunegocio.com) para que sus QR lo usen. */
export function DomainPanel({
  session,
  initial,
  onChanged,
}: {
  session: Session;
  initial: DomainRow | null;
  onChanged: () => Promise<unknown>;
}) {
  const id = useId();
  const [domain, setDomain] = useState(initial?.domain ?? null);
  const [status, setStatus] = useState<Status | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    setBusy(true);
    const r = await api(session, '/api/dominio');
    setBusy(false);
    if (!r.ok) return setError(ERRORS[String(r.body.error)] ?? 'No pudimos revisar tu dominio. Intenta de nuevo.');
    setError('');
    setDomain((r.body.domain as string) ?? null);
    setStatus((r.body.status as Status) ?? null);
    if ((r.body.status as Status | null)?.ready !== initial?.verified) await onChanged();
  }, [session, initial?.verified, onChanged]);

  useEffect(() => {
    if (initial?.domain) check();
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = normalizeDomain(input);
    if (!d) return setError(ERRORS.invalid);
    setBusy(true);
    setError('');
    const r = await api(session, '/api/dominio', { method: 'POST', body: JSON.stringify({ domain: d }) });
    setBusy(false);
    if (!r.ok) return setError(ERRORS[String(r.body.error)] ?? 'No pudimos conectar tu dominio. Intenta de nuevo.');
    setDomain(r.body.domain as string);
    setStatus(r.body.status as Status);
    setInput('');
    await onChanged();
  };

  const remove = async () => {
    if (!confirm(`¿Quitar ${domain}? Los QR impresos con ese dominio dejarán de funcionar.`)) return;
    setBusy(true);
    const r = await api(session, '/api/dominio', { method: 'DELETE' });
    setBusy(false);
    if (!r.ok) return setError('No pudimos quitar el dominio. Intenta de nuevo.');
    setDomain(null);
    setStatus(null);
    await onChanged();
  };

  return (
    <section className="myqr-card account-domain" aria-labelledby="domain-title">
      <h2 id="domain-title" className="account__h2">
        Tu dominio propio
      </h2>

      {!domain ? (
        <form onSubmit={connect} noValidate className="account-domain__form">
          <p className="myqr__muted">
            Así tus QR se ven como <strong>qr.tunegocio.com/menu</strong> en lugar de nuestra dirección. Necesitas tener un dominio
            (lo compras en GoDaddy, Hostinger, Google, etc.). Te recomendamos usar un subdominio como <strong>qr.</strong>
          </p>
          <div className="field">
            <label htmlFor={`${id}-domain`}>Dominio</label>
            <input
              id={`${id}-domain`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="qr.tunegocio.com"
              autoCapitalize="off"
              autoCorrect="off"
              spellCheck={false}
              inputMode="url"
            />
          </div>
          <button type="submit" className="btn btn--primary btn--block" disabled={busy || !input.trim()}>
            {busy ? 'Conectando…' : 'Conectar dominio'}
          </button>
        </form>
      ) : (
        <>
          <p className="account-domain__name">
            <strong>{domain}</strong>{' '}
            {status?.ready ? (
              <span className="account-plan__state account-plan__state--ok">Funcionando</span>
            ) : (
              <span className="account-plan__state">Falta configurar</span>
            )}
          </p>

          {status?.ready ? (
            <p className="myqr__muted">
              ¡Listo! Tus QR ya usan <strong>{domain}</strong>. Descárgalos de nuevo para imprimir la versión con tu dominio (los que ya
              imprimiste con nuestra dirección siguen funcionando).
            </p>
          ) : (
            status && (
              <>
                <p className="myqr__muted">
                  Entra a donde compraste tu dominio, busca <strong>DNS</strong> y agrega este registro. Puede tardar desde unos
                  minutos hasta unas horas en funcionar.
                </p>
                <table className="account-dns">
                  <thead>
                    <tr>
                      <th>Tipo</th>
                      <th>Nombre</th>
                      <th>Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{status.dns.type}</td>
                      <td>{status.dns.name}</td>
                      <td>{status.dns.value}</td>
                    </tr>
                    {status.verification.map((v) => (
                      <tr key={v.domain + v.value}>
                        <td>{v.type}</td>
                        <td>{v.domain}</td>
                        <td>{v.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )
          )}

          <div className="account__row">
            {!status?.ready && (
              <button type="button" className="btn btn--primary btn--sm" onClick={check} disabled={busy}>
                {busy ? 'Revisando…' : 'Ya lo agregué, revisar'}
              </button>
            )}
            <a
              className="btn btn--ghost btn--sm"
              href={waLink(`Hola Paquito life 3D, necesito ayuda para conectar mi dominio ${domain}.`)}
              target="_blank"
              rel="noopener noreferrer"
            >
              Pedir ayuda
            </a>
            <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={remove} disabled={busy}>
              Quitar dominio
            </button>
          </div>
        </>
      )}

      {error && (
        <p className="myqr-error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
