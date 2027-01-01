import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // No hay páginas aparte: las direcciones viejas (tarjetitas ya impresas, correos) abren el panel
  // «Mi QR» en la página principal. Los parámetros (?c=código, ?plan=…) se conservan solos.
  async redirects() {
    return [
      { source: '/mi-qr', destination: '/?qr=1', permanent: false },
      { source: '/mi-cuenta', destination: '/?cuenta=1', permanent: false },
      { source: '/enlace-no-disponible', destination: '/?aviso=enlace', permanent: false },
    ];
  },
};

export default nextConfig;
