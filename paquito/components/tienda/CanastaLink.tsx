'use client';

import { useCanasta } from '@/lib/canasta-cliente';
import './catalogo.css';

/** Botón de la canasta con cuántos productos lleva. */
export function CanastaLink({ className = '' }: { className?: string }) {
  const c = useCanasta();
  const n = c?.length ?? 0;
  return (
    <a className={`canasta-link ${className}`} href="/tienda/canasta" aria-label={n ? `Mi canasta, ${n} productos` : 'Mi canasta'}>
      <span aria-hidden="true">🧺</span>
      {n > 0 && <span className="canasta-link__n">{n}</span>}
    </a>
  );
}
