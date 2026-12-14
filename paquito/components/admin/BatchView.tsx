'use client';

import { Fragment, useCallback, useMemo, useState } from 'react';
import { strToU8, zipSync } from 'fflate';
import { PERKS_OPTIONS, formatPin, perksLabel, shortUrl } from '@/lib/links';
import { describeTarget, hasTarget } from '@/lib/destinations';
import { buildQrSvg, downloadBlob } from '@/lib/qr';
import type { LinkWithStats } from './Dashboard';
import { LinkCard } from './LinkCard';
import { BatchDomain } from './BatchDomain';
import { getBrowserSupabase } from '@/lib/supabase';
import { friendlyError } from './Dashboard';

/** Número del llavero dentro del lote: "Llaveros diciembre #007" → "007". */
export function itemNumber(title: string) {
  return title.match(/#(\d+)$/)?.[1] ?? '';
}

function csvCell(value: string) {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

function slug(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

export function BatchView({ batch, links, onChanged }: { batch: string; links: LinkWithStats[]; onChanged: () => Promise<void> }) {
  const [open, setOpen] = useState<string | null>(null);
  // Dominio propio del cliente (si ya funciona): los QR que se descarguen a partir de ahora lo usan.
  const [domain, setDomain] = useState<string | null>(null);
  const onDomain = useCallback((d: string | null) => setDomain(d), []);
  const qrUrl = (code: string, source: 'qr' | 'nfc' = 'qr') =>
    domain ? `https://${domain}/${code}${source === 'nfc' ? '?n' : ''}` : shortUrl(code, source);

  const [pageBusy, setPageBusy] = useState(false);
  const [pageError, setPageError] = useState('');
  const allowed = links.filter((l) => l.allow_page).length;
  /** Permite (o quita) «Varios enlaces» a todos los llaveros del lote. */
  const setBatchPage = async (value: boolean) => {
    setPageBusy(true);
    setPageError('');
    const { error } = await getBrowserSupabase()!.from('links').update({ allow_page: value }).eq('batch', batch).is('owner_id', null);
    setPageBusy(false);
    if (error) return setPageError(friendlyError(error));
    await onChanged();
  };

  // «Ventajas incluidas»: estadísticas completas, Excel, resumen semanal y página con botones para cada llavero del lote.
  const withPerks = links.filter((l) => l.perks);
  const inAccount = links.filter((l) => l.account_id).length;
  const perksNow = withPerks.length === 0 ? 'none' : String(withPerks[0].perks_months ?? 0);
  const [perksChoice, setPerksChoice] = useState(perksNow === 'none' ? '0' : perksNow);
  const [perksBusy, setPerksBusy] = useState(false);
  const [perksMsg, setPerksMsg] = useState('');
  const savePerks = async (on: boolean) => {
    if (
      !on &&
      !window.confirm(
        `¿Quitar las ventajas a los ${links.length} códigos del lote “${batch}”? Quienes ya los agregaron a su cuenta dejarán de ver sus estadísticas (si no tienen plan).`,
      )
    )
      return;
    setPerksBusy(true);
    setPerksMsg('');
    const months = on && perksChoice !== '0' ? Number(perksChoice) : null;
    // Con ventajas también se permite la página con varios botones (y se queda aunque las ventajas se venzan).
    const values = on ? { perks: true, perks_months: months, allow_page: true } : { perks: false, perks_months: null };
    const { error } = await getBrowserSupabase()!.from('links').update(values).eq('batch', batch).is('owner_id', null);
    setPerksBusy(false);
    if (error) return setPerksMsg(friendlyError(error));
    setPerksMsg(on ? `Listo: el lote tiene ventajas ${perksLabel(months)}.` : 'Listo: se quitaron las ventajas del lote.');
    await onChanged();
  };

  const [resetBusy, setResetBusy] = useState(false);
  const [resetMsg, setResetMsg] = useState('');
  /** Borra los escaneos de prueba de todo el lote para entregarlos en 0. */
  const resetBatchScans = async () => {
    const ok = window.confirm(
      `¿Poner en 0 los escaneos de los ${links.length} códigos del lote “${batch}”?\n\nSe borran sus escaneos, toques de botones y estadísticas. Úsalo para quitar tus pruebas antes de entregarlos. No se puede deshacer.`,
    );
    if (!ok) return;
    setResetBusy(true);
    setResetMsg('');
    const { data, error } = await getBrowserSupabase()!.rpc('admin_reset_scans', { p_links: links.map((l) => l.id) });
    setResetBusy(false);
    if (error) return setResetMsg(friendlyError(error));
    setResetMsg(`Listo: se borraron ${data ?? 0} escaneos. El lote quedó en 0.`);
    await onChanged();
  };

  const stats = useMemo(
    () => ({
      configured: links.filter(hasTarget).length,
      keychains: links.reduce((n, l) => n + l.copies, 0),
      scans: links.reduce((n, l) => n + (l.stats?.total ?? 0), 0),
    }),
    [links],
  );

  /** Un .zip con un SVG por llavero (para Bambu Studio) y una hoja con códigos, PIN y enlaces NFC. */
  const downloadZip = () => {
    const files: Record<string, Uint8Array> = {};
    const rows = [['numero', 'codigo', 'pin', 'llaveros', 'enlace_qr', 'enlace_nfc', 'estado', 'destino'].join(',')];
    for (const l of links) {
      const n = itemNumber(l.title) || l.code;
      // "x5" en el nombre = imprime este QR en 5 llaveros.
      files[`qr-impresion-3d/${n}-${l.code}${l.copies > 1 ? `-x${l.copies}` : ''}.svg`] = strToU8(buildQrSvg(qrUrl(l.code), { background: false }));
      rows.push(
        [
          n,
          l.code,
          formatPin(l.pin ?? ''),
          String(l.copies),
          qrUrl(l.code),
          qrUrl(l.code, 'nfc'),
          !l.active ? 'en pausa' : hasTarget(l) ? 'configurado' : 'sin configurar',
          l.destination ?? (l.page ? describeTarget(null, l.page) : ''),
        ]
          .map(csvCell)
          .join(','),
      );
    }
    // El BOM hace que Excel respete los acentos.
    files['codigos-y-pin.csv'] = strToU8('﻿' + rows.join('\r\n'));
    downloadBlob(new Blob([zipSync(files) as BlobPart], { type: 'application/zip' }), `paquito-lote-${slug(batch) || 'llaveros'}.zip`);
  };

  return (
    <section className="batch">
      <header className="batch__head">
        <div>
          <h2>{batch}</h2>
          <p className="admin__muted">
            {stats.keychains} llaveros en {links.length} {links.length === 1 ? 'código' : 'códigos'} · {stats.configured} configurados · {stats.scans}{' '}
            escaneos
          </p>
        </div>
        <div className="batch__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={downloadZip}>
            Descargar QR del lote (.zip)
          </button>
          <a className="btn btn--ghost btn--sm" href={`/admin/tarjetas?lote=${encodeURIComponent(batch)}`} target="_blank" rel="noopener">
            Imprimir tarjetitas
          </a>
          {stats.scans > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={resetBatchScans} disabled={resetBusy}>
              Poner escaneos en 0
            </button>
          )}
        </div>
      </header>
      {resetMsg && (
        <p className={resetMsg.startsWith('Listo') ? 'admin__muted' : 'admin-error'} role="status">
          {resetMsg}
        </p>
      )}

      <BatchDomain batch={batch} onDomain={onDomain} />

      <section className="admin-card batch-page" aria-label="Página con varios botones">
        <p>
          <strong>«Varios enlaces»</strong> (página con botones, logo y portada):{' '}
          {allowed === 0
            ? 'no permitido en este lote'
            : allowed === links.length
              ? 'permitido en todo el lote'
              : `permitido en ${allowed} de ${links.length} códigos`}
          .
        </p>
        <div className="batch__actions">
          {allowed < links.length && (
            <button type="button" className="btn btn--primary btn--sm" onClick={() => setBatchPage(true)} disabled={pageBusy}>
              Permitir en todo el lote
            </button>
          )}
          {allowed > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setBatchPage(false)} disabled={pageBusy}>
              Quitar a todo el lote
            </button>
          )}
        </div>
        <p className="field__hint">
          También puedes permitirlo en un solo llavero desde «Ver» → «Editar». Si lo quitas, los que ya tenían página tendrán que elegir un solo
          destino.
        </p>
        {pageError && (
          <p className="admin-error" role="alert">
            {pageError}
          </p>
        )}
      </section>

      <section className="admin-card batch-page" aria-label="Ventajas incluidas">
        <p>
          <strong>🎁 Ventajas incluidas</strong> (estadísticas completas, descarga en Excel, resumen semanal por correo y página con varios botones):{' '}
          {withPerks.length === 0
            ? 'este lote no las tiene'
            : withPerks.length === links.length
              ? `todo el lote, ${perksLabel(withPerks[0].perks_months)}`
              : `${withPerks.length} de ${links.length} códigos`}
          .{inAccount > 0 && ` ${inAccount} de ${links.length} ya están en la cuenta de un cliente.`}
        </p>
        <div className="batch__actions">
          <label className="sr-only" htmlFor={`perks-${slug(batch)}`}>
            Duración de las ventajas
          </label>
          <select id={`perks-${slug(batch)}`} value={perksChoice} onChange={(e) => setPerksChoice(e.target.value)} disabled={perksBusy}>
            {PERKS_OPTIONS.map((m) => (
              <option key={m ?? 0} value={m ?? 0}>
                {m ? `Por ${m} meses` : 'Para siempre'}
              </option>
            ))}
          </select>
          <button type="button" className="btn btn--primary btn--sm" onClick={() => savePerks(true)} disabled={perksBusy}>
            {withPerks.length ? 'Cambiar duración' : 'Activar ventajas al lote'}
          </button>
          {withPerks.length > 0 && (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => savePerks(false)} disabled={perksBusy}>
              Quitar ventajas
            </button>
          )}
        </div>
        <p className="field__hint">
          El cliente crea su cuenta gratis en «Mi QR → Mi cuenta y planes» y agrega su llavero con su código y PIN. Los meses cuentan desde ese día.
          Las ventajas son solo para ese llavero: para crear más QR necesita un plan.
        </p>
        {perksMsg && (
          <p className={perksMsg.startsWith('Listo') ? 'admin__muted' : 'admin-error'} role="status">
            {perksMsg}
          </p>
        )}
      </section>

      <details className="link-card__help batch__help">
        <summary>¿Cómo los preparo?</summary>
        <ol>
          <li>
            Descarga el <strong>.zip</strong>: trae un QR en SVG por código (para importar en Bambu Studio) y una hoja con código, PIN y enlace NFC de
            cada uno. Si el archivo dice <strong>x5</strong>, imprime ese QR en 5 llaveros.
          </li>
          <li>
            Imprime las <strong>tarjetitas</strong> (una por código) en hoja carta o A4, recórtalas y entrégala con los llaveros de ese número.
          </li>
          <li>Si llevan NFC, graba en cada etiqueta su “enlace NFC” (está en la hoja y en “Ver”).</li>
          <li>
            El comprador escanea su llavero → como aún no está configurado, se abre <strong>Mi QR</strong> con su código ya escrito → pone su PIN y
            elige a dónde lleva.
          </li>
        </ol>
      </details>

      <div className="batch__table-wrap">
        <table className="batch__table">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Código</th>
              <th scope="col">PIN</th>
              <th scope="col">Llaveros</th>
              <th scope="col">Estado</th>
              <th scope="col">Lleva a</th>
              <th scope="col">Escaneos</th>
              <th scope="col">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {links.map((l) => (
              <Fragment key={l.id}>
                <tr className={open === l.id ? 'is-open' : undefined}>
                  <td>{itemNumber(l.title)}</td>
                  <td>
                    <code>{l.code}</code>
                  </td>
                  <td>
                    <code>{formatPin(l.pin ?? '')}</code>
                  </td>
                  <td>{l.copies}</td>
                  <td>
                    <span className={`status ${!l.active ? 'status--dev' : hasTarget(l) ? 'status--ok' : 'status--ext'}`}>
                      {!l.active ? 'En pausa' : hasTarget(l) ? 'Configurado' : 'Sin configurar'}
                    </span>
                  </td>
                  <td className="batch__dest">{hasTarget(l) ? describeTarget(l.destination, l.page) : '—'}</td>
                  <td>{l.stats?.total ?? 0}</td>
                  <td>
                    <button type="button" className="chip" aria-expanded={open === l.id} onClick={() => setOpen((v) => (v === l.id ? null : l.id))}>
                      {open === l.id ? 'Cerrar' : 'Ver'}
                    </button>
                  </td>
                </tr>
                {open === l.id && (
                  <tr className="batch__detail">
                    <td colSpan={8}>
                      <LinkCard link={l} onChanged={onChanged} />
                    </td>
                  </tr>
                )}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
