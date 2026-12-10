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

const BATCH_ERRORS: Record<string, string> = {
  invalid: 'Ese dominio no es válido. Escríbelo así: qr.negocio.com o krollo.paquitolife3d.com.mx',
  in_use: 'Ese dominio ya está conectado en otro lote, en la cuenta de un cliente o en otro sitio.',
  domains_off: 'Falta activar la conexión de dominios: agrega VERCEL_API_TOKEN y VERCEL_PROJECT_ID en Vercel (ver docs/PLANES-QR.md).',
  server_key: 'Falta la clave secreta de Supabase en Vercel (SUPABASE_SECRET_KEY).',
  auth: 'Tu sesión expiró. Vuelve a entrar al panel.',
};

/**
 * Dominio propio (ej. qr.sunegocio.com) para que los QR lo usen.
 * - Cliente con plan Marca propia: /api/dominio.
 * - Administrador, para un lote de llaveros (batch): /api/lote-dominio.
 */
export function DomainPanel({
  session,
  initial,
  onChanged,
  batch,
}: {
  session: Session;
  initial: DomainRow | null;
  onChanged: () => Promise<unknown>;
  batch?: string;
}) {
  const id = useId();
  const forBatch = batch !== undefined;
  const url = forBatch ? `/api/lote-dominio?lote=${encodeURIComponent(batch)}` : '/api/dominio';
  const errors = forBatch ? { ...ERRORS, ...BATCH_ERRORS } : ERRORS;
  const [domain, setDomain] = useState(initial?.domain ?? null);
  const [status, setStatus] = useState<Status | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const check = useCallback(async () => {
    setBusy(true);
    const r = await api(session, url);
    setBusy(false);
    if (!r.ok) return setError(errors[String(r.body.error)] ?? 'No pudimos revisar tu dominio. Intenta de nuevo.');
    setError('');
    setDomain((r.body.domain as string) ?? null);
    setStatus((r.body.status as Status) ?? null);
    if ((r.body.status as Status | null)?.ready !== initial?.verified) await onChanged();
  }, [session, url, initial?.verified, onChanged]);

  useEffect(() => {
    if (initial?.domain) check();
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const connect = async (e: React.FormEvent) => {
    e.preventDefault();
    const d = normalizeDomain(input, { allowOwnSubdomain: forBatch });
    if (!d) return setError(errors.invalid);
    setBusy(true);
    setError('');
    const r = await api(session, url, { method: 'POST', body: JSON.stringify({ domain: d, batch }) });
    setBusy(false);
    if (!r.ok) return setError(errors[String(r.body.error)] ?? 'No pudimos conectar tu dominio. Intenta de nuevo.');
    setDomain(r.body.domain as string);
    setStatus(r.body.status as Status);
    setInput('');
    await onChanged();
  };

  const remove = async () => {
    if (!confirm(`¿Quitar ${domain}? Los QR impresos con ese dominio dejarán de funcionar.`)) return;
    setBusy(true);
    const r = await api(session, url, { method: 'DELETE' });
    setBusy(false);
    if (!r.ok) return setError('No pudimos quitar el dominio. Intenta de nuevo.');
    setDomain(null);
    setStatus(null);
    await onChanged();
  };

  return (
    <section className="myqr-card account-domain" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="account__h2">
        {forBatch ? 'Dominio propio del cliente' : 'Tu dominio propio'}
      </h2>

      {!domain ? (
        <form onSubmit={connect} noValidate className="account-domain__form">
          {forBatch ? (
            <p className="myqr__muted">
              Si el cliente de este lote quiere que sus QR usen su dominio (ej. <strong>qr.negocio.com</strong>), escríbelo aquí.
              Puedes hacerlo aunque los llaveros ya estén impresos: los que ya imprimiste siguen funcionando con{' '}
              <strong>paquitolife3d.com.mx</strong> (esa dirección va dentro del QR y no se puede cambiar), y los que imprimas
              de nuevo o el NFC que vuelvas a grabar usarán su dominio.
              <br />
              ¿El cliente no tiene dominio? Usa uno gratis con su nombre dentro del tuyo, por ejemplo{' '}
              <strong>krollo.paquitolife3d.com.mx</strong>: el registro DNS lo agregas tú en Hostinger.
            </p>
          ) : (
            <p className="myqr__muted">
              Así tus QR se ven como <strong>qr.tunegocio.com/menu</strong> en lugar de nuestra dirección. Necesitas tener un
              dominio (lo compras en GoDaddy, Hostinger, Google, etc.). Te recomendamos usar un subdominio como{' '}
              <strong>qr.</strong>
            </p>
          )}
          <div className="field">
            <label htmlFor={`${id}-domain`}>Dominio</label>
            <input
              id={`${id}-domain`}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={forBatch ? 'qr.negocio.com' : 'qr.tunegocio.com'}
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
            forBatch ? (
              <p className="myqr__muted">
                ¡Listo! Los llaveros de este lote ya funcionan en <strong>{domain}</strong>. Vuelve a descargar el .zip para
                imprimir los QR con su dominio y graba ese enlace en el NFC. Los que ya imprimiste con paquitolife3d.com.mx siguen
                funcionando igual.
              </p>
            ) : (
              <p className="myqr__muted">
                ¡Listo! Tus QR ya usan <strong>{domain}</strong>. Descárgalos de nuevo para imprimir la versión con tu dominio (los
                que ya imprimiste con nuestra dirección siguen funcionando).
              </p>
            )
          ) : (
            status && (
              <>
                <p className="myqr__muted">
                  {forBatch ? 'Pídele al cliente (o entra tú) a' : 'Entra a'} donde se compró el dominio, busca{' '}
                  <strong>DNS</strong> y agrega este registro. Puede tardar desde unos minutos hasta unas horas en funcionar.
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
            {!forBatch && (
              <a
                className="btn btn--ghost btn--sm"
                href={waLink(`Hola Paquito life 3D, necesito ayuda para conectar mi dominio ${domain}.`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                Pedir ayuda
              </a>
            )}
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
