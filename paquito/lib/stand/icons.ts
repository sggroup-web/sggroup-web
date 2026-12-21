import type { CrossSection, ManifoldToplevel } from 'manifold-3d';
import { pathToPolys } from './svgpath';

/**
 * Íconos del generador de stands, dibujados para imprimirse en relieve (trazos de 1.6 unidades o más
 * en una caja de 24, para que a ~20 mm sigan saliendo bien). Coordenadas tipo SVG: y crece hacia abajo.
 */

export type Kit = {
  circle: (cx: number, cy: number, r: number) => CrossSection;
  ellipse: (cx: number, cy: number, rx: number, ry: number, deg?: number) => CrossSection;
  rect: (x: number, y: number, w: number, h: number) => CrossSection;
  rrect: (x: number, y: number, w: number, h: number, r: number) => CrossSection;
  poly: (pts: [number, number][]) => CrossSection;
  path: (d: string) => CrossSection;
  line: (x1: number, y1: number, x2: number, y2: number, w: number) => CrossSection;
  union: (...a: CrossSection[]) => CrossSection;
  sub: (a: CrossSection, ...b: CrossSection[]) => CrossSection;
  ring: (cx: number, cy: number, r: number, w: number) => CrossSection;
  offset: (cs: CrossSection, d: number) => CrossSection;
};

export function makeKit(w: ManifoldToplevel, keep: <T extends { delete(): void }>(o: T) => T): Kit {
  const { CrossSection: CS } = w;
  const circle = (cx: number, cy: number, r: number) => keep(keep(CS.circle(r, 64)).translate([cx, cy]));
  const rect = (x: number, y: number, wd: number, h: number) => keep(keep(CS.square([wd, h])).translate([x, y]));
  const rrect = (x: number, y: number, wd: number, h: number, r: number) => {
    const rr = Math.min(r, wd / 2 - 0.01, h / 2 - 0.01);
    if (rr <= 0) return rect(x, y, wd, h);
    return keep(keep(keep(CS.square([wd - 2 * rr, h - 2 * rr])).translate([x + rr, y + rr])).offset(rr, 'Round', 2, 64));
  };
  const poly = (pts: [number, number][]) => keep(CS.nonZero([pts]));
  const path = (d: string) => keep(CS.evenOdd(pathToPolys(d)));
  const ellipse = (cx: number, cy: number, rx: number, ry: number, deg = 0) =>
    keep(keep(keep(keep(CS.circle(1, 64)).scale([rx, ry])).rotate(deg)).translate([cx, cy]));
  const line = (x1: number, y1: number, x2: number, y2: number, wd: number) => {
    const dx = x2 - x1,
      dy = y2 - y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (wd / 2),
      ny = (dx / len) * (wd / 2);
    return poly([
      [x1 + nx, y1 + ny],
      [x2 + nx, y2 + ny],
      [x2 - nx, y2 - ny],
      [x1 - nx, y1 - ny],
    ]);
  };
  const union = (...a: CrossSection[]) => keep(CS.union(a));
  const sub = (a: CrossSection, ...b: CrossSection[]) => keep(CS.difference([a, ...b]));
  const ring = (cx: number, cy: number, r: number, wd: number) => sub(circle(cx, cy, r), circle(cx, cy, r - wd));
  const offset = (cs: CrossSection, d: number) => keep(cs.offset(d, 'Round', 2, 48));
  return { circle, ellipse, rect, rrect, poly, path, line, union, sub, ring, offset };
}

type IconDraw = (k: Kit) => CrossSection;

const HEART = 'M12 21S3 15.3 3 9.1C3 6.2 5.1 4 7.7 4c1.9 0 3.3 1 4.3 2.6C13 5 14.4 4 16.3 4 18.9 4 21 6.2 21 9.1 21 15.3 12 21 12 21Z';

