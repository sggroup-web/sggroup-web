'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { costOf, money, num, suggested, verdict, type PrintCosts, type PrintPiece } from '@/lib/print-cost';
import { SITE, waLink } from '@/lib/site';
import './hub.css';
import './makercalc.css';

/*
 * Calculadora pública para makers (#calculadora): cualquiera con impresora 3D pone SUS costos y los datos de su
 * laminador, y ve cuánto le cuesta la pieza y cuánto cobrar. Todo se queda en su navegador; no se manda a ningún lado.
 */

const HASH = '#calculadora';
const COSTS_KEY = 'pl3d-maker-costs';
const PIECE_KEY = 'pl3d-maker-piece';

const DEFAULT_COSTS: PrintCosts = {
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
    { id: 'argolla', name: 'Argolla', packPrice: 200, packQty: 100 },
    { id: 'nfc', name: 'Chip NFC', packPrice: 300, packQty: 200 },
  ],
  tiers: [
    { min: 10, off: 20 },
    { min: 50, off: 30 },
    { min: 100, off: 40 },
  ],
};
const DEFAULT_PIECE: PrintPiece = {
  mode: 'single',
  batchQty: 12,
  designMin: 30,
  grams: 10,
  hours: 0,
  minutes: 40,
  workMin: 5,
  extras: {},
  other: 0,
};

function load<T extends object>(key: string, fallback: T): { value: T; found: boolean } {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { value: { ...fallback, ...JSON.parse(raw) }, found: true } : { value: fallback, found: false };
  } catch {
    return { value: fallback, found: false };
  }
}

function NumField({
  label,
  value,
  onChange,
  step = 'any',
  prefix,
  suffix,
  hint,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  step?: string;
  prefix?: string;
  suffix?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <div className="field mcalc__num">
      <label htmlFor={id}>{label}</label>
      <span className="mcalc__input">
        {prefix && <span>{prefix}</span>}
        <input
          id={id}
          type="number"
          inputMode="decimal"
          min={0}
          step={step}
          value={value}
          onChange={(e) => onChange(num(e.target.value))}
          aria-describedby={hint ? `${id}-h` : undefined}
        />
        {suffix && <span>{suffix}</span>}
      </span>
      {hint && (
        <small id={`${id}-h`} className="mcalc__hint">
          {hint}
        </small>
      )}
    </div>
  );
}

/** Ayuda para sacar la luz por hora: watts de la impresora × precio del kWh. */
function PowerHelper({ onUse }: { onUse: (perHour: number) => void }) {
  const [watts, setWatts] = useState('');
  const [kwh, setKwh] = useState('');
  const id = useId();
  const w = num(watts);
  const p = num(kwh);
  const result = (w / 1000) * p;
  return (
    <details className="mcalc__helper">
      <summary>¿No sabes cuánto gastas de luz por hora? Calcúlalo aquí</summary>
      <p className="mcalc__hint">
        Los watts vienen en la hoja de tu impresora (usa el consumo promedio, no el máximo). El precio del kWh viene en tu recibo de luz.
      </p>
      <div className="mcalc__row">
        <div className="field mcalc__num">
          <label htmlFor={`${id}-w`}>Watts de tu impresora</label>
          <span className="mcalc__input">
            <input id={`${id}-w`} type="number" inputMode="decimal" min={0} value={watts} onChange={(e) => setWatts(e.target.value)} />
            <span>W</span>
          </span>
        </div>
        <div className="field mcalc__num">
          <label htmlFor={`${id}-k`}>Precio del kWh</label>
          <span className="mcalc__input">
            <span>$</span>
            <input id={`${id}-k`} type="number" inputMode="decimal" min={0} value={kwh} onChange={(e) => setKwh(e.target.value)} />
          </span>
        </div>
      </div>
      {w > 0 && p > 0 && (
        <p className="mcalc__helper-out">
          Te sale en <strong>{money(result)}</strong> por hora.{' '}
          <button type="button" className="mcalc__link" onClick={() => onUse(Math.round(result * 100) / 100)}>
            Usar este valor
          </button>
        </p>
      )}
    </details>
  );
}

