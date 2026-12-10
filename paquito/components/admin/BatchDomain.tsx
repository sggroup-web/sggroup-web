'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { normalizeDomain } from '@/lib/domains';
import { SITE } from '@/lib/site';
import { api } from '@/components/account/api';
import { DnsTable, isOwnSubdomain, type DomainStatus } from '@/components/account/DomainPanel';
import '@/components/hub/myqr.css';
import '@/components/hub/account.css';

type BatchDomainRow = { domain: string; verified: boolean; status: DomainStatus | null };

const ERRORS: Record<string, string> = {
  invalid: `Ese dominio no es válido. Escríbelo así: qr.negocio.com o negocio.${SITE.domain}`,
  in_use: 'Ese dominio ya está conectado en otro lote, en la cuenta de un cliente o en otro sitio.',
  domains_off: 'Falta activar la conexión de dominios: agrega VERCEL_API_TOKEN y VERCEL_PROJECT_ID en Vercel (ver docs/PLANES-QR.md).',
  server_key: 'Falta la clave secreta de Supabase en Vercel (SUPABASE_SECRET_KEY).',
  auth: 'Tu sesión expiró. Vuelve a entrar al panel.',
};

/** "Conjunto Krollo" → "conjunto-krollo" (para sugerir conjunto-krollo.paquitolife3d.com.mx). */
const slugName = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40) || 'cliente';

/** El más reciente que ya funciona: es el que usan las descargas. */
const newestReady = (rows: BatchDomainRow[]) => [...rows].reverse().find((d) => d.verified)?.domain ?? null;

/**
 * Dominios de un lote de llaveros. Se pueden activar después de imprimirlos, y un lote puede tener varios:
 * al agregar uno nuevo, los llaveros impresos con el anterior siguen funcionando.
 * Avisa a BatchView cuál usar en las descargas.
 */
