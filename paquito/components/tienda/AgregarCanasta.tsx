'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '../Icon';
import { figura, mxn, type Paquete } from '@/lib/tienda';
import { ENVIO_GRATIS_DESDE, resumenCanasta, validarLinea, type LineaCanasta } from '@/lib/carrito';
import { agregarACanasta, leerCanasta } from '@/lib/canasta-cliente';

/** Último paso de cada producto: lo agrega a la canasta y muestra una ventanita para pagar o seguir comprando. */
export function AgregarCanasta(props: {
  paso: number;
  producto: LineaCanasta['producto'];
  paquete: Paquete;
  resumen: string;
  /** Revisa lo que eligió el cliente; devuelve lo que se guarda (items, armado…) o null si falta algo. */
  validar: () => Partial<LineaCanasta> | null;
  onIntento: () => void;
}) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [abierto, setAbierto] = useState(false);
  const [agregados, setAgregados] = useState(0);
  const [canasta, setCanasta] = useState({ n: 0, subtotal: 0, falta: 0 });
  const [error, setError] = useState('');

  useEffect(() => {
    const d = dlg.current;
    if (!d) return;
    if (abierto && !d.open) d.showModal();
    if (!abierto && d.open) d.close();
  }, [abierto]);

  const agregar = () => {
    props.onIntento();
    const extra = props.validar();
    if (!extra) {
      setError('Revisa lo que está marcado en rojo.');
      return;
    }
    setError('');
    agregarACanasta({ producto: props.producto, paquete: props.paquete.id, ...extra });
    const ls = leerCanasta();
    const buenas = ls.flatMap((l) => {
      const v = validarLinea(l);
      return 'error' in v ? [] : [v];
    });
    const r = resumenCanasta(buenas);
    setCanasta({ n: ls.length, subtotal: r.subtotal, falta: r.faltaGratis });
    setAgregados((n) => n + 1);
    setAbierto(true);
  };

  const { falta } = canasta;
  const minimo = figura(props.paquete.id.replace(/-\d+$/, ''))?.envioGratisDesde;

  return (
    <aside className="shop__total" aria-live="polite">
      <div className="shop__sum">
        <span>{props.resumen}</span>
        <strong>{mxn(props.paquete.precio)}</strong>
      </div>
      {error && (
        <p className="shop__error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn--primary btn--lg btn--block" type="button" onClick={agregar}>
        🧺 {agregados ? 'Agregar otro a la canasta' : 'Agregar a la canasta'}
      </button>
      {agregados > 0 && (
        <a className="shop__ir" href="/tienda/canasta">
          ✓ En tu canasta · Ver y pagar →
        </a>
      )}
      <p className="shop__safe">
        Junta varios productos y paga todo junto. Envío gratis en compras desde {mxn(minimo ?? ENVIO_GRATIS_DESDE)}
        {minimo ? ' si llevas un libro' : ''}.
      </p>

      <dialog ref={dlg} className="agregado" aria-labelledby="agregado-t" onClose={() => setAbierto(false)}>
        <button type="button" className="agregado__x" onClick={() => setAbierto(false)} aria-label="Cerrar">
          ×
        </button>
        <p id="agregado-t" className="agregado__t">
          <span aria-hidden="true">✓</span> ¡Agregado a tu canasta!
        </p>
        <div className="agregado__prod">
          <span>{props.resumen}</span>
          <strong>{mxn(props.paquete.precio)}</strong>
        </div>
        <p className="agregado__info">
          Tu canasta: {canasta.n} {canasta.n === 1 ? 'producto' : 'productos'} · {mxn(canasta.subtotal)}
          <br />
          {falta === 0 ? '🎉 Ya tienes envío gratis a todo México.' : `🚚 Te faltan ${mxn(falta)} para el envío gratis.`}
        </p>
        <a className="btn btn--primary btn--lg btn--block" href="/tienda/canasta">
          Ver mi canasta y pagar <Icon name="arrow" />
        </a>
        <a className="btn btn--ghost btn--block" href="/tienda">
          Seguir comprando
        </a>
      </dialog>
    </aside>
  );
}
