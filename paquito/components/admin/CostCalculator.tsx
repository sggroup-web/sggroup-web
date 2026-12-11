'use client';

import { useEffect, useId, useMemo, useState } from 'react';

/*
 * Calculadora de costos y precios (solo admin).
 * Pones los gramos y el tiempo que dice el programa de impresión (Bambu Studio),
 * eliges qué extras lleva la pieza y te dice cuánto te cuesta, el precio sugerido y los precios de mayoreo.
 * Todo se guarda en este navegador (no en la base de datos): tus costos y tus productos guardados.
 */

type Extra = { id: string; name: string; packPrice: number; packQty: number };
type Tier = { min: number; off: number };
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
};
type Piece = { name: string; grams: number; hours: number; minutes: number; workMin: number; extras: Record<string, number>; other: number };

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
};
const EMPTY_PIECE: Piece = { name: '', grams: 10, hours: 0, minutes: 40, workMin: 5, extras: { nfc: 1, argolla: 1, bolsa: 1 }, other: 0 };

const SETTINGS_KEY = 'pl3d-calc-settings';
const PIECES_KEY = 'pl3d-calc-pieces';

const money = (n: number) => `$${n.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
/** Precios de venta redondeados a $5 (se ven más limpios). */
const round5 = (n: number) => Math.max(5, Math.round(n / 5) * 5);
const num = (v: string) => {
  const n = parseFloat(v.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 ? n : 0;
};

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function costOf(piece: Piece, s: Settings) {
  const hours = piece.hours + piece.minutes / 60;
  const material = piece.grams * (s.spoolPrice / (s.spoolGrams || 1));
  const power = hours * s.powerPerHour;
  const wear = hours * (s.printerPrice / (s.printerHours || 1));
  const fails = ((material + power + wear) * s.failPct) / 100;
  const extras = s.extras.reduce((sum, e) => sum + (piece.extras[e.id] ?? 0) * (e.packPrice / (e.packQty || 1)), 0) + piece.other;
  const work = (piece.workMin / 60) * s.hourly;
  const total = material + power + wear + fails + extras + work;
  return { material, power, wear, fails, extras, work, total };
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

export function CostCalculator() {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [piece, setPiece] = useState<Piece>(EMPTY_PIECE);
  const [saved, setSaved] = useState<Piece[]>([]);
  const [ready, setReady] = useState(false);
  const nameId = useId();

  useEffect(() => {
    setS(load(SETTINGS_KEY, DEFAULTS));
    try {
      setSaved(JSON.parse(localStorage.getItem(PIECES_KEY) ?? '[]'));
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
  const retail = round5(c.total * s.markup);
  const minPrice = c.total * s.floor;

  const save = () => {
    const name = piece.name.trim() || `Pieza ${saved.length + 1}`;
    setSaved((list) => [...list.filter((p) => p.name !== name), { ...piece, name }]);
    setP({ name });
  };

  return (
    <div className="calc">
      <div className="admin-card">
        <h2 className="admin-card__title">Calcular una pieza</h2>
        <p className="admin__muted">
          Copia los gramos y el tiempo que te dice Bambu Studio al preparar la impresión (si imprimes varias piezas en una cama, divide entre cuántas
          salen).
        </p>
        <div className="field">
          <label htmlFor={nameId}>Nombre</label>
          <input id={nameId} value={piece.name} onChange={(e) => setP({ name: e.target.value })} placeholder="Ej. Llavero NFC Barber" />
        </div>
        <div className="calc__row">
          <NumField label="Gramos de filamento" value={piece.grams} onChange={(grams) => setP({ grams })} suffix="g" />
          <NumField label="Horas" value={piece.hours} onChange={(hours) => setP({ hours })} step="1" suffix="h" />
          <NumField label="Minutos" value={piece.minutes} onChange={(minutes) => setP({ minutes })} step="1" suffix="min" />
        </div>
        <div className="calc__row">
          <NumField
            label="Tu trabajo (quitar soportes, NFC, empacar)"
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

        <p className="calc__retail">
          Precio al público sugerido: <strong>{money(retail)}</strong>
          <span className="admin__muted"> (ganas {money(retail - c.total)} por pieza)</span>
        </p>

        <h3 className="calc__sub">Mayoreo</h3>
        <table className="calc__table calc__tiers">
          <thead>
            <tr>
              <th>Piezas</th>
              <th>Descuento</th>
              <th>Precio c/u</th>
              <th>Ganas c/u</th>
            </tr>
          </thead>
          <tbody>
            {s.tiers.map((t) => {
              const price = round5(retail * (1 - t.off / 100));
              const low = price < minPrice;
              return (
                <tr key={t.min} className={low ? 'is-low' : ''}>
                  <td>{t.min}+</td>
                  <td>{t.off}%</td>
                  <td>{money(price)}</td>
                  <td>
                    {money(price - c.total)}
                    {low && <span className="calc__warn"> · muy bajo</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="admin__muted">
          «Muy bajo» = menos de {s.floor} veces tu costo ({money(minPrice)}). Ahí casi no ganas si algo sale mal.
        </p>
        <button type="button" className="btn btn--sm" onClick={save}>
          Guardar esta pieza
        </button>
      </div>

      {saved.length > 0 && (
        <div className="admin-card">
          <h2 className="admin-card__title">Mis piezas guardadas</h2>
          <table className="calc__table calc__saved">
            <thead>
              <tr>
                <th>Pieza</th>
                <th>Costo</th>
                <th>Público</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {saved.map((p) => {
                const cost = costOf(p, s).total;
                return (
                  <tr key={p.name}>
                    <td>{p.name}</td>
                    <td>{money(cost)}</td>
                    <td>{money(round5(cost * s.markup))}</td>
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
          <p className="admin__muted">Si cambias tus costos abajo, estos precios se recalculan solos.</p>
        </div>
      )}

      <details className="admin-card calc__settings">
        <summary className="admin-card__title">Mis costos (cámbialos cuando suban los precios)</summary>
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
          <NumField label="Precio al público = costo ×" value={s.markup} onChange={(markup) => set({ markup })} step="0.1" />
          <NumField label="Mayoreo nunca debajo de costo ×" value={s.floor} onChange={(floor) => set({ floor })} step="0.1" />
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

        <h3 className="calc__sub">Descuentos de mayoreo</h3>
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
        <button type="button" className="btn btn--ghost btn--sm account__danger" onClick={() => setS(DEFAULTS)}>
          Volver a los valores iniciales
        </button>
      </details>
    </div>
  );
}
