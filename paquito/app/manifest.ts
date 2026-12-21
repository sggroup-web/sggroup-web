import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Paquito life 3D',
    short_name: 'Paquito 3D',
    description: 'Impresión 3D personalizada: cotiza, calcula costos, guías y archivos STL gratis.',
    start_url: '/app',
    scope: '/',
    display: 'standalone',
    background_color: '#F7F7F4',
    theme_color: '#F7F7F4',
    lang: 'es-MX',
    icons: [
      { src: '/app/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/app/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/app/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
