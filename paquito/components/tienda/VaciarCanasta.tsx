'use client';

import { useEffect } from 'react';
import { vaciarCanasta } from '@/lib/canasta-cliente';

/** En la página de gracias: el pedido ya se pagó, vaciamos la canasta. */
export function VaciarCanasta() {
  useEffect(() => vaciarCanasta(), []);
  return null;
}
