'use client';

import { useState } from 'react';
import { MAX_FIGURAS, figura, mxn, paqueteFigura } from '@/lib/tienda';
import { AgregarCanasta } from './AgregarCanasta';

/** Compra de una figura Paqui-Toy: cuántas y si va armada o en piezas para armar. */
export function TiendaFigura({ id, guia }: { id: string; guia: string }) {
  const f = figura(id)!;
  if (f.personalizado) return <TiendaPersonalizado id={id} />;
  if (f.opciones?.length) return <TiendaColores id={id} />;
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
  const tamanos = figura(id)!.tamanos ?? [];
  const [elegido, setElegido] = useState(id);
  const f = figura(elegido)!;
  const extra = tamanos.length ? 1 : 0;
  const [n, setN] = useState(1);
  const [nombres, setNombres] = useState('');
  const [enlace, setEnlace] = useState('');
  const [intentado, setIntentado] = useState(false);
  const p = paqueteFigura(`${f.id}-${n}`)!;
  const faltan = nombres.trim().length < 2;
  const [armado, uno, cada, cuantos] = f.femenino ? ['armada', 'una', 'cada una', '¿Cuántas?'] : ['armado', 'uno', 'cada uno', '¿Cuántos?'];

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      {extra > 0 && (
        <fieldset className="shop__step">
          <legend>
            <span className="shop__num">1</span> Elige el tamaño
          </legend>
          <div className="packs" role="radiogroup" aria-label="Tamaño">
            {tamanos.map((t) => {
              const x = figura(t)!;
              return (
                <label key={t} className={`pack${elegido === t ? ' is-on' : ''}`}>
                  <input type="radio" name="tamano" checked={elegido === t} onChange={() => setElegido(t)} />
                  <span className="pack__name">{x.tamano?.nombre ?? x.nombre}</span>
                  <span className="pack__price">{mxn(x.precio)}</span>
                  <span className="pack__unit">{x.tamano?.texto}</span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}
      <fieldset className={`shop__step${intentado && faltan ? ' is-bad' : ''}`}>
        <legend>
          <span className="shop__num">{1 + extra}</span> Personalízalo
        </legend>
        <p className="shop__hint">
          Te llega {armado}, con sus nombres impresos. {mxn(f.precio)} {cada}.
        </p>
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
        {intentado && faltan && <p className="datos__err">Escribe los nombres que van impresos.</p>}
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
          <span className="shop__num">{2 + extra}</span> {cuantos}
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
        {n > 1 && (
          <p className="shop__hint">{`Todos llevan los mismos nombres. Si quieres nombres distintos, agrégalos a la canasta ${uno} por ${uno}.`}</p>
        )}
      </fieldset>

      <AgregarCanasta
        producto="paquitoy"
        paso={3 + extra}
        paquete={p}
        resumen={`${p.nombre} · ${faltan ? 'escribe los nombres' : `nombres: ${nombres.trim()}`}`}
        validar={() => (faltan ? null : { armado: true, nombres: nombres.trim(), enlace: enlace.trim() || undefined })}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}

/** Producto armado con colores a elegir (Bombones Clicker). Al elegir, el visor 3D de la página cambia de color. */
function TiendaColores({ id }: { id: string }) {
  const f = figura(id)!;
  const ops = f.opciones!;
  const [n, setN] = useState(1);
  const [sel, setSel] = useState<Record<string, string>>({});
  const [intentado, setIntentado] = useState(false);
  const p = paqueteFigura(`${f.id}-${n}`)!;
  const falta = ops.find((o) => !sel[o.id]);

  const elegir = (op: string, v: string) => {
    const nuevo = { ...sel, [op]: v };
    setSel(nuevo);
    const mapa: Record<string, string> = {};
    for (const o of ops) {
      const val = o.valores.find((x) => x.id === nuevo[o.id]);
      if (val) mapa[o.archivo] = val.hex;
    }
    window.dispatchEvent(new CustomEvent('visor3d-colores', { detail: mapa }));
  };
  const texto = ops
    .map((o) => o.valores.find((x) => x.id === sel[o.id])?.nombre)
    .filter(Boolean)
    .join(' · ');

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      {ops.map((o, i) => (
        <fieldset key={o.id} className={`shop__step${intentado && !sel[o.id] ? ' is-bad' : ''}`}>
          <legend>
            <span className="shop__num">{i + 1}</span> {o.titulo}
          </legend>
          <div className="colores" role="radiogroup" aria-label={o.titulo}>
            {o.valores.map((v) => (
              <label key={v.id} className={`color${sel[o.id] === v.id ? ' is-on' : ''}`}>
                <input type="radio" name={o.id} checked={sel[o.id] === v.id} onChange={() => elegir(o.id, v.id)} />
                <span className="color__dot" style={{ background: v.hex }} aria-hidden="true" />
                <span>{v.nombre}</span>
              </label>
            ))}
          </div>
          {intentado && !sel[o.id] && <p className="datos__err">Elige el {o.titulo.toLowerCase()}.</p>}
        </fieldset>
      ))}
      <p className="shop__hint">Te llega armada. Si ya abriste la vista 3D, ahí ves los colores que elijas.</p>

      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">{ops.length + 1}</span> ¿Cuántas cajas?
        </legend>
        <div className="pack pack--otra is-on figura__qty">
          <div className="pack__qty">
            <button type="button" aria-label="Una menos" onClick={() => setN((x) => Math.max(1, x - 1))}>
              −
            </button>
            <input
              inputMode="numeric"
              aria-label="Cuántas cajas"
              value={n}
              onChange={(e) => setN(Math.min(MAX_FIGURAS, Math.max(1, Number(e.target.value.replace(/\D/g, '')) || 1)))}
            />
            <button type="button" aria-label="Una más" onClick={() => setN((x) => Math.min(MAX_FIGURAS, x + 1))}>
              +
            </button>
          </div>
          <span className="pack__price">{mxn(p.precio)}</span>
        </div>
        {n > 1 && <p className="shop__hint">Todas en los mismos colores. Para otros colores, agrégalas a la canasta por separado.</p>}
      </fieldset>

      <AgregarCanasta
        producto="paquitoy"
        paso={ops.length + 2}
        paquete={p}
        resumen={`${p.nombre} · ${falta ? 'elige los colores' : texto}`}
        validar={() => (falta ? null : { armado: true, colores: sel })}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}
