import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';
import { PRODUCTOS } from '@/lib/catalogo';

// La página principal (lo demás se abre en ventanas dentro de ella) y la tienda.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE.url}/tienda`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
    ...PRODUCTOS.map((p) => ({ url: `${SITE.url}/tienda/${p.slug}`, lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.8 })),
    ...['a-tu-medida', 'nfc-qr', 'material'].map((s) => ({
      url: `${SITE.url}/${s}`,
      lastModified: new Date(),
      changeFrequency: 'monthly' as const,
      priority: 0.7,
    })),
  ];
}
