'use client';

import { useEffect } from 'react';

// Secciones que antes estaban en el inicio y ahora tienen su propia página.
// Así los enlaces viejos (paquitolife3d.com.mx/#planes, compartidos en redes o QR impresos) siguen funcionando.
const MUDADAS: Record<string, string> = {
  trabajos: '/a-tu-medida#trabajos',
  servicios: '/a-tu-medida',
  proceso: '/a-tu-medida#proceso',
  nfc: '/nfc-qr',
  llavero: '/nfc-qr#llavero',
  planes: '/nfc-qr#planes',
  material: '/material',
  stl: '/material#stl',
  makers: '/material#makers',
};

export function EnlacesViejos() {
  useEffect(() => {
    const ir = () => {
      const destino = MUDADAS[window.location.hash.slice(1)];
      if (destino) window.location.replace(destino);
    };
    ir();
    window.addEventListener('hashchange', ir);
    return () => window.removeEventListener('hashchange', ir);
  }, []);
  return null;
}