export function BatchDomain({ batch, onDomain }: { batch: string; onDomain: (domain: string | null) => void }) {
  const id = useId();
  const [session, setSession] = useState<Session | null>(null);
  const [rows, setRows] = useState<BatchDomainRow[] | null>(null);
  const [input, setInput] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const url = `/api/lote-dominio?lote=${encodeURIComponent(batch)}`;

  const load = useCallback(async () => {
    const s = (await getBrowserSupabase()?.auth.getSession())?.data.session ?? null;
    setSession(s);
    if (!s) return;
    setBusy(true);
    const r = await api(s, url);
    setBusy(false);
    if (!r.ok) {
      setRows([]);
      onDomain(null);
      return setError(ERRORS[String(r.body.error)] ?? 'No pudimos revisar los dominios. Intenta de nuevo.');
    }
    const list = (r.body.domains as BatchDomainRow[]) ?? [];
    setRows(list);
    setError('');
    onDomain(newestReady(list));
  }, [url, onDomain]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!session) return;
    const d = normalizeDomain(input, { allowOwnSubdomain: true });
    if (!d) return setError(ERRORS.invalid);
    setBusy(true);
    setError('');
    const r = await api(session, '/api/lote-dominio', { method: 'POST', body: JSON.stringify({ batch, domain: d }) });
    setBusy(false);
    if (!r.ok) return setError(ERRORS[String(r.body.error)] ?? 'No pudimos conectar el dominio. Intenta de nuevo.');
    setInput('');
    await load();
  };

  const remove = async (domain: string) => {
    if (!session) return;
    const ok = confirm(
      `¿Quitar ${domain}?\n\nLos llaveros impresos con ${domain} dejarán de funcionar. Los impresos con otra dirección siguen igual.`,
    );
    if (!ok) return;
    setBusy(true);
    const r = await api(session, `${url}&dominio=${encodeURIComponent(domain)}`, { method: 'DELETE' });
    setBusy(false);
    if (!r.ok) return setError('No pudimos quitar el dominio. Intenta de nuevo.');
    await load();
  };

  if (!session || !rows) return null;
  const current = newestReady(rows);
  const pending = rows.some((d) => !d.verified);
  const suggestion = `${slugName(batch)}.${SITE.domain}`;

  return (
    <details className="link-card__help batch__help batch-domain" open={rows.length > 0}>
      <summary>
        {rows.length === 0
          ? 'Activar dominio propio del cliente'
          : `Dominio del cliente: ${rows.map((d) => d.domain).join(', ')}${pending ? ' (falta configurar)' : ''}`}
      </summary>
      <div className="myqr account">
        <section className="myqr-card account-domain" aria-labelledby={`${id}-title`}>
          <h2 id={`${id}-title`} className="account__h2">
            Dominio propio del cliente
          </h2>

          {rows.map((d) => (
            <div key={d.domain} className="batch-domain__item">
              <p className="account-domain__name">
                <strong>{d.domain}</strong>{' '}
                {d.verified ? (
                  <span className="account-plan__state account-plan__state--ok">Funcionando</span>
                ) : (
                  <span className="account-plan__state">Falta configurar</span>
                )}{' '}
                {d.domain === current && rows.length > 1 && <span className="account-plan__state">Se usa en las descargas</span>}
              </p>
              {!d.verified && d.status && (
                <>
                  <p className="myqr__muted">
                    {isOwnSubdomain(d.domain) ? (
                      <>
                        Agrega este registro en <strong>Hostinger → Dominios → {SITE.domain} → DNS</strong>.
                      </>
                    ) : (
                      <>
                        Pídele al cliente (o entra tú) a donde se compró el dominio, busca <strong>DNS</strong> y agrega este
                        registro.
                      </>
                    )}{' '}
                    Puede tardar desde unos minutos hasta unas horas en funcionar.
                  </p>
                  <DnsTable status={d.status} />
                </>
              )}
              <div className="account__row">
                <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => remove(d.domain)} disabled={busy}>
                  Quitar {d.domain}
                </button>
              </div>
            </div>
          ))}

          {pending && (
            <div className="account__row">
              <button type="button" className="btn btn--primary btn--sm" onClick={load} disabled={busy}>
                {busy ? 'Revisando…' : 'Ya lo agregué, revisar'}
              </button>
            </div>
          )}

          {current && (
            <p className="myqr__muted">
              ¡Listo! Los .zip que descargues ahora usan <strong>{current}</strong>. Los llaveros que ya imprimiste con{' '}
              {rows.length > 1 ? 'cualquiera de estas direcciones o con ' : ''}
              {SITE.domain} siguen funcionando igual.
            </p>
          )}

          <form onSubmit={add} noValidate className="account-domain__form">
            {rows.length === 0 ? (
              <p className="myqr__muted">
                Si el cliente quiere que sus QR usen su dominio, escríbelo aquí. Puedes hacerlo aunque los llaveros ya estén
                impresos: los que ya imprimiste siguen funcionando con <strong>{SITE.domain}</strong> (esa dirección va dentro del
                QR y no se puede cambiar), y los que imprimas de nuevo o el NFC que vuelvas a grabar usarán su dominio.
              </p>
            ) : (
              <p className="myqr__muted">
                ¿El cliente compró después su propio dominio? Agrégalo aquí: <strong>los que ya tiene siguen funcionando</strong>,
                así los llaveros ya impresos no se pierden y los nuevos usan el dominio nuevo.
              </p>
            )}
            <p className="myqr__muted">
              Su propio dominio solo sirve si <strong>ya lo compraron</strong>. Si no tienen, usa uno gratis con su nombre dentro
              del tuyo, por ejemplo <strong>{suggestion}</strong> (el registro DNS lo agregas tú en Hostinger).
            </p>
            <div className="field">
              <label htmlFor={`${id}-domain`}>{rows.length === 0 ? 'Dominio' : 'Agregar otro dominio'}</label>
              <input
                id={`${id}-domain`}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={suggestion}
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

          {error && (
            <p className="myqr-error" role="alert">
              {error}
            </p>
          )}
        </section>
      </div>
    </details>
  );
}
