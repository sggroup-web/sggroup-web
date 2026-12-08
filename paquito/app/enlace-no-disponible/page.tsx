import type { Metadata } from 'next';
import { WA_DEFAULT } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Enlace no disponible | Paquito life 3D',
  robots: { index: false, follow: false },
};

export default function EnlaceNoDisponible() {
  return (
    <main className="not-found">
      <img src="/brand/paquito.webp" alt="" width={311} height={420} />
      <p className="eyebrow">Enlace no disponible</p>
      <h1 className="section__title">Este código no existe o está en pausa.</h1>
      <p className="not-found__text">
        Si lo escaneaste en un negocio, avísales. Si la pieza es tuya, escríbenos y lo revisamos.
      </p>
      <div className="not-found__actions">
        <a className="btn btn--primary" href={WA_DEFAULT} target="_blank" rel="noopener noreferrer">
          Escribir por WhatsApp
        </a>
        <a className="btn btn--ghost" href="/">
          Conocer Paquito life 3D
        </a>
      </div>
    </main>
  );
}
