'use client';

import { useState } from 'react';
import { MAX_FIGURAS, figura, mxn, paqueteFigura } from '@/lib/tienda';
import { AgregarCanasta } from './AgregarCanasta';

/** Compra de una figura Paqui-Toy: cuántas y si va armada o en piezas para armar. */
export function TiendaFigura({ id, guia }: { id: string; guia: string }) {
  const f = figura(id)!;
  const [n, setN] = useState(1);
  const [armado, setArmado] = useState<boolean | null>(null);
  const [intentado, setIntentado] = useState(false);
  const p = paqueteFigura(`${f.id}-${n}`)!;
  const OPCIONES = [
    { v: true, nombre: 'Armada', texto: 'Te llega lista para ponerla en tu escritorio.' },
    { v: false, nombre: 'Para armar', texto: 'Te llegan las piezas impresas y tú la armas con la guía paso a paso.' },
  ];

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      <fieldset className={`shop__step${intentado && armado === null ? ' is-bad' : ''}`}>
        <legend>
          <span className="shop__num">1</span> ¿Cómo la quieres?
        </legend>
        <p className="shop__hint">Mismo precio: {mxn(f.precio)} cada una.</p>
        <div className="packs" role="radiogroup" aria-label="Armada o para armar">
          {OPCIONES.map((o) => (
            <label key={String(o.v)} className={`pack${armado === o.v ? ' is-on' : ''}`}>
              <input type="radio" name="armado" checked={armado === o.v} onChange={() => setArmado(o.v)} />
              <span className="pack__name">{o.nombre}</span>
              <span className="pack__price">{mxn(f.precio)}</span>
              <span className="pack__unit">{o.texto}</span>
            </label>
          ))}
        </div>
        {armado === false && (
          <p className="shop__hint">
            Necesitas pegamento instantáneo (cianoacrilato), no viene incluido.{' '}
            <a href={guia} target="_blank" rel="noopener noreferrer">
              Ver la guía de armado (PDF)
            </a>
          </p>
        )}
        {intentado && armado === null && <p className="datos__err">Elige si la quieres armada o para armar.</p>}
      </fieldset>

      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">2</span> ¿Cuántas?
        </legend>
        <div className="pack pack--otra is-on figura__qty">
          <div className="pack__qty">
            <button type="button" aria-label="Una menos" onClick={() => setN((x) => Math.max(1, x - 1))}>
              −
            </button>
            <input
              inputMode="numeric"
              aria-label="Cuántas figuras"
              value={n}
              onChange={(e) => setN(Math.min(MAX_FIGURAS, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))}
            />
            <button type="button" aria-label="Una más" onClick={() => setN((x) => Math.min(MAX_FIGURAS, x + 1))}>
              +
            </button>
          </div>
          <span className="pack__price">{mxn(p.precio)}</span>
        </div>
      </fieldset>

      <AgregarCanasta
        producto="paquitoy"
        paso={3}
        paquete={p}
        resumen={`${p.nombre} · ${armado === null ? 'elige armada o para armar' : armado ? 'armada' : 'para armar'}`}
        validar={() => (armado === null ? null : { armado })}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}
