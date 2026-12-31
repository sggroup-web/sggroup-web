import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Marca grabada de los archivos vendidos (lib/marca-3mf.ts): el motor 3D se usa tal cual desde node_modules.
  serverExternalPackages: ['manifold-3d'],
  outputFileTracingIncludes: { '/api/biblioteca/descarga': ['./node_modules/manifold-3d/manifold.wasm', './node_modules/manifold-3d/manifold.js'] },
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
