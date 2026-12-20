import type { ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';

/**
 * Carga (una sola vez) el motor 3D (Manifold, WebAssembly) y la letra Fredoka para el generador de stands.
 * Manifold se sirve desde /vendor/manifold para que el empaquetador no lo toque.
 */
let ready: Promise<{ w: ManifoldToplevel; font: Font }> | null = null;

export function loadStandRuntime() {
  if (!ready) {
    ready = (async () => {
      const dynImport = new Function('u', 'return import(u)') as (u: string) => Promise<{ default: (o?: object) => Promise<ManifoldToplevel> }>;
      const [mod, opentype, fontBuf] = await Promise.all([
        dynImport('/vendor/manifold/manifold.js'),
        import('opentype.js'),
        fetch('/vendor/fonts/fredoka-latin-600-normal.woff').then((r) => r.arrayBuffer()),
      ]);
      const w = await mod.default();
      w.setup();
      return { w, font: opentype.parse(fontBuf) };
    })();
    ready.catch(() => (ready = null));
  }
  return ready;
}
