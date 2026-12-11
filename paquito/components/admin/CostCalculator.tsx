'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { downloadQuotePdf, money, quoteTotals, type Invoice } from '@/lib/quote-pdf';

/*
 * Calculadora de costos y precios (solo admin).
 * 1. Pones los gramos y el tiempo que dice Bambu Studio, y qué extras lleva la pieza: te dice cuánto te cuesta.
 * 2. Pones TUS precios por cantidad (1 pieza, 2, 30+…) y te dice cuánto ganas en cada uno.
 * 3. Armas una cotización con tus piezas guardadas y la descargas en PDF (con o sin IVA y retención de ISR).
 * Todo se guarda en este navegador (no en la base de datos).
 */

type Extra = { id: string; name: string; packPrice: number; packQty: number };
type Tier = { min: number; off: number };
type PriceTier = { min: number; price: number };
type Settings = {
  spoolPrice: number;
  spoolGrams: number;
  printerPrice: number;
  printerHours: number;
  powerPerHour: number;
  failPct: number;
  hourly: number;
  markup: number;
  floor: number;
  extras: Extra[];
  tiers: Tier[];
  ivaRate: number;
  isrRetRate: number;
  isrOwnRate: number;
  quoteDays: number;
};
type Piece = {
  name: string;
  /** single = una pieza por impresión; batch = un lote (varias piezas en una cama). */
  mode: 'single' | 'batch';
  /** Lote: cuántas piezas salen de la cama. */
  batchQty: number;
  /** Lote: minutos de diseño/preparación, una sola vez por lote. */
  designMin: number;
  grams: number;
  hours: number;
  minutes: number;
  workMin: number;
  extras: Record<string, number>;
  other: number;
  /** Tus precios por cantidad. Vacío = se usan los sugeridos. */
  prices: PriceTier[];
};
type Line = { name: string; qty: number; unit: number | null };

const DEFAULTS: Settings = {
  spoolPrice: 350,
  spoolGrams: 1000,
  printerPrice: 27000,
  printerHours: 5000,
  powerPerHour: 1.25,
  failPct: 10,
  hourly: 60,
  markup: 2.5,
  floor: 1.5,
  extras: [
    { id: 'nfc', name: 'Chip NFC', packPrice: 300, packQty: 200 },
    { id: 'argolla', name: 'Argolla', packPrice: 200, packQty: 100 },
    { id: 'bolsa', name: 'Bolsita', packPrice: 70, packQty: 100 },
  ],
  tiers: [
    { min: 10, off: 20 },
    { min: 50, off: 30 },
    { min: 100, off: 40 },
  ],
  ivaRate: 16,
  isrRetRate: 1.25,
  isrOwnRate: 1,
  quoteDays: 15,
};
const EMPTY_PIECE: Piece = {
  name: '',
  mode: 'single',
  batchQty: 12,
  designMin: 30,
  grams: 10,
  hours: 0,
  minutes: 40,
  workMin: 5,
  extras: { nfc: 1, argolla: 1, bolsa: 1 },
  other: 0,
  prices: [],
};

const SETTINGS_KEY = 'pl3d-calc-settings';
const PIECES_KEY = 'pl3d-calc-pieces';
const FOLIO_KEY = 'pl3d-calc-folio';

/** Precios de venta redondeados a $5 (se ven más limpios). */
const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function load<T extends object>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

/** Costo de UNA pieza. En un lote, lo de la cama (filamento, luz, desgaste) y el diseño se reparten entre las piezas. */
export function costOf(piece: Piece, s: Settings) {
  const batch = piece.mode === 'batch';
  const n = batch ? Math.max(1, piece.batchQty) : 1;
  const hours = (piece.hours + piece.minutes / 60) / n;
  const material = (piece.grams / n) * (s.spoolPrice / (s.spoolGrams || 1));
  const power = hours * s.powerPerHour;
  const wear = hours * (s.printerPrice / (s.printerHours || 1));
  const fails = ((material + power + wear) * s.failPct) / 100;
  const extras = s.extras.reduce((sum, e) => sum + (piece.extras[e.id] ?? 0) * (e.packPrice / (e.packQty || 1)), 0) + piece.other;
  const work = ((piece.workMin + (batch ? piece.designMin / n : 0)) / 60) * s.hourly;
  const total = material + power + wear + fails + extras + work;
  return { material, power, wear, fails, extras, work, total };
}

