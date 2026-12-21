import type { CrossSection } from 'manifold-3d';
import type { Kit } from './icons';
import type { ColorKey } from './palette';

/**
 * Figuras de cada profesión para el estilo «Figura + nombre 3D»: una sola pieza parada con la figura y el nombre unidos.
 * Se dibujan en 2D (y hacia arriba, el piso en y = 0, unas 100 unidades de alto) y se escalan al tamaño del stand.
 * Cada capa es un color que va encima del cuerpo de la pieza (la capa que va después gana donde se enciman).
 * El cuerpo (contorno) se calcula solo: la unión de todas las capas con un margen, así todo queda en una pieza.
 */

export type SceneLayer = { c: ColorKey; cs: CrossSection; z?: number; h?: number };
export type SceneOut = { layers: SceneLayer[]; body: ColorKey; letters: ColorKey };
export type SceneDef = { id: string; label: string; side: 'arriba' | 'lado'; draw: (k: Kit) => SceneOut };

/** Línea quebrada con puntas redondas. */
const pline = (k: Kit, pts: [number, number][], w: number) =>
  k.union(...pts.slice(1).map((p, i) => k.line(pts[i][0], pts[i][1], p[0], p[1], w)), ...pts.map((p) => k.circle(p[0], p[1], w / 2)));

/** Redondea esquinas (abre y cierra). */
const soft = (k: Kit, cs: CrossSection, r: number) => k.offset(k.offset(k.offset(k.offset(cs, -r), r), r), -r);

const star = (k: Kit, cx: number, cy: number, r: number) =>
  k.poly([
    [cx, cy + r],
    [cx + r * 0.26, cy + r * 0.26],
    [cx + r, cy],
    [cx + r * 0.26, cy - r * 0.26],
    [cx, cy - r],
    [cx - r * 0.26, cy - r * 0.26],
    [cx - r, cy],
    [cx - r * 0.26, cy + r * 0.26],
  ]);

const heartShape = (k: Kit, cx: number, cy: number, s: number) =>
  k.union(
    k.circle(cx - 0.5 * s, cy + 0.12 * s, 0.56 * s),
    k.circle(cx + 0.5 * s, cy + 0.12 * s, 0.56 * s),
    k.poly([
      [cx - 1.04 * s, cy - 0.06 * s],
      [cx, cy - 1.36 * s],
      [cx + 1.04 * s, cy - 0.06 * s],
      [cx, cy + 0.3 * s],
    ]),
  );

/** Ventanas en cuadrícula dentro de un rectángulo. */
function windows(k: Kit, x0: number, x1: number, y0: number, y1: number, ww = 4.4, wh = 5.2, gx = 3, gy = 3.6) {
  const out: CrossSection[] = [];
  const nC = Math.max(1, Math.floor((x1 - x0 + gx) / (ww + gx)));
  const ox = x0 + (x1 - x0 - (nC * ww + (nC - 1) * gx)) / 2;
  for (let y = y0; y + wh <= y1 + 0.01; y += wh + gy) for (let i = 0; i < nC; i++) out.push(k.rect(ox + i * (ww + gx), y, ww, wh));
  return k.union(...out);
}

function gear(k: Kit, cx: number, cy: number, R: number, n: number) {
  const teeth: CrossSection[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n;
    const c = Math.cos(a),
      s = Math.sin(a);
    const pt = (u: number, v: number): [number, number] => [cx + u * c - v * s, cy + u * s + v * c];
    teeth.push(k.poly([pt(R * 0.72, -R * 0.16), pt(R, -R * 0.1), pt(R, R * 0.1), pt(R * 0.72, R * 0.16)]));
  }
  return k.union(k.circle(cx, cy, R * 0.8), ...teeth);
}