function Calculator() {
  const [s, setS] = useState<PrintCosts>(DEFAULT_COSTS);
  const [piece, setPiece] = useState<PrintPiece>(DEFAULT_PIECE);
  const [ready, setReady] = useState(false);
  const [firstTime, setFirstTime] = useState(false);
  const [myPrice, setMyPrice] = useState('');
  const extraId = useId();

  useEffect(() => {
    const costs = load(COSTS_KEY, DEFAULT_COSTS);
    setS(costs.value);
    setFirstTime(!costs.found);
    setPiece(load(PIECE_KEY, DEFAULT_PIECE).value);
    setReady(true);
  }, []);
  useEffect(() => {
    if (ready) localStorage.setItem(COSTS_KEY, JSON.stringify(s));
  }, [s, ready]);
  useEffect(() => {
    if (ready) localStorage.setItem(PIECE_KEY, JSON.stringify(piece));
  }, [piece, ready]);

  const set = (patch: Partial<PrintCosts>) => setS((x) => ({ ...x, ...patch }));
  const setP = (patch: Partial<PrintPiece>) => setPiece((x) => ({ ...x, ...patch }));
  const c = useMemo(() => costOf(piece, s), [piece, s]);
  const sugg = suggested(c.total, s);
  const batch = piece.mode === 'batch';
  const mine = num(myPrice);
  const mineV = verdict(mine, c.total, s.floor);

  const reset = () => {
    if (!window.confirm('¿Regresar todos los valores a como venían? Se borran tus costos guardados en este navegador.')) return;
    setS(DEFAULT_COSTS);
    setPiece(DEFAULT_PIECE);
    setMyPrice('');
  };

  if (!ready) return null;

  return (
    <div className="mcalc">
      <div className="mcalc__intro">
        <h1 id="mcalc-title">¿Cuánto cobrar por tu impresión 3D?</h1>
        <p>
          Pon tus costos una vez y luego solo copia los gramos y el tiempo que te da tu laminador (Bambu Studio, OrcaSlicer, Cura, PrusaSlicer…). Te
          decimos cuánto te cuesta la pieza y cuánto te conviene cobrar.
        </p>
        <p className="mcalc__hint">Gratis. Lo que escribes se guarda solo en este navegador; no se manda a ningún lado.</p>
      </div>

      <details className="mcalc__card mcalc__settings" open={firstTime}>
        <summary>
          <span className="mcalc__step">1</span> Tus costos <small>(ponlos una vez; se guardan)</small>
        </summary>
        <div className="mcalc__row">
          <NumField label="Precio del rollo" value={s.spoolPrice} onChange={(spoolPrice) => set({ spoolPrice })} prefix="$" />
          <NumField label="Gramos del rollo" value={s.spoolGrams} onChange={(spoolGrams) => set({ spoolGrams })} suffix="g" />
        </div>
        <div className="mcalc__row">
          <NumField label="Lo que te costó la impresora" value={s.printerPrice} onChange={(printerPrice) => set({ printerPrice })} prefix="$" />
          <NumField
            label="Horas de uso que le calculas"
            value={s.printerHours}
            onChange={(printerHours) => set({ printerHours })}
            step="100"
            suffix="h"
            hint="Para repartir lo que costó entre las horas que la vas a usar."
          />
        </div>
        <div className="mcalc__row">
          <NumField label="Luz por hora de impresión" value={s.powerPerHour} onChange={(powerPerHour) => set({ powerPerHour })} prefix="$" />
          <NumField
            label="Impresiones que salen mal"
            value={s.failPct}
            onChange={(failPct) => set({ failPct })}
            suffix="%"
            hint="De cada 100, cuántas tienes que repetir."
          />
        </div>
        <PowerHelper onUse={(powerPerHour) => set({ powerPerHour })} />
        <div className="mcalc__row">
          <NumField label="Lo que quieres ganar por hora de tu trabajo" value={s.hourly} onChange={(hourly) => set({ hourly })} prefix="$" />
          <NumField
            label="Precio sugerido = costo ×"
            value={s.markup}
            onChange={(markup) => set({ markup })}
            step="0.1"
            hint="2.5 quiere decir cobrar 2.5 veces lo que te cuesta."
          />
        </div>

        <h3 className="mcalc__sub">Descuentos de mayoreo</h3>
        <div className="mcalc__row">
          {s.tiers.map((t, i) => (
            <div key={i} className="mcalc__tier">
              <NumField
                label="Desde"
                value={t.min}
                step="1"
                suffix="pzs"
                onChange={(min) => set({ tiers: s.tiers.map((x, j) => (j === i ? { ...x, min: Math.max(2, Math.round(min)) } : x)) })}
              />
              <NumField
                label="Descuento"
                value={t.off}
                step="1"
                suffix="%"
                onChange={(off) => set({ tiers: s.tiers.map((x, j) => (j === i ? { ...x, off: Math.min(90, off) } : x)) })}
              />
            </div>
          ))}
        </div>

        <h3 className="mcalc__sub">Extras que usas (argollas, imanes, chips, cajitas…)</h3>
        {s.extras.map((e, i) => (
          <div key={e.id} className="mcalc__row mcalc__extra">
            <div className="field mcalc__num">
              <label htmlFor={`${extraId}-${i}`}>Nombre</label>
              <input
                id={`${extraId}-${i}`}
                value={e.name}
                maxLength={30}
                onChange={(ev) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, name: ev.target.value } : x)) })}
              />
            </div>
            <NumField
              label="Precio del paquete"
              value={e.packPrice}
              prefix="$"
              onChange={(packPrice) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, packPrice } : x)) })}
            />
            <NumField
              label="Piezas del paquete"
              value={e.packQty}
              step="1"
              onChange={(packQty) => set({ extras: s.extras.map((x, j) => (j === i ? { ...x, packQty: Math.max(1, Math.round(packQty)) } : x)) })}
            />
            <button
              type="button"
              className="btn btn--ghost mcalc__btn"
              onClick={() => set({ extras: s.extras.filter((x) => x.id !== e.id) })}
              aria-label={`Quitar ${e.name || 'extra'}`}
            >
              Quitar
            </button>
          </div>
        ))}
        {s.extras.length < 8 && (
          <button
            type="button"
            className="btn btn--ghost mcalc__btn"
            onClick={() => set({ extras: [...s.extras, { id: `x${Date.now()}`, name: '', packPrice: 0, packQty: 1 }] })}
          >
            + Agregar extra
          </button>
        )}
      </details>

      <section className="mcalc__card" aria-labelledby="mcalc-piece">
        <h2 id="mcalc-piece" className="mcalc__h2">
          <span className="mcalc__step">2</span> Tu pieza
        </h2>
        <div className="mcalc__mode" role="radiogroup" aria-label="Qué vas a calcular">
          <button type="button" role="radio" aria-checked={!batch} className={!batch ? 'is-on' : ''} onClick={() => setP({ mode: 'single' })}>
            <strong>1 pieza</strong>
            <span>Una pieza sola en la cama</span>
          </button>
          <button type="button" role="radio" aria-checked={batch} className={batch ? 'is-on' : ''} onClick={() => setP({ mode: 'batch' })}>
            <strong>Lote</strong>
            <span>Varias piezas en una misma cama</span>
          </button>
        </div>
        <p className="mcalc__hint">
          {batch
            ? 'Copia los gramos y el tiempo de TODA la cama, y cuántas piezas salen. Se reparte solo entre las piezas.'
            : 'Copia los gramos y el tiempo que te da tu laminador para esta pieza.'}
        </p>
        {batch && (
          <div className="mcalc__row">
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
        <div className="mcalc__row">
          <NumField
            label={batch ? 'Gramos de toda la cama' : 'Gramos de filamento'}
            value={piece.grams}
            onChange={(grams) => setP({ grams })}
            suffix="g"
          />
          <NumField label="Horas" value={piece.hours} onChange={(hours) => setP({ hours })} step="1" suffix="h" />
          <NumField label="Minutos" value={piece.minutes} onChange={(minutes) => setP({ minutes })} step="1" suffix="min" />
        </div>
        <div className="mcalc__row">
          <NumField
            label={batch ? 'Tu trabajo por cada pieza' : 'Tu trabajo (diseño, quitar soportes, empacar)'}
            value={piece.workMin}
            onChange={(workMin) => setP({ workMin })}
            step="1"
            suffix="min"
          />
          <NumField label="Otro gasto por pieza (pintura, envío…)" value={piece.other} onChange={(other) => setP({ other })} prefix="$" />
        </div>
        {s.extras.length > 0 && (
          <fieldset className="mcalc__extras">
            <legend>Extras que lleva cada pieza</legend>
            {s.extras.map((e) => (
              <NumField
                key={e.id}
                label={`${e.name || 'Extra'} (${money(e.packPrice / (e.packQty || 1))} c/u)`}
                value={piece.extras[e.id] ?? 0}
                onChange={(n) => setP({ extras: { ...piece.extras, [e.id]: n } })}
                step="1"
              />
            ))}
          </fieldset>
        )}
      </section>

      <section className="mcalc__card mcalc__result" aria-labelledby="mcalc-res" aria-live="polite">
        <h2 id="mcalc-res" className="mcalc__h2">
          <span className="mcalc__step">3</span> Lo que te cuesta y cuánto cobrar
        </h2>
        <table className="mcalc__table">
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
              <td>Impresiones que salen mal ({s.failPct}%)</td>
              <td>{money(c.fails)}</td>
            </tr>
            <tr>
              <td>Extras y otros gastos</td>
              <td>{money(c.extras)}</td>
            </tr>
            <tr>
              <td>Tu trabajo</td>
              <td>{money(c.work)}</td>
            </tr>
            <tr className="mcalc__total">
              <td>Te cuesta cada pieza</td>
              <td>{money(c.total)}</td>
            </tr>
          </tbody>
        </table>

        <p className="mcalc__retail">
          Te conviene cobrar unos <strong>{money(sugg[0].price)}</strong> por pieza.
        </p>

        <h3 className="mcalc__sub">Si te piden varias</h3>
        <table className="mcalc__table mcalc__tiers">
          <thead>
            <tr>
              <th>Cantidad</th>
              <th>Precio c/u</th>
              <th>Ganas c/u</th>
            </tr>
          </thead>
          <tbody>
            {sugg.map((t) => (
              <tr key={t.min} className={verdict(t.price, c.total, s.floor).cls}>
                <td>{t.min === 1 ? '1 pieza' : `${t.min} o más`}</td>
                <td>{money(t.price)}</td>
                <td>{money(t.price - c.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {batch && (
          <p className="mcalc__batch">
            Todo el lote de <strong>{piece.batchQty} piezas</strong> te cuesta <strong>{money(c.total * piece.batchQty)}</strong>.
          </p>
        )}

        <div className="mcalc__mine">
          <div className="field mcalc__num">
            <label htmlFor={`${extraId}-mine`}>¿Ya tienes un precio en mente? Escríbelo</label>
            <span className="mcalc__input">
              <span>$</span>
              <input
                id={`${extraId}-mine`}
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                placeholder="Ej. 40"
                value={myPrice}
                onChange={(e) => setMyPrice(e.target.value)}
              />
            </span>
          </div>
          {mine > 0 && (
            <p className={`mcalc__verdict ${mineV.cls}`}>
              {mine >= c.total ? (
                <>
                  Ganas <strong>{money(mine - c.total)}</strong> por pieza.
                </>
              ) : (
                <>
                  Pierdes <strong>{money(c.total - mine)}</strong> por pieza.
                </>
              )}{' '}
              {mineV.cls === 'is-ok' && 'Buen precio.'}
              {mineV.cls === 'is-low' && 'Está muy justo: cualquier falla se come tu ganancia.'}
              {mineV.cls === 'is-loss' && 'Ese precio no te alcanza ni para lo que te cuesta.'}
            </p>
          )}
        </div>
      </section>

      <aside className="mcalc__cta">
        <p>
          <strong>¿No te da tiempo o necesitas más volumen?</strong> En {SITE.name} imprimimos por ti: llaveros, exhibidores, trofeos y piezas a
          medida.
        </p>
        <a
          className="btn btn--primary"
          href={waLink(`Hola ${SITE.name}, vi la calculadora para makers y quiero cotizar una impresión.`)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Cotizar con {SITE.name}
        </a>
      </aside>

      <p className="mcalc__foot">
        <button type="button" className="mcalc__link" onClick={reset}>
          Regresar a los valores de ejemplo
        </button>
      </p>
    </div>
  );
}

/** Se abre encima de la página principal con #calculadora (no es una página aparte). */
export function MakerCalc() {
  const ref = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const check = () => setOpen(window.location.hash === HASH);
    check();
    window.addEventListener('hashchange', check);
    return () => window.removeEventListener('hashchange', check);
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
    if (open) {
      d.scrollTop = 0;
      document.documentElement.style.overflow = 'hidden';
    } else if (!d.ownerDocument.querySelector('dialog[open]')) {
      document.documentElement.style.overflow = '';
    }
  }, [open]);

  const close = useCallback(() => {
    setOpen(false);
    if (window.location.hash === HASH) window.history.replaceState(null, '', `${window.location.pathname}#makers`);
  }, []);

  return (
    <dialog ref={ref} className="hub" aria-labelledby="mcalc-title" onClose={() => open && close()}>
      {open && (
        <>
          <header className="hub__top">
            <img src="/brand/logo.webp" alt="" width={921} height={402} />
            <span className="hub__title">Calculadora para makers</span>
            <button type="button" className="hub__close" onClick={close} aria-label="Cerrar y volver a la página">
              ×
            </button>
          </header>
          <Calculator />
        </>
      )}
    </dialog>
  );
}