/** Precios sugeridos: costo × margen, y descuentos de mayoreo. */
function suggested(cost: number, s: Settings): PriceTier[] {
  const retail = round5(cost * s.markup);
  return [{ min: 1, price: retail }, ...s.tiers.map((t) => ({ min: t.min, price: round5(retail * (1 - t.off / 100)) }))];
}
const tiersOf = (p: Piece, s: Settings) => (p.prices?.length ? p.prices : suggested(costOf(p, s).total, s));
/** Precio por pieza según la cantidad: el escalón más alto que alcanza. */
export function priceFor(p: Piece, qty: number, s: Settings) {
  const tiers = [...tiersOf(p, s)].sort((a, b) => a.min - b.min);
  let price = tiers[0]?.price ?? 0;
  for (const t of tiers) if (qty >= t.min) price = t.price;
  return price;
}

function NumField({
  label,
  value,
  onChange,
  step = 'any',
  suffix,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  step?: string;
  suffix?: string;
}) {
  const id = useId();
  return (
    <div className="field calc__num">
      <label htmlFor={id}>{label}</label>
      <span className="calc__input">
        <input id={id} type="number" inputMode="decimal" min={0} step={step} value={value} onChange={(e) => onChange(num(e.target.value))} />
        {suffix && <span>{suffix}</span>}
      </span>
    </div>
  );
}

function verdict(price: number, cost: number, floor: number) {
  if (price < cost) return { cls: 'is-loss', text: 'pierdes' };
  if (price < cost * floor) return { cls: 'is-low', text: 'muy bajo' };
  return { cls: 'is-ok', text: 'bien' };
}

