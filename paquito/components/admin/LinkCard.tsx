'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { formatPin, perksLabel, perksUntil, shortUrl } from '@/lib/links';
import { describeTarget, hasTarget } from '@/lib/destinations';
import { buildQrSvg, downloadBlob, qrPngDataUrl } from '@/lib/qr';
import type { LinkWithStats } from './Dashboard';
import { friendlyError } from './Dashboard';
import { LinkForm, type LinkFormValues } from './LinkForm';
import { ScanStats } from '@/components/account/ScanStats';

const dateFmt = new Intl.DateTimeFormat('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
const dateOnly = new Intl.DateTimeFormat('es-MX', { dateStyle: 'long' });

export function LinkCard({ link, onChanged, highlight }: { link: LinkWithStats; onChanged: () => Promise<void>; highlight?: boolean }) {
  const supabase = getBrowserSupabase()!;
  const [editing, setEditing] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState<'qr' | 'nfc' | 'pin' | null>(null);
  const ref = useRef<HTMLElement>(null);

  const qrUrl = shortUrl(link.code, 'qr');
  const nfcUrl = shortUrl(link.code, 'nfc');
  const previewSvg = useMemo(() => buildQrSvg(qrUrl), [qrUrl]);

  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [highlight]);

  const copy = async (which: 'qr' | 'nfc' | 'pin') => {
    await navigator.clipboard.writeText(which === 'qr' ? qrUrl : which === 'nfc' ? nfcUrl : formatPin(link.pin ?? ''));
    setCopied(which);
    setTimeout(() => setCopied(null), 1800);
  };

  const save = async (values: LinkFormValues) => {
    const { error } = await supabase.from('links').update(values).eq('id', link.id);
    if (error) return friendlyError(error);
    setEditing(false);
    await onChanged();
    return null;
  };

  const toggle = async () => {
    setBusy(true);
    const { error } = await supabase.from('links').update({ active: !link.active }).eq('id', link.id);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    await onChanged();
  };

  const remove = async () => {
    const ok = window.confirm(
      `¿Eliminar “${link.title}”?\n\nLas piezas que ya tienen este QR o NFC dejarán de funcionar. Si solo quieres detenerlo un tiempo, usa “Pausar”.`,
    );
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.from('links').delete().eq('id', link.id);
    setBusy(false);
    if (error) return setError(friendlyError(error));
    await onChanged();
  };

  const resetScans = async () => {
    const ok = window.confirm(
      `¿Poner en 0 los escaneos de “${link.title}”?\n\nSe borran sus escaneos, los toques de botones y sus estadísticas. Úsalo para quitar tus pruebas antes de entregarlo. No se puede deshacer.`,
    );
    if (!ok) return;
    setBusy(true);
    const { error } = await supabase.rpc('admin_reset_scans', { p_links: [link.id] });
    setBusy(false);
    if (error) return setError(friendlyError(error));
    setShowStats(false);
    await onChanged();
  };

  const file = `paquito-${link.code}`;
  const downloadSvg3d = () =>
    downloadBlob(new Blob([buildQrSvg(qrUrl, { background: false })], { type: 'image/svg+xml' }), `${file}-qr-impresion-3d.svg`);
  const downloadSvg = () => downloadBlob(new Blob([previewSvg], { type: 'image/svg+xml' }), `${file}-qr.svg`);
  const downloadPng = async () => downloadBlob(await qrPngDataUrl(qrUrl), `${file}-qr.png`);

  const s = link.stats;

  return (
    <article ref={ref} className={`link-card${link.active ? '' : ' is-paused'}${highlight ? ' is-new' : ''}`}>
      <div className="link-card__qr" aria-label={`Código QR de ${link.title}`} role="img">
        <div dangerouslySetInnerHTML={{ __html: previewSvg }} />
      </div>

      <div className="link-card__body">
        <header className="link-card__head">
          <div>
            <h3>{link.title}</h3>
            {link.client && <p className="link-card__client">{link.client}</p>}
            {link.self_service && (
              <p className="link-card__client">
                Lote “{link.batch}” · {link.copies} {link.copies === 1 ? 'llavero' : 'llaveros con este mismo QR'}
              </p>
            )}
          </div>
          <span className={`status ${link.active ? (hasTarget(link) ? 'status--ok' : 'status--ext') : 'status--dev'}`}>
            {!link.active ? 'En pausa' : hasTarget(link) ? 'Activo' : 'Sin configurar'}
          </span>
        </header>

        {editing ? (
          <LinkForm
            initial={link}
            submitLabel="Guardar cambios"
            onSubmit={save}
            onCancel={() => setEditing(false)}
            destinationOptional={link.self_service}
          />
        ) : (
          <>
            <dl className="link-card__data">
              <div>
                <dt>Lleva a</dt>
                <dd>
                  {link.page ? (
                    <a href={qrUrl} target="_blank" rel="noopener noreferrer" className="link-card__dest">
                      {describeTarget(null, link.page)}
                    </a>
                  ) : link.destination ? (
                    <a href={link.destination} target="_blank" rel="noopener noreferrer" className="link-card__dest">
                      {link.destination}
                    </a>
                  ) : (
                    <span className="admin__muted">Todavía no lo configura el cliente</span>
                  )}
                  {link.claimed_at && (
                    <span className="admin__muted"> · configurado por el cliente el {dateFmt.format(new Date(link.claimed_at))}</span>
                  )}
                </dd>
              </div>
              {(link.perks || link.account_at) && (
                <div>
                  <dt>Cuenta</dt>
                  <dd>
                    {link.perks ? `🎁 Ventajas ${perksLabel(link.perks_months)}` : 'Sin ventajas incluidas'}
                    {perksUntil(link.account_at, link.perks_months) &&
                      ` (hasta el ${dateOnly.format(perksUntil(link.account_at, link.perks_months)!)})`}
                    {' · '}
                    {link.account_id && link.account_at
                      ? `en la cuenta de un cliente desde el ${dateOnly.format(new Date(link.account_at))}`
                      : 'todavía no lo agregan a una cuenta'}
                  </dd>
                </div>
              )}
              {link.pin && (
                <div>
                  <dt>PIN del cliente</dt>
                  <dd className="link-card__copy">
                    <code>{formatPin(link.pin)}</code>
                    <button type="button" className="chip" onClick={() => copy('pin')}>
                      {copied === 'pin' ? '¡Copiado!' : 'Copiar'}
                    </button>
                  </dd>
                </div>
              )}
              <div>
                <dt>Enlace del QR</dt>
                <dd className="link-card__copy">
                  <code>{qrUrl.replace('https://', '')}</code>
                  <button type="button" className="chip" onClick={() => copy('qr')}>
                    {copied === 'qr' ? '¡Copiado!' : 'Copiar'}
                  </button>
                </dd>
              </div>
              <div>
                <dt>Enlace para NFC</dt>
                <dd className="link-card__copy">
                  <code>{nfcUrl.replace('https://', '')}</code>
                  <button type="button" className="chip" onClick={() => copy('nfc')}>
                    {copied === 'nfc' ? '¡Copiado!' : 'Copiar'}
                  </button>
                </dd>
              </div>
              {link.notes && (
                <div>
                  <dt>Notas</dt>
                  <dd>{link.notes}</dd>
                </div>
              )}
            </dl>

            <ul className="link-card__stats" aria-label="Escaneos">
              <li>
                <strong>{s?.total ?? 0}</strong> escaneos
              </li>
              <li>
                <strong>{s?.qr ?? 0}</strong> por QR
              </li>
              <li>
                <strong>{s?.nfc ?? 0}</strong> por NFC
              </li>
              <li className="link-card__last">{s?.last_scan ? `Último: ${dateFmt.format(new Date(s.last_scan))}` : 'Sin escaneos todavía'}</li>
              <li>
                <button type="button" className="chip" onClick={() => setShowStats((v) => !v)} aria-expanded={showStats}>
                  {showStats ? 'Cerrar estadísticas' : '📊 Estadísticas'}
                </button>
              </li>
              {(s?.total ?? 0) > 0 && (
                <li>
                  <button type="button" className="chip" onClick={resetScans} disabled={busy}>
                    Poner en 0
                  </button>
                </li>
              )}
            </ul>
            {showStats && <ScanStats linkId={link.id} />}

            <div className="link-card__downloads">
              <button type="button" className="btn btn--primary btn--sm" onClick={downloadSvg3d}>
                SVG para impresión 3D
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={downloadPng}>
                PNG
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={downloadSvg}>
                SVG con fondo
              </button>
            </div>

            <details className="link-card__help">
              <summary>Cómo grabar la etiqueta NFC</summary>
              <ol>
                <li>Instala la app gratuita “NFC Tools” en tu celular.</li>
                <li>Toca “Escribir” → “Añadir un registro” → “URL / URI”.</li>
                <li>Pega el enlace para NFC (botón “Copiar” de arriba) y acepta.</li>
                <li>Toca “Escribir” y acerca la etiqueta al celular.</li>
              </ol>
              <p>No bloquees la etiqueta: así puedes regrabarla si algún día hace falta. El destino lo cambias aquí sin tocarla.</p>
            </details>

            {error && (
              <p className="admin-error" role="alert">
                {error}
              </p>
            )}

            <div className="link-card__actions">
              <button type="button" className="chip" onClick={() => setEditing(true)}>
                Editar
              </button>
              <button type="button" className="chip" onClick={toggle} disabled={busy}>
                {link.active ? 'Pausar' : 'Activar'}
              </button>
              <button type="button" className="chip chip--danger" onClick={remove} disabled={busy}>
                Eliminar
              </button>
            </div>
          </>
        )}
      </div>
    </article>
  );
}
