import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// La página principal (lo demás se abre en ventanas dentro de ella) y la tienda.
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: SITE.url, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE.url}/tienda`, lastModified: new Date(), changeFrequency: 'weekly', priority: 0.9 },
  ];
}