export function CostCalculator() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [piece, setPiece] = useState<Piece>(EMPTY_PIECE);
  const [saved, setSaved] = useState<Piece[]>([]);
  const [ready, setReady] = useState(false);
  const nameId = useId();

  useEffect(() => {
    setS(load(SETTINGS_KEY, DEFAULTS));
    try {
      const list = JSON.parse(localStorage.getItem(PIECES_KEY) ?? '[]') as Piece[];
      setSaved(list.map((p) => ({ ...EMPTY_PIECE, ...p, prices: p.prices ?? [] })));
    } catch {
      setSaved([]);
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  }, [s, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem(PIECES_KEY, JSON.stringify(saved));
  }, [saved, ready]);

  const set = (patch: Partial<Settings>) => setS((x) => ({ ...x, ...patch }));
  const setP = (patch: Partial<Piece>) => setPiece((x) => ({ ...x, ...patch }));
  const c = useMemo(() => costOf(piece, s), [piece, s]);
  const batch = piece.mode === 'batch';
  const sugg = suggested(c.total, s);
  const own = piece.prices.length > 0;
  const setPrice = (i: number, patch: Partial<PriceTier>) => setP({ prices: piece.prices.map((t, j) => (j === i ? { ...t, ...patch } : t)) });

  const save = () => {
    const name = piece.name.trim() || `Pieza ${saved.length + 1}`;
    const prices = [...piece.prices].sort((a, b) => a.min - b.min);
    setSaved((list) => [...list.filter((p) => p.name !== name), { ...piece, name, prices }]);
    setP({ name, prices });
  };

  return (
    <div className="calc">
      <div className="admin-card">
        <h2 className="admin-card__title">Calcular</h2>
        <div className="calc__mode" role="radiogroup" aria-label="Qué vas a calcular">
          <button type="button" role="radio" aria-checked={!batch} className={!batch ? 'is-on' : ''} onClick={() => setP({ mode: 'single' })}>
            <strong>1 pieza</strong>
            <span>Un llavero o una pieza sola</span>
          </button>
          <button type="button" role="radio" aria-checked={batch} className={batch ? 'is-on' : ''} onClick={() => setP({ mode: 'batch' })}>
            <strong>Lote</strong>
            <span>Varias piezas en una misma cama</span>
          </button>
        </div>
        <p className="admin__muted">
          {batch
            ? 'Copia los gramos y el tiempo que te dice Bambu Studio para TODA la cama, y cuántas piezas salen. Se reparte solo entre las piezas.'
            : 'Copia los gramos y el tiempo que te dice Bambu Studio para esta pieza.'}
        </p>
        <div className="field">
          <label htmlFor={nameId}>Nombre</label>
          <input id={nameId} value={piece.name} onChange={(e) => setP({ name: e.target.value })} placeholder="Ej. Llavero NFC personalizado" />
        </div>
        {batch && (
          <div className="calc__row">
            <NumField
              label="Piezas que salen en la cama"
              value={piece.batchQty}
              onChange={(batchQty) => setP({ batchQty: Math.max(1, Math.round(batchQty)) })}
              step="1"
              suffix="pzs"
            />
            <NumField
              label="Diseño y preparación (una vez por lote)"
              value={piece.designMin}
              onChange={(designMin) => setP({ designMin })}
              step="1"
              suffix="min"
            />
          </div>
        )}
        <div className="calc__row">
          <NumField
            label={batch ? 'Gramos de toda la cama' : 'Gramos de filamento'}
            value={piece.grams}
            onChange={(grams) => setP({ grams })}
            suffix="g"
          />
          <NumField label="Horas" value={piece.hours} onChange={(hours) => setP({ hours })} step="1" suffix="h" />
          <NumField label="Minutos" value={piece.minutes} onChange={(minutes) => setP({ minutes })} step="1" suffix="min" />
        </div>
        <div className="calc__row">
          <NumField
            label={batch ? 'Tu trabajo por cada pieza (soportes, NFC, empacar)' : 'Tu trabajo (diseño, soportes, NFC, empacar)'}
            value={piece.workMin}
            onChange={(workMin) => setP({ workMin })}
            step="1"
            suffix="min"
          />
          <NumField label="Otro gasto por pieza" value={piece.other} onChange={(other) => setP({ other })} suffix="$" />
        </div>
        <fieldset className="calc__extras">
          <legend>Extras que lleva (cantidad por pieza)</legend>
          {s.extras.map((e) => (
            <NumField
              key={e.id}
              label={`${e.name} (${money(e.packPrice / (e.packQty || 1))} c/u)`}
              value={piece.extras[e.id] ?? 0}
              onChange={(n) => setP({ extras: { ...piece.extras, [e.id]: n } })}
              step="1"
            />
          ))}
        </fieldset>
      </div>

      <div className="admin-card calc__result" aria-live="polite">
        <h2 className="admin-card__title">Lo que te cuesta</h2>
        <table className="calc__table">
          <tbody>
            <tr>
              <td>Filamento</td>
              <td>{money(c.material)}</td>
            </tr>
            <tr>
              <td>Luz</td>
              <td>{money(c.power)}</td>
            </tr>
            <tr>
              <td>Desgaste de la impresora</td>
              <td>{money(c.wear)}</td>
            </tr>
            <tr>
              <td>Piezas que salen mal ({s.failPct}%)</td>
              <td>{money(c.fails)}</td>
            </tr>
            <tr>
              <td>Extras</td>
              <td>{money(c.extras)}</td>
            </tr>
            <tr>
              <td>Tu trabajo</td>
              <td>{money(c.work)}</td>
            </tr>
            <tr className="calc__total">
              <td>Costo por pieza</td>
              <td>{money(c.total)}</td>
            </tr>
          </tbody>
        </table>
        {batch && (
          <div className="calc__batch">
            <p>
              Lote de <strong>{piece.batchQty} piezas</strong>: te cuesta <strong>{money(c.total * piece.batchQty)}</strong> en total.
            </p>
            <p>
              Si lo vendes completo a {money(priceFor(piece, piece.batchQty, s))} c/u: cobras{' '}
              <strong>{money(priceFor(piece, piece.batchQty, s) * piece.batchQty)}</strong> y ganas{' '}
              <strong>{money((priceFor(piece, piece.batchQty, s) - c.total) * piece.batchQty)}</strong>.
            </p>
          </div>
        )}

        <h3 className="calc__sub">{own ? 'Tus precios' : 'Precios sugeridos'}</h3>
        <table className="calc__table calc__tiers">
          <thead>
            <tr>
              <th>Desde</th>
              <th>Precio c/u</th>
              <th>Ganas c/u</th>
              <th>¿Cómo va?</th>
              {own && <th />}
            </tr>
          </thead>
          <tbody>
            {(own ? piece.prices : sugg).map((t, i) => {
              const v = verdict(t.price, c.total, s.floor);
              return (
                <tr key={i} className={v.cls}>
                  <td>
                    {own ? (
                      <span className="calc__input calc__cell">
                        <input
                          type="number"
                          min={1}
                          step="1"
                          value={t.min}
                          onChange={(e) => setPrice(i, { min: Math.max(1, Math.round(num(e.target.value))) })}
                          aria-label={`Desde cuántas piezas (fila ${i + 1})`}
                        />
                        <span>pzs</span>
                      </span>
                    ) : (
                      `${t.min}${t.min > 1 ? '+' : ''} pz${t.min > 1 ? 's' : ''}`
                    )}
                  </td>
                  <td>
                    {own ? (
                      <span className="calc__input calc__cell">
                        <span>$</span>
                        <input
                          type="number"
                          min={0}
                          step="any"
                          value={t.price}
                          onChange={(e) => setPrice(i, { price: num(e.target.value) })}
                          aria-label={`Precio por pieza (fila ${i + 1})`}
                        />
                      </span>
                    ) : (
                      money(t.price)
                    )}
                  </td>
                  <td>{money(t.price - c.total)}</td>
                  <td>
                    <span className="calc__badge">{v.text}</span>
                  </td>
                  {own && (
                    <td>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setP({ prices: piece.prices.filter((_, j) => j !== i) })}
                        aria-label={`Quitar fila ${i + 1}`}
                      >
                        ✕
                      </button>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="admin__muted">
          «Muy bajo» = menos de {s.floor} veces tu costo ({money(c.total * s.floor)}). «Pierdes» = debajo de lo que te cuesta.
        </p>
        <div className="calc__buttons">
          {own ? (
            <>
              <button
                type="button"
                className="btn btn--ghost btn--sm"
                onClick={() => {
                  const last = piece.prices[piece.prices.length - 1];
                  setP({ prices: [...piece.prices, { min: (last?.min ?? 0) + 10, price: last?.price ?? sugg[0].price }] });
                }}
              >
                + Agregar precio
              </button>
              <button type="button" className="btn btn--ghost btn--sm" onClick={() => setP({ prices: [] })}>
                Usar los sugeridos
              </button>
            </>
          ) : (
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => setP({ prices: sugg })}>
              Poner mis propios precios
            </button>
          )}
          <button type="button" className="btn btn--sm" onClick={save}>
            Guardar esta pieza
          </button>
        </div>
      </div>

      {saved.length > 0 && (
        <div className="admin-card">
          <h2 className="admin-card__title">Mis piezas guardadas</h2>
          <table className="calc__table calc__saved">
            <thead>
              <tr>
                <th>Pieza</th>
                <th>Costo</th>
                <th>Precios</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {saved.map((p) => {
                const cost = costOf(p, s).total;
                return (
                  <tr key={p.name}>
                    <td>
                      {p.name}
                      <span className="calc__tag">{p.mode === 'batch' ? `Lote de ${p.batchQty}` : '1 pieza'}</span>
                    </td>
                    <td>{money(cost)}</td>
                    <td className="calc__pricelist">
                      {[...tiersOf(p, s)]
                        .sort((a, b) => a.min - b.min)
                        .map((t) => `${t.min}${t.min > 1 ? '+' : ''}: ${money(t.price)}`)
                        .join(' · ')}
                    </td>
                    <td className="calc__actions">
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => setPiece(p)}>
                        Abrir
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--sm"
                        onClick={() => setSaved((list) => list.filter((x) => x.name !== p.name))}
                        aria-label={`Borrar ${p.name}`}
                      >
                        Borrar
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="admin__muted">Si cambias tus costos abajo, los costos se recalculan solos (tus precios se quedan como los pusiste).</p>
        </div>
      )}

      <QuoteBuilder pieces={saved} s={s} />

      <details className="admin-card calc__settings">
        <summary className="admin-card__title">Mis costos e impuestos (cámbialos cuando suban los precios)</summary>
        <div className="calc__row">
          <NumField label="Precio del rollo" value={s.spoolPrice} onChange={(spoolPrice) => set({ spoolPrice })} suffix="$" />
          <NumField label="Gramos del rollo" value={s.spoolGrams} onChange={(spoolGrams) => set({ spoolGrams })} suffix="g" />
        </div>
        <div className="calc__row">
          <NumField label="Precio de la impresora" value={s.printerPrice} onChange={(printerPrice) => set({ printerPrice })} suffix="$" />
          <NumField
            label="Horas de vida que le calculas"
            value={s.printerHours}
            onChange={(printerHours) => set({ printerHours })}
            step="100"
            suffix="h"
          />
          <NumField label="Luz por hora de impresión" value={s.powerPerHour} onChange={(powerPerHour) => set({ powerPerHour })} suffix="$" />
        </div>
        <div className="calc__row">
          <NumField label="Piezas que salen mal" value={s.failPct} onChange={(failPct) => set({ failPct })} suffix="%" />
          <NumField label="Lo que quieres ganar por hora de trabajo" value={s.hourly} onChange={(hourly) => set({ hourly })} suffix="$" />
        </div>
        <div className="calc__row">
          <NumField label="Precio sugerido = costo ×" value={s.markup} onChange={(markup) => set({ markup })} step="0.1" />
          <NumField label="Avisar «muy bajo» debajo de costo ×" value={s.floor} onChange={(floor) => set({ floor })} step="0.1" />
        </div>

        <h3 className="calc__sub">Extras</h3>
        {s.extras.map((e, i) => (
          <div key={e.id} className="calc__row">
            <div className="field calc__num">
              <label htmlFor={`${nameId}-x${i}`}>Nombre</label>
              <input
                id={`${nameId}-x${i}`}
                value={e.name}
                onChange={(ev) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)) })}
              />
            </div>
            <NumField
              label="Precio del paquete"
              value={e.packPrice}
              onChange={(packPrice) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, packPrice } : x)) })}
              suffix="$"
            />
            <NumField
              label="Piezas del paquete"
              value={e.packQty}
              onChange={(packQty) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, packQty } : x)) })}
              step="1"
            />
          </div>
        ))}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          onClick={() => set({ extras: [...s.extras, { id: `x${Date.now()}`, name: 'Otro extra', packPrice: 0, packQty: 1 }] })}
        >
          + Agregar extra
        </button>

        <h3 className="calc__sub">Descuentos de los precios sugeridos</h3>
        {s.tiers.map((t, i) => (
          <div key={i} className="calc__row">
            <NumField
              label="Desde (piezas)"
              value={t.min}
              onChange={(min) => set({ tiers: s.tiers.map((x, j) => (j === i ? { ...x, min } : x)) })}
              step="1"
            />
            <NumField
              label="Descuento"
              value={t.off}
              onChange={(off) => set({ tiers: s.tiers.map((x, j) => (j === i ? { ...x, off } : x)) })}
              suffix="%"
            />
          </div>
        ))}

        <h3 className="calc__sub">Impuestos y cotizaciones</h3>
        <div className="calc__row">
          <NumField label="IVA" value={s.ivaRate} onChange={(ivaRate) => set({ ivaRate })} suffix="%" />
          <NumField label="Retención de ISR (cliente empresa)" value={s.isrRetRate} onChange={(isrRetRate) => set({ isrRetRate })} suffix="%" />
          <NumField label="Tu ISR aproximado" value={s.isrOwnRate} onChange={(isrOwnRate) => set({ isrOwnRate })} suffix="%" />
          <NumField label="Días que vale la cotización" value={s.quoteDays} onChange={(quoteDays) => set({ quoteDays })} step="1" />
        </div>
        <p className="admin__muted">
          Valores para RESICO (persona física): IVA 16%; si te factura una empresa te retiene 1.25% de ISR; tu ISR va de 1% a 2.5% según lo que vendas
          al mes. Confírmalos con tu contador.
        </p>
        <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => setS(DEFAULTS)}>
          Volver a los valores iniciales
        </button>
      </details>
    </div>
  );
}

