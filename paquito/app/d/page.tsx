import type { Metadata } from 'next';

// Lo que se ve en el dominio propio de un cliente cuando no hay un QR válido (ej. qr.sunegocio.com/).
// Neutral a propósito: es la marca del cliente, no la nuestra.
export const metadata: Metadata = {
  title: 'Enlace no disponible',
  robots: { index: false, follow: false },
};

export default function DomainHome() {
  return (
    <main
      id="contenido"
      style={{
        minHeight: '100svh',
        display: 'grid',
        placeItems: 'center',
        padding: 24,
        textAlign: 'center',
        background: '#f7f7f4',
      }}
    >
      <div style={{ maxWidth: 420, display: 'grid', gap: 10 }}>
        <h1 style={{ fontSize: '1.6rem' }}>Este enlace no está disponible</h1>
        <p style={{ color: '#55575d' }}>Revisa que el código QR esté completo o vuelve a escanearlo.</p>
      </div>
    </main>
  );
}
