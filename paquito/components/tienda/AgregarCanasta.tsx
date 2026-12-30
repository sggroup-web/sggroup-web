'use client';

import { useState } from 'react';
import { Icon } from '../Icon';
import { mxn, type Paquete } from '@/lib/tienda';
import { ENVIO_GRATIS_DESDE, type LineaCanasta } from '@/lib/carrito';
import { agregarACanasta } from '@/lib/canasta-cliente';

/** Último paso de cada producto: lo agrega a la canasta. Después puede seguir comprando o ir a pagar. */
export function AgregarCanasta(props: {
  paso: number;
  producto: LineaCanasta['producto'];
  paquete: Paquete;
  resumen: string;
  /** Revisa lo que eligió el cliente; devuelve lo que se guarda (items, armado…) o null si falta algo. */
  validar: () => Partial<LineaCanasta> | null;
  onIntento: () => void;
}) {
  const [listo, setListo] = useState(false);
  const [error, setError] = useState('');

  const agregar = () => {
    props.onIntento();
    const extra = props.validar();
    if (!extra) {
      setError('Revisa lo que está marcado en rojo.');
      return;
    }
    setError('');
    agregarACanasta({ producto: props.producto, paquete: props.paquete.id, ...extra });
    setListo(true);
  };

  return (
    <aside className="shop__total" aria-live="polite">
      <div className="shop__sum">
        <span>{props.resumen}</span>
        <strong>{mxn(props.paquete.precio)}</strong>
      </div>
      {listo ? (
        <div className="canasta__ok">
          <p>
            <strong>✓ Listo, ya está en tu canasta.</strong>
          </p>
          <a className="btn btn--primary btn--lg btn--block" href="/tienda/canasta">
            Ver mi canasta y pagar <Icon name="arrow" />
          </a>
          <a className="btn btn--ghost btn--block" href="/tienda">
            Seguir comprando
          </a>
          <button type="button" className="canasta__otra" onClick={() => setListo(false)}>
            Agregar otro igual o con cambios
          </button>
        </div>
      ) : (
        <>
          {error && (
            <p className="shop__error" role="alert">
              {error}
            </p>
          )}
          <button className="btn btn--primary btn--lg btn--block" type="button" onClick={agregar}>
            🧺 Agregar a la canasta
          </button>
          <p className="shop__safe">Junta varios productos y paga todo junto. Envío gratis en compras desde {mxn(ENVIO_GRATIS_DESDE)}.</p>
        </>
      )}
    </aside>
  );
}
