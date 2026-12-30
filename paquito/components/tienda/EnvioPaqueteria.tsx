'use client';

import { useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { mxn } from '@/lib/tienda';
import { fechaEnvio, fechaLarga } from '@/lib/entregas';
import type { LineaCanasta } from '@/lib/carrito';

export type Opcion = { id: string; paqueteria: string; servicioNombre: string; dias: string; precio: number };
export type EnvioValor = {
  direccion: { cp: string; colonia: string; calle: string; numero: string; interior: string; referencia: string };
  opcion: Opcion | null;
};
export const ENVIO_VACIO: EnvioValor = { direccion: { cp: '', colonia: '', calle: '', numero: '', interior: '', referencia: '' }, opcion: null };

export const envioCompleto = (v: EnvioValor) =>
  /^\d{5}$/.test(v.direccion.cp) &&
  v.direccion.colonia.trim().length > 1 &&
  v.direccion.calle.trim().length > 1 &&
  v.direccion.numero.trim() !== '' &&
  v.opcion !== null;

/** Dirección del cliente y cotización en vivo con DHL, Estafeta y FedEx según su código postal. */
export function EnvioPaqueteria(props: {
  lineas: LineaCanasta[];
  valor: EnvioValor;
  onChange: Dispatch<SetStateAction<EnvioValor>>;
  marcar: boolean;
  recotizar: number;
  prepDias: number;
}) {
  const v = props.valor;
  const d = v.direccion;
  const [geo, setGeo] = useState<{ ciudad: string; estado: string; colonias: string[] } | null>(null);
  const [opciones, setOpciones] = useState<Opcion[] | null>(null);
  const [gratis, setGratis] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState('');
  const [otraColonia, setOtraColonia] = useState(false);

  const set = (cambios: Partial<EnvioValor['direccion']>) => props.onChange((x) => ({ ...x, direccion: { ...x.direccion, ...cambios } }));

  // Con el código postal completo: buscamos ciudad/colonias y cotizamos.
  useEffect(() => {
    const cp = d.cp;
    if (!/^\d{5}$/.test(cp)) {
      setGeo(null);
      setOpciones(null);
      return;
    }
    let vivo = true;
    setCargando(true);
    setError('');
    Promise.all([
      fetch(`/api/tienda/cp?cp=${cp}`).then((r) => r.json().then((j) => (r.ok ? j : Promise.reject(new Error(j.error))))),
      fetch('/api/tienda/cotizar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cp, lineas: props.lineas }),
      }).then((r) => r.json()),
    ])
      .then(([g, c]) => {
        if (!vivo) return;
        setGeo(g);
        const ops = (c.opciones ?? []) as Opcion[];
        setOpciones(ops);
        setGratis(Boolean(c.gratis));
        // Si solo hay una opción (envío gratis o precio fijo) la elegimos; si cambió el precio, se vuelve a elegir.
        props.onChange((x) => ({ ...x, opcion: ops.find((o) => o.id === x.opcion?.id) ?? (c.gratis || ops.length === 1 ? ops[0] : null) }));
      })
      .catch((e: Error) => {
        if (!vivo) return;
        setGeo(null);
        setOpciones(null);
        setError(e.message || 'No pudimos revisar ese código postal.');
        props.onChange((x) => ({ ...x, opcion: null }));
      })
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d.cp, JSON.stringify(props.lineas), props.recotizar]);

  const bad = (x: boolean) => (props.marcar && x ? ' is-bad' : '');

  return (
    <div className="envio">
      <div className="shop__grid">
        <div className={`field${bad(!/^\d{5}$/.test(d.cp) || !!error)}`}>
          <label htmlFor="e-cp">Código postal</label>
          <input
            id="e-cp"
            value={d.cp}
            onChange={(e) => set({ cp: e.target.value.replace(/\D/g, '').slice(0, 5) })}
            inputMode="numeric"
            autoComplete="postal-code"
            placeholder="Ej. 52140"
          />
        </div>
        {geo && (
          <div className="field">
            <label>Ciudad y estado</label>
            <input value={`${geo.ciudad}, ${geo.estado}`} readOnly tabIndex={-1} />
          </div>
        )}
      </div>
      {error && <p className="shop__error">{error}</p>}
      {cargando && <p className="shop__hint">Buscando el mejor precio de envío…</p>}

      {geo && (
        <>
          <div className="shop__grid">
            <div className={`field${bad(d.colonia.trim().length < 2)}`}>
              <label htmlFor="e-col">Colonia</label>
              {geo.colonias.length > 0 && !otraColonia ? (
                <select
                  id="e-col"
                  value={d.colonia}
                  onChange={(e) => (e.target.value === '__otra' ? (setOtraColonia(true), set({ colonia: '' })) : set({ colonia: e.target.value }))}
                >
                  <option value="">Elige tu colonia…</option>
                  {geo.colonias.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                  <option value="__otra">No aparece mi colonia</option>
                </select>
              ) : (
                <input id="e-col" value={d.colonia} onChange={(e) => set({ colonia: e.target.value })} autoComplete="address-level3" />
              )}
            </div>
            <div className={`field${bad(d.calle.trim().length < 2)}`}>
              <label htmlFor="e-calle">Calle</label>
              <input id="e-calle" value={d.calle} onChange={(e) => set({ calle: e.target.value })} autoComplete="address-line1" maxLength={120} />
            </div>
            <div className={`field${bad(!d.numero.trim())}`}>
              <label htmlFor="e-num">Número exterior</label>
              <input id="e-num" value={d.numero} onChange={(e) => set({ numero: e.target.value })} maxLength={20} />
            </div>
            <div className="field">
              <label htmlFor="e-int">Número interior (opcional)</label>
              <input id="e-int" value={d.interior} onChange={(e) => set({ interior: e.target.value })} maxLength={20} />
            </div>
          </div>
          <div className="field">
            <label htmlFor="e-ref">Referencias (opcional)</label>
            <input
              id="e-ref"
              value={d.referencia}
              onChange={(e) => set({ referencia: e.target.value })}
              maxLength={200}
              placeholder="Entre qué calles, color de la casa…"
            />
          </div>
        </>
      )}

      {opciones && opciones.length > 0 && (
        <p className="shop__hint envio__prep">
          📦 Lo preparamos en {props.prepDias} día{props.prepDias === 1 ? '' : 's'} de trabajo y lo mandamos el{' '}
          <strong>{fechaLarga(fechaEnvio(props.prepDias))}</strong>. Los días de cada paquetería cuentan desde ese día.
          {gratis &&
            ' Tu compra de $1,000 o más incluye envío gratis por la opción más económica; si lo quieres más rápido, pagas solo la diferencia.'}
        </p>
      )}
      {opciones && opciones.length > 0 && (
        <div className={`choice envio__ops${bad(!v.opcion)}`} role="radiogroup" aria-label="Paquetería">
          {opciones.map((o) => (
            <label key={o.id} className={`choice__opt${v.opcion?.id === o.id ? ' is-on' : ''}`}>
              <input type="radio" name="opcion-envio" checked={v.opcion?.id === o.id} onChange={() => props.onChange((x) => ({ ...x, opcion: o }))} />
              <strong>
                {o.paqueteria} · {o.precio === 0 ? 'Gratis' : gratis ? `+${mxn(o.precio)}` : mxn(o.precio)}
              </strong>
              <span>
                {o.servicioNombre} · {o.dias}
              </span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