export const SCENES: SceneDef[] = [
  {
    id: 'rascacielos',
    label: 'Rascacielos (arquitectura)',
    side: 'arriba',
    draw: (k) => {
      const A = k.rect(-44, 0, 26, 64);
      const B = k.union(k.rect(-14, 0, 30, 86), k.rect(-8, 86, 18, 9));
      const ant = k.union(k.rect(0, 95, 2.4, 13), k.circle(1.2, 108, 2.2));
      const C = k.poly([
        [20, 0],
        [46, 0],
        [46, 58],
        [20, 48],
      ]);
      const ground = k.rrect(-58, 0, 116, 5, 2);
      const tree = (x: number) => k.union(k.circle(x, 17, 7.5), k.circle(x - 4, 12, 5.5), k.circle(x + 4, 12, 5.5));
      const trunks = k.union(k.rect(-54.5, 3, 3, 8), k.rect(52.5, 3, 3, 8));
      return {
        body: 'azulMarino',
        letters: 'blanco',
        layers: [
          { c: 'gris', cs: A },
          { c: 'plata', cs: B },
          { c: 'gris', cs: C },
          { c: 'rojo', cs: ant },
          { c: 'celeste', cs: k.union(windows(k, -41, -21, 9, 59), windows(k, -10.5, 12.5, 9, 81), windows(k, 23, 43, 9, 44)) },
          { c: 'azulMarino', cs: k.rrect(-3, 0, 8, 7, 1) },
          { c: 'cafe', cs: trunks },
          { c: 'verde', cs: k.union(tree(-53), tree(54)) },
          { c: 'verde', cs: ground },
        ],
      };
    },
  },
  {
    id: 'muela',
    label: 'Muela con cepillo (dental)',
    side: 'lado',
    draw: (k) => {
      const crown = k.union(k.circle(-13, 64, 19), k.circle(13, 64, 19), k.rect(-32, 36, 64, 30));
      const roots = k.poly([
        [-31, 40],
        [-26, 7],
        [-21, 0],
        [-13, 2],
        [-6, 24],
        [6, 24],
        [13, 2],
        [21, 0],
        [26, 7],
        [31, 40],
      ]);
      const tooth = soft(k, k.union(crown, roots), 3);
      const smile = k.sub(k.ring(0, 48, 8, 2.8), k.rect(-9, 48, 18, 10));
      const brushH = k.union(k.rrect(41, 0, 7, 60, 3.5), k.rrect(41, 58, 7, 24, 2.5));
      const bristles = k.union(k.rrect(34, 61, 8, 4, 1), k.rrect(34, 67, 8, 4, 1), k.rrect(34, 73, 8, 4, 1));
      return {
        body: 'rosa',
        letters: 'blanco',
        layers: [
          { c: 'blanco', cs: tooth },
          { c: 'negro', cs: k.union(k.circle(-10, 56, 3.4), k.circle(10, 56, 3.4), smile) },
          { c: 'rosa', cs: k.union(k.ellipse(-19, 47, 4.6, 3), k.ellipse(19, 47, 4.6, 3)) },
          { c: 'celeste', cs: brushH },
          { c: 'blanco', cs: bristles },
          { c: 'amarillo', cs: k.union(star(k, -36, 84, 9), star(k, -24, 96, 5)) },
        ],
      };
    },
  },
  {
    id: 'latido',
    label: 'Corazón con latido (salud)',
    side: 'arriba',
    draw: (k) => {
      const heart = heartShape(k, 0, 52, 28);
      const ecg = pline(
        k,
        [
          [-46, 44],
          [-20, 44],
          [-14, 56],
          [-7, 26],
          [0, 68],
          [6, 44],
          [46, 44],
        ],
        3.6,
      );
      const badge = k.circle(36, 86, 11);
      const cross = k.union(k.rect(33.5, 79, 5, 14), k.rect(29, 83.5, 14, 5));
      return {
        body: 'azul',
        letters: 'blanco',
        layers: [
          { c: 'rojo', cs: heart },
          { c: 'blanco', cs: ecg },
          { c: 'blanco', cs: badge },
          { c: 'rojo', cs: cross },
          { c: 'azul', cs: k.rect(-56, 0, 112, 4) },
        ],
      };
    },
  },
  {
    id: 'enfermera',
    label: 'Corazón con cruz (enfermería)',
    side: 'lado',
    draw: (k) => {
      const heart = heartShape(k, 0, 52, 28);
      const cross = k.union(k.rrect(-5.5, 26, 11, 34, 1.5), k.rrect(-17, 37.5, 34, 11, 1.5));
      return {
        body: 'celeste',
        letters: 'azulMarino',
        layers: [
          { c: 'rojo', cs: heart },
          { c: 'blanco', cs: cross },
          { c: 'rosa', cs: k.union(heartShape(k, -38, 80, 6), heartShape(k, 38, 84, 8), heartShape(k, 44, 62, 4.5)) },
          { c: 'celeste', cs: k.rect(-46, 0, 92, 4) },
        ],
      };
    },
  },
  {
    id: 'libros',
    label: 'Libros, manzana y lápiz (escuela)',
    side: 'arriba',
    draw: (k) => {
      const b1 = k.rrect(-44, 0, 70, 13, 2);
      const b2 = k.rrect(-38, 13, 66, 12, 2);
      const b3 = k.rrect(-42, 25, 62, 12, 2);
      const pages = k.union(k.rect(21, 2, 4, 9), k.rect(23, 15, 4, 8), k.rect(15, 27, 4, 8));
      const apple = k.union(k.circle(-16, 48, 11.5), k.circle(-6, 48, 11.5));
      const leaf = k.ellipse(-5, 64, 6, 3, 30);
      const stem = k.rect(-12, 57, 2.6, 8);
      const px = 34;
      return {
        body: 'verdeOscuro',
        letters: 'blanco',
        layers: [
          { c: 'rojo', cs: b1 },
          { c: 'azul', cs: b2 },
          { c: 'amarillo', cs: b3 },
          { c: 'blanco', cs: pages },
          { c: 'rojo', cs: apple },
          { c: 'cafe', cs: stem },
          { c: 'verde', cs: leaf },
          { c: 'rosa', cs: k.rrect(px, 0, 11, 7, 2) },
          { c: 'plata', cs: k.rect(px, 7, 11, 5) },
          { c: 'amarillo', cs: k.rect(px, 12, 11, 56) },
          {
            c: 'madera',
            cs: k.poly([
              [px, 68],
              [px + 11, 68],
              [px + 5.5, 82],
            ]),
          },
          {
            c: 'negro',
            cs: k.poly([
              [px + 3.4, 76.7],
              [px + 7.6, 76.7],
              [px + 5.5, 82],
            ]),
          },
        ],
      };
    },
  },
  {
    id: 'engranes',
    label: 'Casco y engranes (ingeniería)',
    side: 'arriba',
    draw: (k) => {
      const big = gear(k, -14, 34, 34, 12);
      const small = gear(k, 33, 22, 22, 9);
      const dome = k.sub(k.ellipse(-14, 66, 25, 21), k.rect(-42, 40, 56, 26));
      const brim = k.rrect(-46, 62, 64, 7, 3.5);
      return {
        body: 'azulMarino',
        letters: 'amarillo',
        layers: [
          { c: 'gris', cs: big },
          { c: 'plata', cs: k.circle(-14, 34, 10) },
          { c: 'naranja', cs: small },
          { c: 'plata', cs: k.circle(33, 22, 7) },
          { c: 'amarillo', cs: k.union(dome, brim) },
          { c: 'naranja', cs: k.rrect(-17, 68, 6, 18, 3), z: 0.8, h: 0.6 },
        ],
      };
    },
  },
  {
    id: 'balanza',
    label: 'Balanza (leyes)',
    side: 'lado',
    draw: (k) => {
      const pan = (x: number) => k.union(k.sub(k.circle(x, 40, 15), k.rect(x - 16, 40, 32, 16)), k.rrect(x - 16, 38.5, 32, 3, 1.5));
      const chains = k.union(
        pline(
          k,
          [
            [-26, 40],
            [-38, 74],
            [-50, 40],
          ],
          2.8,
        ),
        pline(
          k,
          [
            [26, 40],
            [38, 74],
            [50, 40],
          ],
          2.8,
        ),
      );
      const frame = k.union(
        k.rrect(-24, 0, 48, 7, 2.5),
        k.rrect(-16, 6, 32, 5, 2),
        k.rect(-3, 10, 6, 66),
        k.rrect(-44, 72, 88, 5, 2.5),
        k.circle(0, 82, 6),
      );
      return {
        body: 'azulMarino',
        letters: 'dorado',
        layers: [
          { c: 'dorado', cs: k.union(frame, chains, pan(-38), pan(38)) },
          { c: 'hueso', cs: k.circle(0, 82, 2.6) },
        ],
      };
    },
  },
  {
    id: 'grafica',
    label: 'Gráfica que sube (finanzas)',
    side: 'arriba',
    draw: (k) => {
      const hs = [20, 32, 46, 62];
      const bars = hs.map((h, i) => k.rrect(-46 + i * 18, 0, 13, h, 2));
      const arrow = k.union(
        pline(
          k,
          [
            [-50, 30],
            [-30, 46],
            [-14, 40],
            [20, 74],
          ],
          5,
        ),
        k.poly([
          [30, 86],
          [12, 79],
          [26, 64],
        ]),
      );
      const coins = k.union(k.rrect(30, 0, 22, 6, 3), k.rrect(32, 6.6, 22, 6, 3), k.rrect(29, 13.2, 22, 6, 3), k.rrect(31, 19.8, 22, 6, 3));
      return {
        body: 'azulMarino',
        letters: 'blanco',
        layers: [
          { c: 'verde', cs: k.union(bars[0], bars[2]) },
          { c: 'verdeClaro', cs: k.union(bars[1], bars[3]) },
          { c: 'dorado', cs: coins },
          { c: 'naranja', cs: arrow },
        ],
      };
    },
  },
  {
    id: 'cabeza',
    label: 'Perfil con corazón (psicología)',
    side: 'lado',
    draw: (k) => {
      const head = soft(
        k,
        k.poly([
          [-12, 0],
          [-12, 16],
          [-24, 26],
          [-31, 44],
          [-30, 64],
          [-21, 81],
          [-5, 91],
          [13, 91],
          [27, 82],
          [35, 68],
          [36, 57],
          [43, 46],
          [37, 42],
          [37, 34],
          [31, 30],
          [32, 23],
          [21, 20],
          [14, 14],
          [14, 0],
        ]),
        6,
      );
      return {
        body: 'morado',
        letters: 'blanco',
        layers: [
          { c: 'lila', cs: head },
          { c: 'rosa', cs: heartShape(k, 2, 60, 13) },
          { c: 'amarillo', cs: k.union(star(k, 44, 86, 7), star(k, 50, 70, 4)) },
        ],
      };
    },
  },
  {
    id: 'huella',
    label: 'Huellita y hueso (veterinaria)',
    side: 'lado',
    draw: (k) => {
      const pad = k.ellipse(0, 36, 22, 17);
      const toes = k.union(
        k.ellipse(-26, 60, 8, 10.5, 20),
        k.ellipse(-9, 72, 8, 10.5, 5),
        k.ellipse(9, 72, 8, 10.5, -5),
        k.ellipse(26, 60, 8, 10.5, -20),
      );
      const bone = k.union(k.rrect(-40, 2, 80, 9, 4.5), k.circle(-41, 3, 5.5), k.circle(-41, 11, 5.5), k.circle(41, 3, 5.5), k.circle(41, 11, 5.5));
      return {
        body: 'naranja',
        letters: 'blanco',
        layers: [
          { c: 'hueso', cs: bone },
          { c: 'cafe', cs: k.union(pad, toes) },
          { c: 'rosa', cs: heartShape(k, 0, 37, 7) },
        ],
      };
    },
  },
  {
    id: 'gorro',
    label: 'Gorro y cubiertos (cocina)',
    side: 'arriba',
    draw: (k) => {
      const spoon = k.union(k.line(-38, 4, 26, 74, 5), k.ellipse(31, 81, 7, 11, -42));
      const d: [number, number] = [-0.67, 0.74];
      const pp: [number, number] = [0.74, 0.67];
      const fx = -26,
        fy = 72;
      const tines = [-3.6, 0, 3.6].map((o) => k.line(fx + pp[0] * o, fy + pp[1] * o, fx + pp[0] * o + d[0] * 15, fy + pp[1] * o + d[1] * 15, 2.4));
      const fork = k.union(k.line(38, 4, fx, fy, 5), k.line(fx + pp[0] * -4.8, fy + pp[1] * -4.8, fx + pp[0] * 4.8, fy + pp[1] * 4.8, 3.4), ...tines);
      const hat = k.union(k.circle(-16, 58, 15), k.circle(0, 67, 17), k.circle(16, 58, 15), k.rrect(-22, 18, 44, 34, 3));
      return {
        body: 'rojo',
        letters: 'blanco',
        layers: [
          { c: 'plata', cs: k.union(spoon, fork) },
          { c: 'blanco', cs: hat },
          { c: 'gris', cs: k.rect(-22, 24, 44, 5) },
        ],
      };
    },
  },
  {
    id: 'camara',
    label: 'Cámara (fotografía)',
    side: 'lado',
    draw: (k) => ({
      body: 'amarillo',
      letters: 'negro',
      layers: [
        { c: 'negro', cs: k.union(k.rrect(-46, 0, 92, 58, 8), k.rrect(-15, 52, 32, 15, 4)) },
        { c: 'plata', cs: k.rrect(-40, 56, 16, 8, 2) },
        { c: 'rojo', cs: k.rrect(26, 56, 12, 6, 2) },
        { c: 'gris', cs: k.circle(2, 29, 23) },
        { c: 'negro', cs: k.circle(2, 29, 17) },
        { c: 'azulMarino', cs: k.circle(2, 29, 11) },
        { c: 'blanco', cs: k.circle(-3, 34, 3.6) },
      ],
    }),
  },
  {
    id: 'tienda',
    label: 'Tiendita con toldo (negocio)',
    side: 'arriba',
    draw: (k) => {
      const n = 8;
      const sw = 92 / n;
      const red: CrossSection[] = [];
      const white: CrossSection[] = [];
      for (let i = 0; i < n; i++) {
        const x = -46 + i * sw;
        (i % 2 ? white : red).push(k.union(k.rect(x, 60, sw, 14), k.circle(x + sw / 2, 60, sw / 2)));
      }
      return {
        body: 'verdeOscuro',
        letters: 'blanco',
        layers: [
          { c: 'hueso', cs: k.rect(-40, 0, 80, 62) },
          { c: 'cafe', cs: k.rrect(-10, 0, 20, 38, 2) },
          { c: 'dorado', cs: k.circle(5, 18, 1.8) },
          { c: 'celeste', cs: k.union(k.rrect(-34, 16, 18, 22, 2), k.rrect(16, 16, 18, 22, 2)) },
          { c: 'verde', cs: k.union(k.ellipse(-25, 12, 8, 4), k.ellipse(25, 12, 8, 4)) },
          { c: 'rojo', cs: k.union(...red) },
          { c: 'blanco', cs: k.union(...white) },
          { c: 'amarillo', cs: k.rrect(-24, 76, 48, 13, 3) },
        ],
      };
    },
  },
];
