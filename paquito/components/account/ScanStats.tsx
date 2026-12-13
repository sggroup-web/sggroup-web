'use client';

import { useEffect, useState } from 'react';
import { getBrowserSupabase } from '@/lib/supabase';
import { placeName } from '@/lib/geo';
import { downloadBlob } from '@/lib/qr';
import { FIRST_MONTH_OFF, PLANS, firstMonthPrice, formatMxnCents } from '@/lib/plans';
import './stats.css';

type Stats = {
  days: number;
  total: number;
  prev_total: number;
  all_time: number;
  last_scan: string | null;
  by_day: { d: string; n: number }[];
  source: { qr: number; nfc: number };
  device: { ios: number; android: number; otro: number };
  weekday: number[];
  hour: number[];
  places: { city: string; region: string | null; n: number }[];
  top_links?: { id: string; title: string; code: string; n: number }[] | null;
  can_export: boolean;
  has_page: boolean;
  clicks_total: number;
  clicks: { label: string; kind: string; n: number }[];
  milestones: { title: string; milestone: number; at: string }[];
};

const MILESTONES = [10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000];

const RANGES = [7, 30, 90] as const;
const WEEKDAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const nf = new Intl.NumberFormat('es-MX');
const dayFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const lastFmt = new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

const pct = (n: number, total: number) => (total ? Math.round((n / total) * 100) : 0);
const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? 'a. m.' : 'p. m.'}`;
const plural = (n: number) => `${nf.format(n)} ${n === 1 ? 'escaneo' : 'escaneos'}`;

/** Estadísticas de escaneos (planes de pago). Sin `linkId`: todos los QR de la cuenta. */
export function ScanStats({ linkId, onShowPlans }: { linkId?: string; onShowPlans?: () => void }) {
  const [days, setDays] = useState<number>(30);
  const [data, setData] = useState<Stats | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setError('');
    getBrowserSupabase()!
      .rpc('scan_stats', { p_link: linkId ?? null, p_days: days })
      .then(({ data, error }) => {
        if (!live) return;
        if (error) return setError(error.code === 'P0001' ? error.message : 'No pudimos cargar las estadísticas. Intenta de nuevo.');
        setData(data as Stats);
      });
    return () => {
      live = false;
    };
  }, [linkId, days]);

  return (
    <section className="stats" aria-label="Estadísticas de escaneos">
      <div className="stats__range" role="group" aria-label="Periodo">
        {RANGES.map((r) => (
          <button key={r} type="button" className={`stats__tab${days === r ? ' is-on' : ''}`} aria-pressed={days === r} onClick={() => setDays(r)}>
            {r} días
          </button>
        ))}
      </div>

      {error && <p className="myqr-error">{error}</p>}
      {!data && !error && <p className="myqr__muted myqr__small">Cargando…</p>}
      {data && data.days === days && <Body s={data} single={Boolean(linkId)} />}
      {data && <ExportButton linkId={linkId} days={days} canExport={data.can_export} onShowPlans={onShowPlans} />}
    </section>
  );
}

function Body({ s, single }: { s: Stats; single: boolean }) {
  const change = s.prev_total ? Math.round(((s.total - s.prev_total) / s.prev_total) * 100) : null;
  const bestDay = maxIndex(s.weekday);
  const bestHour = maxIndex(s.hour);
  const placesTotal = s.places.reduce((a, p) => a + p.n, 0);

  const next = MILESTONES.find((m) => m > s.all_time);

  return (
    <>
      {s.milestones.map((m) => (
        <p key={`${m.title}-${m.milestone}`} className="stats__party">
          🎉 {single ? 'Tu QR' : `Tu QR «${m.title}»`} llegó a <strong>{nf.format(m.milestone)} escaneos</strong>. ¡Felicidades!
        </p>
      ))}
      <div className="stats__hero">
        <div>
          <p className="stats__big">{nf.format(s.total)}</p>
          <p className="stats__label">escaneos en {s.days} días</p>
          {change !== null && (
            <p className="stats__change">
              {change >= 0 ? '▲' : '▼'} {Math.abs(change)}% vs. los {s.days} días anteriores
            </p>
          )}
        </div>
        <div>
          <p className="stats__mid">{nf.format(s.all_time)}</p>
          <p className="stats__label">desde que {single ? 'lo creaste' : 'empezaste'}</p>
          {single && next && (
            <p className="stats__label">
              Le faltan {nf.format(next - s.all_time)} para llegar a {nf.format(next)}
            </p>
          )}
        </div>
        <div>
          <p className="stats__mid">{s.last_scan ? lastFmt.format(new Date(s.last_scan)) : '—'}</p>
          <p className="stats__label">último escaneo</p>
        </div>
      </div>

      {s.total === 0 ? (
        <p className="myqr__muted">Todavía no hay escaneos en estos días. Cuando alguien escanee tu QR lo verás aquí al momento.</p>
      ) : (
        <>
          <DayChart byDay={s.by_day} />

          <div className="stats__grid">
            <Block title="Cómo lo abren">
              <Bars
                rows={[
                  ['Código QR', s.source.qr],
                  ['Llavero NFC', s.source.nfc],
                ]}
                total={s.total}
              />
            </Block>
            <Block title="Con qué celular">
              <Bars
                rows={[
                  ['iPhone', s.device.ios],
                  ['Android', s.device.android],
                  ['Otro', s.device.otro],
                ]}
                total={s.total}
              />
            </Block>
            <Block title="Qué días">
              <Columns values={s.weekday} labels={['L', 'M', 'M', 'J', 'V', 'S', 'D']} names={WEEKDAYS} />
              <p className="stats__tip">
                Tu mejor día: <strong>{WEEKDAYS[bestDay]}</strong>
              </p>
            </Block>
            <Block title="A qué hora">
              <Columns values={s.hour} labels={s.hour.map((_, h) => (h % 6 === 0 ? String(h) : ''))} names={s.hour.map((_, h) => hourLabel(h))} />
              <p className="stats__tip">
                Tu mejor hora: <strong>{hourLabel(bestHour)}</strong> a {hourLabel((bestHour + 1) % 24)}
              </p>
            </Block>
            <Block title="Desde dónde">
              {s.places.length ? (
                <Bars rows={mergePlaces(s.places)} total={placesTotal} />
              ) : (
                <p className="myqr__muted myqr__small">Aún no hay ciudades: se registran desde el 13 de diciembre de 2026.</p>
              )}
              <p className="stats__tip">Ciudad aproximada según la red del celular.</p>
            </Block>
            {s.has_page && (
              <Block title="Qué botón tocan">
                {s.clicks.length ? (
                  <>
                    <Bars rows={s.clicks.map((c) => [c.label, c.n] as [string, number])} total={s.clicks_total} />
                    <p className="stats__tip">
                      <strong>{nf.format(s.clicks_total)}</strong> {s.clicks_total === 1 ? 'toque' : 'toques'} en los botones de tu página.
                    </p>
                  </>
                ) : (
                  <p className="myqr__muted myqr__small">
                    Aún no tocan los botones de tu página en estos días. Se cuentan desde el 13 de diciembre de 2026.
                  </p>
                )}
              </Block>
            )}
            {s.top_links && s.top_links.length > 0 && (
              <Block title="Tus QR más escaneados">
                <Bars rows={s.top_links.map((l) => [l.title, l.n] as [string, number])} total={s.total} />
              </Block>
            )}
          </div>
        </>
      )}
    </>
  );
}

/** Junta lugares que se ven igual (p. ej. varias alcaldías de la Ciudad de México). */
function mergePlaces(places: Stats['places']) {
  const m = new Map<string, number>();
  for (const p of places) {
    const k = placeName(p.city, p.region);
    m.set(k, (m.get(k) ?? 0) + p.n);
  }
  return [...m].sort((a, b) => b[1] - a[1]);
}

function maxIndex(values: number[]) {
  return values.reduce((best, v, i) => (v > values[best] ? i : best), 0);
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="stats__block">
      <h4 className="stats__h">{title}</h4>
      {children}
    </div>
  );
}

/** Barras horizontales con nombre, número y porcentaje (no depende solo del color). */
function Bars({ rows, total }: { rows: [string, number][]; total: number }) {
  const max = Math.max(1, ...rows.map((r) => r[1]));
  return (
    <ul className="stats__bars">
      {rows.map(([name, n], i) => (
        <li key={`${name}-${i}`}>
          <span className="stats__bar-name">{name}</span>
          <span className="stats__bar-num">
            {nf.format(n)} · {pct(n, total)}%
          </span>
          <span className="stats__bar-track" aria-hidden="true">
            <span className="stats__bar-fill" style={{ width: `${(n / max) * 100}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Columnas pequeñas (días de la semana, horas). Cada una dice su valor al pasar el dedo o el mouse. */
