'use client';

import { useState } from 'react';
import { MAX_FIGURAS, figura, mxn, paqueteFigura } from '@/lib/tienda';
import { AgregarCanasta } from './AgregarCanasta';

/** Compra de una figura Paqui-Toy: cuántas y si va armada o en piezas para armar. */
export function TiendaFigura({ id, guia }: { id: string; guia: string }) {
  const f = figura(id)!;
  if (f.personalizado) return <TiendaPersonalizado id={id} />;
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

/** Producto personalizado (libro de San Valentín): nombres impresos, enlace opcional para el sello NFC y cuántos. Siempre armado. */
function TiendaPersonalizado({ id }: { id: string }) {
  const f = figura(id)!;
  const [n, setN] = useState(1);
  const [nombres, setNombres] = useState('');
  const [enlace, setEnlace] = useState('');
  const [intentado, setIntentado] = useState(false);
  const p = paqueteFigura(`${f.id}-${n}`)!;
  const faltan = nombres.trim().length < 2;

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      <fieldset className={`shop__step${intentado && faltan ? ' is-bad' : ''}`}>
        <legend>
          <span className="shop__num">1</span> Personalízalo
        </legend>
        <p className="shop__hint">Te llega armado, con sus nombres impresos. {mxn(f.precio)} cada uno.</p>
        <label className="datos__campo">
          <span>Nombres que van impresos</span>
          <input
            type="text"
            value={nombres}
            maxLength={40}
            placeholder="Ej. Ana & Luis"
            autoComplete="off"
            onChange={(e) => setNombres(e.target.value)}
            aria-invalid={intentado && faltan}
          />
        </label>
        {intentado && faltan && <p className="datos__err">Escribe los nombres que van en el libro.</p>}
        <label className="datos__campo">
          <span>¿Qué abre el sello NFC? (opcional)</span>
          <input
            type="url"
            inputMode="url"
            value={enlace}
            maxLength={300}
            placeholder="Enlace de una canción, video o página"
            autoComplete="off"
            onChange={(e) => setEnlace(e.target.value)}
          />
        </label>
        <p className="shop__hint">Al acercar el celular al sello se abre ese enlace. Si aún no lo tienes, nos lo mandas después por WhatsApp.</p>
      </fieldset>

      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">2</span> ¿Cuántos?
        </legend>
        <div className="pack pack--otra is-on figura__qty">
          <div className="pack__qty">
            <button type="button" aria-label="Uno menos" onClick={() => setN((x) => Math.max(1, x - 1))}>
              −
            </button>
            <input
              inputMode="numeric"
              aria-label="Cuántos"
              value={n}
              onChange={(e) => setN(Math.min(MAX_FIGURAS, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))}
            />
            <button type="button" aria-label="Uno más" onClick={() => setN((x) => Math.min(MAX_FIGURAS, x + 1))}>
              +
            </button>
          </div>
          <span className="pack__price">{mxn(p.precio)}</span>
        </div>
        {n > 1 && <p className="shop__hint">Todos llevan los mismos nombres. Si quieres nombres distintos, agrégalos a la canasta uno por uno.</p>}
      </fieldset>

      <AgregarCanasta
        producto="paquitoy"
        paso={3}
        paquete={p}
        resumen={`${p.nombre} · ${faltan ? 'escribe los nombres' : `nombres: ${nombres.trim()}`}`}
        validar={() => (faltan ? null : { armado: true, nombres: nombres.trim(), enlace: enlace.trim() || undefined })}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}
