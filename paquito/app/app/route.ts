import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { LIBRARY_SORTED } from '@/lib/library';
import { GUIDES } from '@/lib/guides';

// La app instalable (paquitolife3d.com.mx/app): una sola página con pestañas abajo.
// Toma los archivos y las guías de lib/library.ts y lib/guides.ts, así que se actualiza sola al subir algo nuevo.
export const dynamic = 'force-static';

export function GET() {
  const data = {
    lib: LIBRARY_SORTED.map((m) => ({
      id: m.id,
      title: m.title,
      tag: m.tagline,
      cat: m.category,
      img: m.thumb,
      specs: m.specs,
      files: m.files.map((f) => ({ label: f.label, href: f.href, size: f.size })),
    })),
    guides: GUIDES.map((g) => ({
      id: g.id,
      title: g.title,
      summary: g.summary,
      img: g.thumb.src,
      rows: g.rows,
      sections: g.sections,
      note: g.note,
    })),
  };
  const json = JSON.stringify(data).replace(/</g, '\\u003c');
  const html = readFileSync(join(process.cwd(), 'lib/app-page.html'), 'utf8').replace('__DATA__', json);
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8' } });
}