function Columns({ values, labels, names }: { values: number[]; labels: string[]; names: string[] }) {
  const max = Math.max(1, ...values);
  return (
    <div className="stats__cols" role="list">
      {values.map((v, i) => (
        <div key={i} className="stats__col" role="listitem" title={`${names[i]}: ${plural(v)}`} aria-label={`${names[i]}: ${plural(v)}`}>
          <span className="stats__col-bar" style={{ height: `${Math.max(v ? 6 : 0, (v / max) * 100)}%` }} />
          <span className="stats__col-label" aria-hidden="true">
            {labels[i]}
          </span>
        </div>
      ))}
    </div>
  );
}

function DayChart({ byDay }: { byDay: { d: string; n: number }[] }) {
  const W = 600;
  const H = 140;
  const max = Math.max(1, ...byDay.map((x) => x.n));
  const step = W / byDay.length;
  const gap = Math.min(2, step * 0.25);
  const bw = step - gap;
  const r = Math.min(4, bw / 2);
  const label = (d: string) => dayFmt.format(new Date(`${d}T00:00:00Z`));
  const ticks = [0, Math.floor((byDay.length - 1) / 2), byDay.length - 1];

  return (
    <figure className="stats__day">
      <figcaption className="stats__h">Escaneos por día</figcaption>
      <svg viewBox={`0 0 ${W} ${H + 22}`} className="stats__svg" role="img" aria-label="Gráfica de escaneos por día">
        <line x1="0" x2={W} y1={H} y2={H} className="stats__axis" />
        {byDay.map((x, i) => {
          const h = x.n ? Math.max(3, (x.n / max) * (H - 8)) : 0;
          const left = i * step + gap / 2;
          const top = H - h;
          const rr = Math.min(r, h);
          return (
            <g key={x.d}>
              <rect x={i * step} y={0} width={step} height={H} fill="transparent">
                <title>{`${label(x.d)}: ${plural(x.n)}`}</title>
              </rect>
              {h > 0 && (
                <path
                  className="stats__bar"
                  d={`M${left},${H} V${top + rr} Q${left},${top} ${left + rr},${top} H${left + bw - rr} Q${left + bw},${top} ${left + bw},${top + rr} V${H} Z`}
                >
                  <title>{`${label(x.d)}: ${plural(x.n)}`}</title>
                </path>
              )}
            </g>
          );
        })}
        {ticks.map((i, k) => (
          <text
            key={k}
            x={k === 0 ? 0 : k === 2 ? W : i * step + step / 2}
            y={H + 16}
            className="stats__tick"
            textAnchor={k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}
          >
            {label(byDay[i].d)}
          </text>
        ))}
      </svg>
      <details className="stats__table">
        <summary>Ver como tabla</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="col">Escaneos</th>
            </tr>
          </thead>
          <tbody>
            {[...byDay].reverse().map((x) => (
              <tr key={x.d}>
                <td>{label(x.d)}</td>
                <td>{x.n}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/** Plan gratis: invita a contratar un plan para ver las estadísticas. */
export function StatsLock({ onShowPlans, welcome }: { onShowPlans: () => void; welcome: boolean }) {
  const basic = PLANS.find((p) => p.id === 'basico')!;
  return (
    <div className="stats-lock">
      <p className="stats-lock__title">📊 ¿Quieres saber cuántas personas escanean tus QR?</p>
      <ul>
        <li>Cuántas veces lo escanean cada día</li>
        <li>Desde qué ciudades y con qué celular</li>
        <li>Tu mejor día y tu mejor hora</li>
        <li>Si lo abren con el QR o con el llavero NFC</li>
      </ul>
      <p>
        Disponible desde el plan Básico:{' '}
        {welcome && FIRST_MONTH_OFF > 0 ? (
          <strong>
            {formatMxnCents(firstMonthPrice(basic))} tu primer mes ({FIRST_MONTH_OFF}% de descuento)
          </strong>
        ) : (
          <strong>${basic.price} al mes</strong>
        )}
        .
      </p>
      <div>
        <button type="button" className="btn btn--primary btn--sm" onClick={onShowPlans}>
          Ver planes
        </button>
      </div>
    </div>
  );
}

/** Descarga en Excel (CSV): plan Negocio en adelante. Excel lo abre directo con acentos (UTF-8 con BOM). */
function ExportButton({ linkId, days, canExport, onShowPlans }: { linkId?: string; days: number; canExport: boolean; onShowPlans?: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!canExport) {
    if (!onShowPlans) return null;
    return (
      <p className="myqr__muted myqr__small">
        <button type="button" className="account__link" onClick={onShowPlans}>
          🔒 Descargar en Excel
        </button>{' '}
        viene en el plan Negocio.
      </p>
    );
  }
  const download = async () => {
    setBusy(true);
    setError('');
    const { data, error } = await getBrowserSupabase()!.rpc('scan_export', { p_link: linkId ?? null, p_days: days });
    setBusy(false);
    if (error) return setError(error.code === 'P0001' ? error.message : 'No pudimos preparar el archivo. Intenta de nuevo.');
    const rows = (data ?? []) as Record<string, string | null>[];
    const head = ['Fecha', 'Hora', 'Tipo', 'QR', 'Código', 'Botón', 'Cómo lo abrieron', 'Celular', 'Ciudad', 'Estado', 'País'];
    const keys = ['fecha', 'hora', 'tipo', 'qr', 'codigo', 'boton', 'medio', 'celular', 'ciudad', 'estado', 'pais'];
    const cell = (v: string | null | undefined) => {
      let t = v ?? '';
      if (/^[=+\-@\t\r]/.test(t)) t = `'${t}`; // que Excel no lo tome como fórmula
      return /[",\n\r]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
    };
    const csv = '\ufeff' + [head, ...rows.map((r) => keys.map((k) => r[k]))].map((r) => r.map(cell).join(',')).join('\r\n');
    const today = new Date().toISOString().slice(0, 10);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8' }), `estadisticas-qr-${days}-dias-${today}.csv`);
  };
  return (
    <div>
      <button type="button" className="btn btn--ghost btn--sm" onClick={download} disabled={busy}>
        {busy ? 'Preparando…' : '⬇ Descargar en Excel'}
      </button>
      {error && <p className="myqr-error">{error}</p>}
    </div>
  );
}