/** Armar una cotización con las piezas guardadas y descargarla en PDF. */
function QuoteBuilder({ pieces, s }: { pieces: Piece[]; s: Settings }) {
  const id = useId();
  const [client, setClient] = useState('');
  const [company, setCompany] = useState('');
  const [rfc, setRfc] = useState('');
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<Line[]>([]);
  const [invoice, setInvoice] = useState<Invoice>('none');
  const [retain, setRetain] = useState(false);
  const [internal, setInternal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const byName = (n: string) => pieces.find((p) => p.name === n);
  const ready = lines
    .map((l) => {
      const p = byName(l.name);
      return p ? { piece: p, name: l.name, qty: l.qty, unit: l.unit ?? priceFor(p, l.qty, s) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x && x.qty > 0));
  const totals = quoteTotals({ lines: ready, invoice, ivaRate: s.ivaRate, retainIsr: invoice !== 'none' && retain, isrRetRate: s.isrRetRate });
  const setLine = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  if (!pieces.length) {
    return (
      <div className="admin-card">
        <h2 className="admin-card__title">Cotización en PDF</h2>
        <p className="admin__muted">Guarda primero una pieza con «Guardar esta pieza» y aquí podrás armar la cotización.</p>
      </div>
    );
  }

  const download = async () => {
    setError('');
    if (!ready.length) return setError('Agrega al menos una pieza con cantidad.');
    setBusy(true);
    try {
      const n = Number(localStorage.getItem(FOLIO_KEY) ?? '0') + 1;
      localStorage.setItem(FOLIO_KEY, String(n));
      const today = new Date();
      const folio = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}-${String(n).padStart(3, '0')}`;
      await downloadQuotePdf({
        folio,
        date: today,
        days: s.quoteDays,
        client: client.trim(),
        company: company.trim(),
        rfc: rfc.trim(),
        notes,
        lines: ready.map(({ name, qty, unit }) => ({ name, qty, unit })),
        invoice,
        ivaRate: s.ivaRate,
        retainIsr: invoice !== 'none' && retain,
        isrRetRate: s.isrRetRate,
        internal: internal ? { costs: ready.map((l) => costOf(l.piece, s)), isrOwnRate: s.isrOwnRate } : undefined,
      });
    } catch (e) {
      setError(`No se pudo hacer el PDF: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-card calc__quote">
      <h2 className="admin-card__title">Cotización en PDF</h2>
      <div className="calc__row">
        <div className="field calc__num">
          <label htmlFor={`${id}-c`}>Cliente</label>
          <input id={`${id}-c`} value={client} onChange={(e) => setClient(e.target.value)} placeholder="Ej. Juan Pérez" />
        </div>
        <div className="field calc__num">
          <label htmlFor={`${id}-e`}>
            Empresa <span className="opt">(opcional)</span>
          </label>
          <input id={`${id}-e`} value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Ej. Barber 1930" />
        </div>
        <div className="field calc__num">
          <label htmlFor={`${id}-r`}>
            RFC <span className="opt">(opcional)</span>
          </label>
          <input id={`${id}-r`} value={rfc} onChange={(e) => setRfc(e.target.value)} maxLength={13} autoCapitalize="characters" />
        </div>
      </div>

      <table className="calc__table calc__lines">
        <thead>
          <tr>
            <th>Pieza</th>
            <th>Cantidad</th>
            <th>Precio c/u</th>
            <th>Importe</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => {
            const p = byName(l.name);
            const auto = p ? priceFor(p, l.qty, s) : 0;
            const unit = l.unit ?? auto;
            return (
              <tr key={i}>
                <td>
                  <select value={l.name} onChange={(e) => setLine(i, { name: e.target.value, unit: null })} aria-label={`Pieza ${i + 1}`}>
                    {!p && <option value={l.name}>{l.name} (ya no existe)</option>}
                    {pieces.map((x) => (
                      <option key={x.name} value={x.name}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  <input
                    className="calc__qty"
                    type="number"
                    min={1}
                    step="1"
                    value={l.qty}
                    onChange={(e) => setLine(i, { qty: Math.max(0, Math.round(num(e.target.value))) })}
                    aria-label={`Cantidad ${i + 1}`}
                  />
                </td>
                <td>
                  <span className="calc__input calc__cell">
                    <span>$</span>
                    <input
                      type="number"
                      min={0}
                      step="any"
                      value={unit}
                      onChange={(e) => setLine(i, { unit: num(e.target.value) })}
                      aria-label={`Precio por pieza ${i + 1}`}
                    />
                  </span>
                  {l.unit != null && l.unit !== auto && (
                    <button type="button" className="calc__link" onClick={() => setLine(i, { unit: null })}>
                      usar {money(auto)}
                    </button>
                  )}
                </td>
                <td>{money(unit * l.qty)}</td>
                <td>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
                    aria-label={`Quitar pieza ${i + 1}`}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        className="btn btn--ghost btn--sm"
        onClick={() => setLines((ls) => [...ls, { name: pieces[0].name, qty: 1, unit: null }])}
      >
        + Agregar pieza
      </button>
      <p className="admin__muted">El precio sale solo según la cantidad (tus precios por cantidad); puedes cambiarlo para esta cotización.</p>

      <fieldset className="calc__invoice">
        <legend>¿Lleva factura?</legend>
        <label>
          <input type="radio" name={`${id}-inv`} checked={invoice === 'none'} onChange={() => setInvoice('none')} /> Sin factura (sin IVA)
        </label>
        <label>
          <input type="radio" name={`${id}-inv`} checked={invoice === 'add'} onChange={() => setInvoice('add')} /> Con factura: sumar IVA {s.ivaRate}%
          a mis precios
        </label>
        <label>
          <input type="radio" name={`${id}-inv`} checked={invoice === 'included'} onChange={() => setInvoice('included')} /> Con factura: mis precios
          ya incluyen IVA
        </label>
        {invoice !== 'none' && (
          <label className="calc__check">
            <input type="checkbox" checked={retain} onChange={(e) => setRetain(e.target.checked)} /> El cliente es empresa (persona moral) y me
            retiene ISR {s.isrRetRate}%
          </label>
        )}
      </fieldset>

      <div className="field">
        <label htmlFor={`${id}-n`}>
          Notas para el cliente <span className="opt">(opcional, una por línea)</span>
        </label>
        <textarea
          id={`${id}-n`}
          rows={3}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder={'Ej. Tiempo de entrega: 7 días hábiles después de aprobar el diseño.\nAnticipo del 50% para iniciar.'}
        />
      </div>

      <table className="calc__table calc__sum">
        <tbody>
          {invoice !== 'none' && (
            <>
              <tr>
                <td>Subtotal</td>
                <td>{money(totals.subtotal)}</td>
              </tr>
              <tr>
                <td>IVA {s.ivaRate}%</td>
                <td>{money(totals.iva)}</td>
              </tr>
              {totals.isr > 0 && (
                <tr>
                  <td>Retención ISR {s.isrRetRate}%</td>
                  <td>-{money(totals.isr)}</td>
                </tr>
              )}
            </>
          )}
          <tr className="calc__total">
            <td>Total</td>
            <td>{money(totals.total)}</td>
          </tr>
        </tbody>
      </table>

      <label className="calc__check">
        <input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Agregar una hoja con mi desglose de costos y
        ganancia (solo para mí, no se la mandes al cliente)
      </label>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn" onClick={download} disabled={busy}>
        {busy ? 'Haciendo el PDF…' : 'Descargar PDF'}
      </button>
    </div>
  );
}
