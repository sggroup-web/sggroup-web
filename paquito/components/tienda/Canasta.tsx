'use client';

import { Icon } from '../Icon';
import { mxn, nombreItem } from '@/lib/tienda';
import { ENVIO_GRATIS_DESDE, resumenCanasta, validarLinea, type LineaValida } from '@/lib/carrito';
import { quitarDeCanasta, useCanasta } from '@/lib/canasta-cliente';
import { Checkout } from './Checkout';

/** "2 WhatsApp, 1 Instagram" */
function contar(l: LineaValida) {
  const n = new Map<string, number>();
  for (const it of l.items) n.set(nombreItem(it), (n.get(nombreItem(it)) ?? 0) + 1);
  return [...n].map(([d, c]) => `${c} ${d}`).join(', ');
}

export function Canasta() {
  const canasta = useCanasta();
  if (canasta === null) return <p className="shop__hint">Cargando tu canasta…</p>;

  const filas = canasta.map((l) => ({ l, v: validarLinea(l) }));
  const buenas = filas.flatMap((f) => ('error' in f.v ? [] : [f.v]));
  const malas = filas.filter((f) => 'error' in f.v);
  const r = resumenCanasta(buenas);

  if (!canasta.length)
    return (
      <div className="canasta__vacia">
        <p>Tu canasta está vacía.</p>
        <a className="btn btn--primary btn--lg" href="/tienda">
          Ver productos <Icon name="arrow" />
        </a>
      </div>
    );

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">1</span> Lo que llevas
        </legend>
        <ul className="canasta">
          {filas.map(({ l, v }) => (
            <li key={l.id} className={`canasta__item${'error' in v ? ' is-bad' : ''}`}>
              <div>
                {'error' in v ? (
                  <>
                    <strong>Producto que ya no está disponible</strong>
                    <span className="datos__err">{v.error} Quítalo y vuelve a agregarlo.</span>
                  </>
                ) : (
                  <>
                    <strong>{v.titulo}</strong>
                    <span>{v.figuras ? v.detalle : `${v.detalle} · ${contar(v)}`}</span>
                  </>
                )}
              </div>
              {'error' in v ? <span /> : <strong className="canasta__precio">{mxn(v.paquete.precio)}</strong>}
              <button type="button" className="canasta__quitar" onClick={() => quitarDeCanasta(l.id)} aria-label="Quitar de la canasta">
                Quitar
              </button>
            </li>
          ))}
        </ul>
        <p className={`canasta__gratis${r.envioGratis ? ' is-on' : ''}`}>
          {r.envioGratis
            ? '🎉 ¡Tu compra ya tiene envío gratis a todo México!'
            : `🚚 Te faltan ${mxn(r.faltaGratis)} para tener envío gratis (compras desde ${mxn(ENVIO_GRATIS_DESDE)}).`}
        </p>
        <a className="btn btn--ghost btn--sm" href="/tienda">
          + Agregar más productos
        </a>
      </fieldset>

      {malas.length === 0 && <Checkout paso={2} lineas={canasta} subtotal={r.subtotal} envioGratis={r.envioGratis} prepDias={r.prepDias} />}
    </form>
  );
}
