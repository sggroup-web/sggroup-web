'use client';

import { useEffect, useState } from 'react';
import type { LineaCanasta } from './carrito';

// La canasta vive en el navegador del cliente (localStorage). No guarda precios: el servidor los calcula.
const KEY = 'paquito-canasta';
const EVENTO = 'paquito-canasta';

export function leerCanasta(): LineaCanasta[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

function guardar(ls: LineaCanasta[]) {
  localStorage.setItem(KEY, JSON.stringify(ls));
  window.dispatchEvent(new Event(EVENTO));
}

export function agregarACanasta(l: Omit<LineaCanasta, 'id'>) {
  guardar([...leerCanasta(), { ...l, id: Math.random().toString(36).slice(2, 10) }]);
}
export const quitarDeCanasta = (id: string) => guardar(leerCanasta().filter((l) => l.id !== id));
export const vaciarCanasta = () => guardar([]);

/** La canasta actual; se actualiza sola si cambia (también desde otra pestaña). */
export function useCanasta() {
  const [ls, setLs] = useState<LineaCanasta[] | null>(null);
  useEffect(() => {
    const leer = () => setLs(leerCanasta());
    leer();
    window.addEventListener(EVENTO, leer);
    window.addEventListener('storage', leer);
    return () => {
      window.removeEventListener(EVENTO, leer);
      window.removeEventListener('storage', leer);
    };
  }, []);
  return ls;
}