/** Redes sociales (para los círculos). */
export const SOCIAL_ICONS: Record<string, IconDraw> = {
  instagram: (k) =>
    k.union(k.sub(k.rrect(2.5, 2.5, 19, 19, 5.5), k.rrect(4.8, 4.8, 14.4, 14.4, 3.6)), k.ring(12, 12, 4.8, 2.1), k.circle(17.1, 6.9, 1.4)),
  facebook: (k) =>
    k.path('M13.4 22v-8.2h2.8l.4-3.3h-3.2V8.4c0-1 .3-1.6 1.7-1.6h1.7V3.9c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H7.3v3.3h2.8V22h3.3Z'),
  tiktok: (k) =>
    k.path(
      'M16.6 2.5c.4 2.5 2 4.2 4.5 4.4v3.4c-1.7 0-3.2-.5-4.5-1.4v6.6c0 3.6-2.8 6.2-6.3 6.2A6.2 6.2 0 0 1 4.1 15.5c0-3.7 3.2-6.5 7-6.1v3.5c-1.7-.4-3.5.7-3.5 2.6 0 1.5 1.2 2.7 2.7 2.7 1.7 0 2.8-1.2 2.8-3.1V2.5h3.5Z',
    ),
  whatsapp: (k) =>
    k.union(
      k.ring(12.3, 11.7, 9.3, 1.9),
      k.poly([
        [3.6, 15.6],
        [6.3, 18.6],
        [2.2, 21.8],
      ]),
      k.path(
        'M8.9 7.2c.3-.5.5-.5.8-.5h.6c.2 0 .5 0 .7.5l.9 2.1c.1.3 0 .5-.1.7l-.6.8c-.1.2-.2.4 0 .6.8 1.3 1.8 2.2 3.1 2.8.2.1.5.1.6-.1l.8-.9c.2-.2.4-.3.7-.1l2 1c.3.1.5.3.5.5 0 .7-.3 1.4-.8 1.8-.7.5-1.5.7-2.4.6-1.9-.4-3.6-1.4-5-2.8-1.3-1.3-2.2-2.8-2.5-4.5-.1-1 .3-1.9.9-2.5Z',
      ),
    ),
  youtube: (k) =>
    k.sub(
      k.rrect(1.5, 5, 21, 14, 4.2),
      k.poly([
        [9.6, 8.6],
        [9.6, 15.4],
        [15.6, 12],
      ]),
    ),
  linkedin: (k) =>
    k.sub(
      k.rrect(2.5, 2.5, 19, 19, 3.4),
      k.rect(6.2, 10, 2.9, 8.3),
      k.circle(7.65, 7, 1.65),
      k.path('M10.8 10h2.8v1.3c.6-1 1.8-1.6 3-1.6 2.4 0 3.6 1.5 3.6 4.2v4.4h-2.9v-4c0-1.3-.5-2-1.6-2s-2 .8-2 2.1v3.9h-2.9Z'),
    ),
  web: (k) => {
    const shell = k.circle(12, 12, 10);
    const inner = k.circle(12, 12, 8.1);
    const merid = k.sub(k.ellipse(12, 12, 4.6, 10), k.ellipse(12, 12, 2.9, 8.2));
    const bars = k.union(k.rect(2, 11.1, 20, 1.8), k.rect(11.1, 2, 1.8, 20));
    return k.union(k.sub(shell, inner), k.sub(k.union(merid, bars), k.sub(k.rect(0, 0, 24, 24), inner)));
  },
};

