'use client';

import { useMemo, useState } from 'react';
import { DISENOS, PAQUETES, PRECIOS_NFC, paquete, PRECIO_SUELTO, normalizarDato, type DisenoId } from '@/lib/tienda';
import { ElegirPaquete } from './Checkout';
import { AgregarCanasta } from './AgregarCanasta';

type Counts = Record<DisenoId, number>;

/** Reparte las piezas entre los 5 diseños lo más parejo posible. */
function repartir(piezas: number): Counts {
  const c = Object.fromEntries(DISENOS.map((d) => [d.id, 0])) as Counts;
  for (let i = 0; i < piezas; i++) c[DISENOS[i % DISENOS.length].id]++;
  return c;
}

export function TiendaClicker() {
  const [paqueteId, setPaqueteId] = useState('p10');
  const p = paquete(paqueteId)!;
  const [counts, setCounts] = useState<Counts>(() => repartir(10));
  const [configurados, setConfigurados] = useState<boolean | null>(null);
  const [datos, setDatos] = useState<Record<string, string>>({});
  const [intentado, setIntentado] = useState(false);

  const elegirPaquete = (id: string) => {
    setPaqueteId(id);
    setCounts(repartir(paquete(id)!.piezas));
  };

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const faltan = p.piezas - total;
  const cambiar = (id: DisenoId, d: 1 | -1) =>
    setCounts((c) => {
      const n = c[id] + d;
      if (n < 0 || (d === 1 && total >= p.piezas)) return c;
      return { ...c, [id]: n };
    });

  // Lista de llaveros (uno por pieza), en el orden de los diseños.
  const llaveros = useMemo(
    () => DISENOS.flatMap((d) => Array.from({ length: counts[d.id] }, (_, k) => ({ d, key: `${d.id}-${k}`, n: k + 1 }))),
    [counts],
  );

  const errores = {
    piezas: faltan !== 0,
    configurados: configurados === null,
    datos: configurados === true && llaveros.some((l) => !normalizarDato(l.d.id, datos[l.key] ?? '')),
  };
  const mark = (bad: boolean) => (intentado && bad ? ' is-bad' : '');

  const validar = () =>
    Object.values(errores).some(Boolean)
      ? null
      : {
          configurados: configurados === true,
          items: llaveros.map((l) => ({ diseno: l.d.id, dato: configurados ? (datos[l.key] ?? '') : undefined })),
        };

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      <ElegirPaquete paquetes={PAQUETES} precios={PRECIOS_NFC} valor={paqueteId} suelto={PRECIO_SUELTO} onChange={elegirPaquete} />
      {/* 2. Diseños */}
      <fieldset className={`shop__step${mark(errores.piezas)}`}>
        <legend>
          <span className="shop__num">2</span> Combina los diseños
        </legend>
        <p className="shop__hint">
          Elige cuántos quieres de cada uno. {faltan > 0 ? <strong>Te faltan {faltan}.</strong> : <strong>¡Listo, {p.piezas} llaveros!</strong>}
        </p>
        <ul className="mix">
          {DISENOS.map((d) => (
            <li key={d.id} className="mix__item">
              <img
                src={`/tienda/${d.foto}-480.webp`}
                alt={`Llavero NFC clicker ${d.nombre}`}
                width={480}
                height={600}
                loading="lazy"
                decoding="async"
              />
              <span className="mix__name">{d.nombre}</span>
              <span className="mix__ctrl">
                <button type="button" onClick={() => cambiar(d.id, -1)} disabled={counts[d.id] === 0} aria-label={`Quitar un ${d.nombre}`}>
                  −
                </button>
                <output aria-live="polite" aria-label={`${d.nombre}: ${counts[d.id]}`}>
                  {counts[d.id]}
                </output>
                <button type="button" onClick={() => cambiar(d.id, 1)} disabled={faltan === 0} aria-label={`Agregar un ${d.nombre}`}>
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      </fieldset>

      {/* 3. Configuración */}
      <fieldset className={`shop__step${mark(errores.configurados || errores.datos)}`}>
        <legend>
          <span className="shop__num">3</span> ¿Te los mandamos configurados?
        </legend>
        <div className="choice">
          <label className={`choice__opt${configurados === true ? ' is-on' : ''}`}>
            <input type="radio" name="config" checked={configurados === true} onChange={() => setConfigurados(true)} />
            <strong>Sí, configúrenlos</strong>
            <span>Nos das tus enlaces y te llegan listos: acercas el celular y abre tu red. Sin costo extra.</span>
          </label>
          <label className={`choice__opt${configurados === false ? ' is-on' : ''}`}>
            <input type="radio" name="config" checked={configurados === false} onChange={() => setConfigurados(false)} />
            <strong>No, yo los configuro</strong>
            <span>Te llegan en blanco y los programas tú con tu celular. Abajo están las instrucciones.</span>
          </label>
        </div>

        {configurados && (
          <ol className="datos">
            {llaveros.map((l, i) => {
              const v = datos[l.key] ?? '';
              const bad = intentado && !normalizarDato(l.d.id, v);
              const id = `dato-${l.key}`;
              return (
                <li key={l.key} className={`field datos__row${bad ? ' is-bad' : ''}`}>
                  <label htmlFor={id}>
                    <span className="datos__dot" style={{ background: l.d.color }} aria-hidden="true" />
                    {i + 1}. {l.d.nombre}
                    {counts[l.d.id] > 1 ? ` #${l.n}` : ''} · <span className="datos__ask">{l.d.pide}</span>
                  </label>
                  <input
                    id={id}
                    value={v}
                    inputMode={l.d.id === 'whatsapp' ? 'tel' : 'url'}
                    autoComplete="off"
                    placeholder={l.d.ejemplo}
                    onChange={(e) => setDatos((d) => ({ ...d, [l.key]: e.target.value }))}
                    aria-invalid={bad || undefined}
                  />
                  {bad && <span className="datos__err">Revisa este dato: {l.d.pide.toLowerCase()}.</span>}
                </li>
              );
            })}
          </ol>
        )}
      </fieldset>

      <AgregarCanasta
        producto="llaveros-nfc"
        paso={4}
        paquete={p}
        resumen={`${p.nombre} · ${p.piezas} llaveros`}
        validar={validar}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}
