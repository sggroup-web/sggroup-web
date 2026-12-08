'use client';

import { Fragment, useMemo, useState } from 'react';
import { strToU8, zipSync } from 'fflate';
import { formatPin, shortUrl } from '@/lib/links';
import { describeDestination } from '@/lib/destinations';
import { buildQrSvg, downloadBlob } from '@/lib/qr';
import type { LinkWithStats } from './Dashboard';
import { LinkCard } from './LinkCard';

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

  const stats = useMemo(
    () => ({
      configured: links.filter((l) => l.destination).length,
      scans: links.reduce((n, l) => n + (l.stats?.total ?? 0), 0),
    }),
    [links],
  );

  /** Un .zip con un SVG por llavero (para Bambu Studio) y una hoja con códigos, PIN y enlaces NFC. */
  const downloadZip = () => {
    const files: Record<string, Uint8Array> = {};
    const rows = [['numero', 'codigo', 'pin', 'enlace_qr', 'enlace_nfc', 'estado', 'destino'].join(',')];
    for (const l of links) {
      const n = itemNumber(l.title) || l.code;
      files[`qr-impresion-3d/${n}-${l.code}.svg`] = strToU8(buildQrSvg(shortUrl(l.code, 'qr'), { background: false }));
      rows.push(
        [
          n,
          l.code,
          formatPin(l.pin ?? ''),
          shortUrl(l.code, 'qr'),
          shortUrl(l.code, 'nfc'),
          !l.active ? 'en pausa' : l.destination ? 'configurado' : 'sin configurar',
          l.destination ?? '',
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
            {links.length} llaveros · {stats.configured} configurados por sus dueños · {stats.scans} escaneos
          </p>
        </div>
        <div className="batch__actions">
          <button type="button" className="btn btn--primary btn--sm" onClick={downloadZip}>
            Descargar QR del lote (.zip)
          </button>
          <a className="btn btn--ghost btn--sm" href={`/admin/tarjetas?lote=${encodeURIComponent(batch)}`} target="_blank" rel="noopener">
            Imprimir tarjetitas
          </a>
        </div>
      </header>

      <details className="link-card__help batch__help">
        <summary>¿Cómo los preparo?</summary>
        <ol>
          <li>
            Descarga el <strong>.zip</strong>: trae un QR en SVG por llavero (para importar en Bambu Studio) y una hoja con
            código, PIN y enlace NFC de cada uno.
          </li>
          <li>
            Imprime las <strong>tarjetitas</strong> en hoja carta o A4, recórtalas y pon cada una con <strong>su</strong> llavero
            (mismo número).
          </li>
          <li>Si llevan NFC, graba en cada etiqueta su “enlace NFC” (está en la hoja y en “Ver”).</li>
          <li>
            El comprador escanea su llavero → como aún no está configurado, se abre <strong>/mi-qr</strong> con su código ya
            escrito → pone su PIN y elige a dónde lleva.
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
                  <td>
                    <span className={`status ${!l.active ? 'status--dev' : l.destination ? 'status--ok' : 'status--ext'}`}>
                      {!l.active ? 'En pausa' : l.destination ? 'Configurado' : 'Sin configurar'}
                    </span>
                  </td>
                  <td className="batch__dest">{l.destination ? describeDestination(l.destination) : '—'}</td>
                  <td>{l.stats?.total ?? 0}</td>
                  <td>
                    <button
                      type="button"
                      className="chip"
                      aria-expanded={open === l.id}
                      onClick={() => setOpen((v) => (v === l.id ? null : l.id))}
                    >
                      {open === l.id ? 'Cerrar' : 'Ver'}
                    </button>
                  </td>
                </tr>
                {open === l.id && (
                  <tr className="batch__detail">
                    <td colSpan={7}>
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
