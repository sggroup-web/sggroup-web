import type { ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';

/**
 * Carga (una sola vez) el motor 3D (Manifold, WebAssembly) y las tipografías del generador de stands.
 * Manifold se sirve desde /vendor/manifold para que el empaquetador no lo toque.
 */

export const FONTS: { id: string; label: string; file: string }[] = [
  { id: 'fredoka', label: 'Redondita (Fredoka)', file: 'fredoka-latin-600-normal.woff' },
  { id: 'montserrat', label: 'Moderna (Montserrat)', file: 'montserrat-latin-800-normal.woff' },
  { id: 'lilita', label: 'Gruesa divertida (Lilita One)', file: 'lilita-one-latin-400-normal.woff' },
  { id: 'oswald', label: 'Alta y angosta (Oswald)', file: 'oswald-latin-600-normal.woff' },
  { id: 'playfair', label: 'Elegante (Playfair Display)', file: 'playfair-display-latin-800-normal.woff' },
  { id: 'pacifico', label: 'Manuscrita (Pacifico)', file: 'pacifico-latin-400-normal.woff' },
  { id: 'dancing', label: 'Cursiva (Dancing Script)', file: 'dancing-script-latin-700-normal.woff' },
];

let ready: Promise<{ w: ManifoldToplevel; font: Font }> | null = null;
const fonts = new Map<string, Promise<Font>>();

export function loadFont(id: string): Promise<Font> {
  const f = FONTS.find((x) => x.id === id) ?? FONTS[0];
  let pr = fonts.get(f.id);
  if (!pr) {
    pr = (async () => {
      const [opentype, buf] = await Promise.all([import('opentype.js'), fetch(`/vendor/fonts/${f.file}`).then((r) => r.arrayBuffer())]);
      return opentype.parse(buf);
    })();
    fonts.set(f.id, pr);
    pr.catch(() => fonts.delete(f.id));
  }
  return pr;
}

export function loadStandRuntime() {
  if (!ready) {
    ready = (async () => {
      const dynImport = new Function('u', 'return import(u)') as (u: string) => Promise<{ default: (o?: object) => Promise<ManifoldToplevel> }>;
      const [mod, font] = await Promise.all([dynImport('/vendor/manifold/manifold.js'), loadFont('fredoka')]);
      const w = await mod.default();
      w.setup();
      return { w, font };
    })();
    ready.catch(() => (ready = null));
  }
  return ready;
}
