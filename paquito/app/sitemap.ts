import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// Todo el sitio vive en una sola página (lo demás se abre en ventanas dentro de ella).
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: SITE.url, lastModified: new Date(), changeFrequency: 'weekly', priority: 1 }];
}
