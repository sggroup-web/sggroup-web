'use client';

import { useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { formatPin, selfServiceUrl, type LinkRow } from '@/lib/links';
import { buildQrSvg } from '@/lib/qr';
import { SITE } from '@/lib/site';
import { itemNumber } from './BatchView';

type State = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; batch: string; links: LinkRow[] };

/**
 * Hoja para imprimir: una tarjetita (8.5 × 5.4 cm, tamaño tarjeta de presentación) por llavero,
 * con su código, su PIN y las instrucciones. 10 por hoja carta o A4.
 */
export function PrintCards() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const batch = new URLSearchParams(window.location.search).get('lote') ?? '';
    const supabase = getBrowserSupabase();
    if (!supabase || !batch) return setState({ status: 'error', message: 'Abre esta página desde el panel, en el lote que quieras imprimir.' });

    supabase.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setState({ status: 'error', message: 'Primero entra al panel (/admin) con tu cuenta.' });
      const { data: rows, error } = await supabase.from('links').select('*').eq('batch', batch);
      if (error) return setState({ status: 'error', message: error.message });
      if (!rows?.length) return setState({ status: 'error', message: `No se encontró el lote “${batch}”.` });
      const links = (rows as LinkRow[]).sort((a, b) => a.title.localeCompare(b.title, 'es', { numeric: true }));
      setState({ status: 'ready', batch, links });
    });
  }, []);

  if (state.status !== 'ready') {
    return (
      <main className="admin__main">
        <p className={state.status === 'error' ? 'admin-error' : 'admin__muted'}>
          {state.status === 'error' ? state.message : 'Cargando tarjetitas…'}
        </p>
      </main>
    );
  }

  return (
    <div className="print">
      <div className="print__bar">
        <div>
          <strong>
            {state.batch} · {state.links.length} tarjetitas ({state.links.reduce((n, l) => n + l.copies, 0)} llaveros)
          </strong>
          <p className="admin__muted">
            Imprime al 100 % (sin “ajustar a la página”), recorta por las líneas y entrega cada tarjetita con los llaveros de su número (una tarjetita
            sirve para todos los llaveros de ese código).
          </p>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => window.print()}>
          Imprimir
        </button>
      </div>

      <div className="print__sheet">
        {state.links.map((l) => (
          <article key={l.id} className="pcard">
            <div className="pcard__text">
              <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} className="pcard__logo" />
              <p className="pcard__title">Configura tu llavero</p>
              <ol>
                <li>
                  Escanea el código o entra a <strong>{SITE.domain}</strong> → «Mi QR»
                </li>
                <li>Escribe tu código y PIN</li>
                <li>Elige a dónde lleva tu llavero</li>
              </ol>
              <dl>
                <div>
                  <dt>Código</dt>
                  <dd>{l.code}</dd>
                </div>
                <div>
                  <dt>PIN</dt>
                  <dd>{formatPin(l.pin ?? '')}</dd>
                </div>
              </dl>
            </div>
            <div className="pcard__side">
              <span
                className="pcard__qr"
                dangerouslySetInnerHTML={{ __html: buildQrSvg(`${SITE.url}${selfServiceUrl(l.code)}`, { margin: 0, background: false }) }}
              />
              <span className="pcard__num">#{itemNumber(l.title)}</span>
              {l.copies > 1 && <span className="pcard__copies">{l.copies} llaveros</span>}
            </div>
            <p className="pcard__keep">
              {l.perks
                ? `Guárdala · 🎁 Incluye estadísticas ${l.perks_months ? `por ${l.perks_months} meses` : 'de por vida'}`
                : 'Guárdala: la necesitas para cambiar tu QR.'}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