/** Íconos de cada profesión (van en el letrero, al lado del nombre). Diseños propios y sencillos. */
export const PRO_ICONS: Record<string, IconDraw> = {
  compas: (k) =>
    k.union(
      k.ring(12, 4.2, 2.6, 1.6),
      k.line(11, 6.4, 5, 21.5, 2.2),
      k.line(13, 6.4, 19, 21.5, 2.2),
      k.line(7.4, 15, 16.6, 15, 1.8),
      k.line(12, 1.6, 12, 0, 1.6),
    ),
  manzana: (k) =>
    k.union(
      k.sub(k.union(k.circle(9, 14.2, 6.6), k.circle(15, 14.2, 6.6), k.ellipse(12, 18.5, 5.4, 3.6)), k.circle(12, 7.2, 1.7)),
      k.line(12, 8, 13.2, 3, 1.7),
      k.ellipse(16.2, 4.7, 2.9, 1.5, -25),
    ),
  cruz: (k) => k.union(k.rrect(8.6, 2.5, 6.8, 19, 1.4), k.rrect(2.5, 8.6, 19, 6.8, 1.4)),
  diente: (k) =>
    k.path(
      'M7.3 3C4.4 3 2.6 5.4 2.6 8.6c0 3 1.4 4.6 2.2 7.2.7 2.4.9 5.7 2.9 5.7 1.8 0 1.9-2.6 2.5-4.7.4-1.4 1.1-2.4 1.8-2.4s1.4 1 1.8 2.4c.6 2.1.7 4.7 2.5 4.7 2 0 2.2-3.3 2.9-5.7.8-2.6 2.2-4.2 2.2-7.2C21.4 5.4 19.6 3 16.7 3c-2.2 0-3.2 1.1-4.7 1.1S9.5 3 7.3 3Z',
    ),
  engrane: (k) => {
    const teeth: CrossSection[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const c = Math.cos(a),
        s = Math.sin(a);
      const pt = (u: number, v: number): [number, number] => [12 + u * c - v * s, 12 + u * s + v * c];
      teeth.push(k.poly([pt(6, -2.1), pt(10.4, -1.6), pt(10.4, 1.6), pt(6, 2.1)]));
    }
    return k.sub(k.union(k.circle(12, 12, 7.6), ...teeth), k.circle(12, 12, 3.3));
  },
  balanza: (k) => {
    const pan = (cx: number) => k.sub(k.circle(cx, 13.6, 3.9), k.rect(cx - 5, 9, 10, 4.6));
    return k.union(
      k.rect(11.1, 5, 1.8, 14.2),
      k.rrect(6.8, 18.6, 10.4, 2.6, 1.2),
      k.rect(3, 5.9, 18, 1.8),
      k.circle(12, 4.6, 1.7),
      pan(5.4),
      pan(18.6),
      k.line(5.4, 6.8, 1.9, 13.8, 1.1),
      k.line(5.4, 6.8, 8.9, 13.8, 1.1),
      k.line(18.6, 6.8, 15.1, 13.8, 1.1),
      k.line(18.6, 6.8, 22.1, 13.8, 1.1),
    );
  },
  corazon: (k) => k.path(HEART),
  enfermeria: (k) => k.sub(k.path(HEART), k.rect(10.9, 7.6, 2.2, 8.4), k.rect(7.8, 10.7, 8.4, 2.2)),
  huella: (k) =>
    k.union(
      k.ellipse(12, 16.2, 5.6, 4.6),
      k.ellipse(5.4, 10.6, 2.3, 2.8, -20),
      k.ellipse(9.4, 6.4, 2.4, 2.9, -8),
      k.ellipse(14.6, 6.4, 2.4, 2.9, 8),
      k.ellipse(18.6, 10.6, 2.3, 2.8, 20),
    ),
  casa: (k) =>
    k.sub(
      k.poly([
        [12, 2.5],
        [22, 11.4],
        [19.3, 11.4],
        [19.3, 21.5],
        [4.7, 21.5],
        [4.7, 11.4],
        [2, 11.4],
      ]),
      k.rrect(9.8, 14, 4.4, 7.6, 0.8),
    ),
  gorro: (k) =>
    k.union(k.circle(7.6, 9.6, 3.9), k.circle(12, 7.4, 4.8), k.circle(16.4, 9.6, 3.9), k.rect(7.4, 9.6, 9.2, 7.4), k.rrect(7.4, 18, 9.2, 3.2, 0.8)),
  calculadora: (k) => {
    const keys: CrossSection[] = [];
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) keys.push(k.rrect(7.4 + c * 3.4, 11.4 + r * 3.4, 2.3, 2.3, 0.4));
    return k.sub(k.rrect(5, 2.5, 14, 19.5, 2.2), k.rrect(7.4, 4.8, 9.2, 4.4, 0.8), ...keys);
  },
  camara: (k) =>
    k.union(k.sub(k.union(k.rrect(2.5, 7, 19, 13.5, 2.6), k.rrect(8.3, 4.4, 7.4, 4, 1.2)), k.circle(12, 13.6, 4.7)), k.circle(12, 13.6, 2.9)),
  estrella: (k) => {
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 4.6 : 10.2;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push([12 + r * Math.cos(a), 12.6 + r * Math.sin(a)]);
    }
    return k.poly(pts);
  },
};
