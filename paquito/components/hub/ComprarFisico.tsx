'use client';

import { useState } from 'react';
import { FIGURAS, figura, mxn, paqueteFigura, type Figura } from '@/lib/tienda';
import { validarLinea, type LineaCanasta } from '@/lib/carrito';
import { agregarACanasta, useCanasta } from '@/lib/canasta-cliente';
import type { LibraryModel } from '@/lib/library';

/** Productos de la tienda que son este mismo modelo ya impreso (la página de la tienda usa el mismo id). */
export const productosFisicos = (m: LibraryModel): Figura[] => (m.paquete ?? [m.id]).flatMap((id) => FIGURAS.find((f) => f.slug === id) ?? []);

/** Anuncio en la ficha de un archivo: comprarlo ya impreso, con botón para agregarlo a la canasta ahí mismo. */
export function ComprarFisico({ model }: { model: LibraryModel }) {
  const fs = productosFisicos(model);
  const enCanasta = useCanasta()?.length ?? 0;
  if (!fs.length) return null;
  const varios = fs.length > 1;
  return (
    <section className="fisico" id="comprar-fisico" aria-labelledby="fisico-t">
      <span className="fisico__tag">Producto físico</span>
      <h3 id="fisico-t">{varios ? '¿Los quieres ya impresos?' : '¿Lo quieres ya impreso?'}</h3>
      <p className="fisico__txt">
        {varios ? 'Nosotros los imprimimos. Cada uno se compra por separado.' : 'No necesitas impresora: nosotros lo imprimimos.'} Entrega gratis en
        Toluca y Metepec, o envío a todo México.
      </p>
      {varios
        ? fs.map((f) => (
            <details key={f.id} name="fisico" className="fisico__item">
              <summary>
                <img src={`/tienda/${f.slug}-480.webp`} alt="" width={480} height={600} loading="lazy" decoding="async" />
                <span>{f.nombre}</span>
                <strong>
                  {f.tamanos ? 'Desde ' : ''}
                  {mxn(f.precio)}
                </strong>
              </summary>
              <Formulario base={f} />
            </details>
          ))
        : fs.map((f) => (
            <div key={f.id} className="fisico__uno">
              <img src={`/tienda/${f.slug}-480.webp`} alt={`${f.nombre}, ya impreso`} width={480} height={600} loading="lazy" decoding="async" />
              <Formulario base={f} />
            </div>
          ))}
      {enCanasta > 0 && (
        <a className="btn btn--ghost btn--block" href="/tienda/canasta">
          Ver mi canasta ({enCanasta}) y pagar
        </a>
      )}
    </section>
  );
}

function Formulario({ base }: { base: Figura }) {
  const [id, setId] = useState(base.id);
  const f = figura(id)!;
  const [nombres, setNombres] = useState('');
  const [enlace, setEnlace] = useState('');
  const [colores, setColores] = useState<Record<string, string>>({});
  const [armado, setArmado] = useState<boolean | undefined>();
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const paraArmar = !f.personalizado && !f.opciones?.length && !f.soloArmado;
  const cambia = () => {
    setError('');
    setListo(false);
  };

  const agregar = (e: React.FormEvent) => {
    e.preventDefault();
    const linea: Omit<LineaCanasta, 'id'> = {
      producto: 'paquitoy',
      paquete: paqueteFigura(`${f.id}-1`)!.id,
      armado: paraArmar ? armado : true,
      ...(f.personalizado ? { nombres: nombres.trim(), enlace: enlace.trim() || undefined } : {}),
      ...(f.opciones?.length ? { colores } : {}),
    };
    const v = validarLinea({ ...linea, id: 'nueva' });
    if ('error' in v) {
      setListo(false);
      setError(v.error);
      return;
    }
    agregarACanasta(linea);
    setError('');
    setListo(true);
  };

  const grupo = (titulo: string, ops: { v: string; nombre: string; extra?: string; hex?: string }[], valor: string, elegir: (v: string) => void) => (
    <div className="fisico__grupo" role="group" aria-label={titulo}>
      <span>{titulo}</span>
      <div>
        {ops.map((o) => (
          <button
            key={o.v}
            type="button"
            aria-pressed={valor === o.v}
            onClick={() => {
              elegir(o.v);
              cambia();
            }}
          >
            {o.hex && <i style={{ background: o.hex }} aria-hidden="true" />}
            {o.nombre}
            {o.extra && <small>{o.extra}</small>}
          </button>
        ))}
      </div>
    </div>
  );

  return (
    <form className="fisico__form" onSubmit={agregar} noValidate>
      <p className="fisico__precio">
        <span>{f.nombre}</span>
        <strong>{mxn(f.precio)}</strong>
      </p>
      {base.tamanos &&
        grupo(
          'Tamaño',
          base.tamanos.map((t) => ({ v: t, nombre: figura(t)!.tamano?.nombre ?? figura(t)!.nombre, extra: mxn(figura(t)!.precio) })),
          id,
          setId,
        )}
      {paraArmar &&
        grupo(
          '¿Cómo la quieres?',
          [
            { v: 'si', nombre: 'Armada' },
            { v: 'no', nombre: 'Para armar' },
          ],
          armado === undefined ? '' : armado ? 'si' : 'no',
          (v) => setArmado(v === 'si'),
        )}
      {f.opciones?.map((o) => (
        <div key={o.id}>
          {grupo(
            o.titulo,
            o.valores.map((x) => ({ v: x.id, nombre: x.nombre, hex: x.hex })),
            colores[o.id] ?? '',
            (v) => setColores((c) => ({ ...c, [o.id]: v })),
          )}
        </div>
      ))}
      {f.personalizado && (
        <>
          <label>
            Nombres que van impresos
            <input
              type="text"
              value={nombres}
              maxLength={40}
              placeholder="Ej. Ana & Luis"
              autoComplete="off"
              onChange={(e) => {
                setNombres(e.target.value);
                cambia();
              }}
            />
          </label>
          <label>
            Enlace para el sello NFC (opcional)
            <input
              type="url"
              inputMode="url"
              value={enlace}
              maxLength={300}
              placeholder="Canción, video o página"
              autoComplete="off"
              onChange={(e) => {
                setEnlace(e.target.value);
                cambia();
              }}
            />
          </label>
        </>
      )}
      {error && (
        <p className="fisico__err" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn--primary btn--block">
        🧺 Agregar a la canasta · {mxn(f.precio)}
      </button>
      {listo && (
        <p className="fisico__ok" role="status">
          ✓ Agregado a tu canasta
        </p>
      )}
      <a className="fisico__mas" href={`/tienda/${base.slug}`}>
        Ver más detalles en la tienda →
      </a>
    </form>
  );
}
