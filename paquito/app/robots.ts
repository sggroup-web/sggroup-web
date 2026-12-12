import type { MetadataRoute } from 'next';
import { SITE } from '@/lib/site';

// Le dice a Google qué revisar: la página principal sí; el admin, los QR (/t, /d) y la API no.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api/', '/t/', '/d/'] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
