import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { Kit } from './icons';
import { PRO_ICONS } from './icons';
import type { ColorKey } from './palette';

/**
 * Objetos 3D de cada profesión (van en las esquinas de enfrente de la base).
 * Se dibujan en una caja nominal de 30 × 30 mm (origen = centro del perno, z hacia arriba, el frente mira a −y)
 * y luego se escalan al tamaño del stand. Reglas para que se impriman sin soportes: base plana,
 * voladizos de 45–50° como máximo y puentes cortos. Cada color es un sólido aparte (para AMS o para pintar).
 */

export type ObjLayer = { c: ColorKey; m: Manifold };

export type G = {
  w: ManifoldToplevel;
  k: Kit;
  keep: <T extends { delete(): void }>(o: T) => T;
  /** Texto como figura 2D (y hacia arriba), sin escalar. */
  text: (s: string) => CrossSection;
};

export type ObjectDef = {
  id: string;
  label: string;
  /** 'peg' = objeto 3D que se encaja en un perno; 'slot' = figura plana con pestaña que entra en una ranura;
   *  'phone' = porta celular (dos piezas con pestaña, medida fija para que quepa el teléfono). */
  type: 'peg' | 'slot' | 'phone';
  /** Para 'peg': giro para imprimirlo (solo sobre X). */
  printTiltX?: number;
  build: (g: G) => ObjLayer[];
};

// ───────────────────────── ayudantes 3D ─────────────────────────

function h3(g: G) {
  const { w, keep, k } = g;
  const M = w.Manifold;
  const mv = (m: Manifold, x = 0, y = 0, z = 0) => keep(m.translate([x, y, z]));
  const cyl = (h: number, r: number, r2 = r, x = 0, y = 0, z = 0, seg = 48) => mv(keep(M.cylinder(h, r, r2, seg)), x, y, z);
  const sph = (r: number, x = 0, y = 0, z = 0, seg = 40) => mv(keep(M.sphere(r, seg)), x, y, z);
  const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => mv(keep(M.cube([x1 - x0, y1 - y0, z1 - z0])), x0, y0, z0);
  /** Caja con esquinas verticales redondeadas. */
  const rbox = (cx: number, cy: number, z0: number, wx: number, dy: number, h: number, r: number) =>
    mv(keep(k.rrect(cx - wx / 2, cy - dy / 2, wx, dy, r).extrude(h)), 0, 0, z0);
  /** Pieza de revolución: perfil [radio, z]. */
  const rev = (pts: [number, number][], seg = 64) => keep(keep(w.CrossSection.nonZero([pts])).revolve(seg));
  const hull = (...ms: Manifold[]) => keep(M.hull(ms));
  const U = (...ms: Manifold[]) => keep(M.union(ms));
  const D = (a: Manifold, ...b: Manifold[]) => (b.length ? keep(a.subtract(U(...b))) : a);
  const I = (a: Manifold, b: Manifold) => keep(a.intersect(b));
  const rot = (m: Manifold, x: number, y: number, z: number) => keep(m.rotate([x, y, z]));
  const sc = (m: Manifold, x: number, y = x, z = x) => keep(m.scale([x, y, z]));
  /** Figura 2D en el plano x–z (vista de frente) extruida hacia el frente: ocupa y ∈ [y0 − depth, y0]. */
  const front = (cs: CrossSection, y0: number, depth: number) =>
    keep(keep(cs.extrude(depth)).transform([1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, y0, 0, 1]));
  /** Figura 2D en el plano y–z (vista de lado) extruida a lo largo de x desde x0. */
  const sideX = (cs: CrossSection, x0: number, len: number) =>
    keep(keep(cs.extrude(len)).transform([0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, x0, 0, 0, 1]));
  /** Figura acomodada (centrada) en una caja. */
  const fitC = (cs: CrossSection, cx: number, cy: number, wd: number, ht: number) => {
    const b = cs.bounds();
    const bw = b.max[0] - b.min[0],
      bh = b.max[1] - b.min[1];
    const s = Math.min(wd / bw, ht / bh);
    return keep(keep(keep(cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2])).scale(s)).translate([cx, cy]));
  };
  /** Ícono de 24 (y hacia abajo) volteado para dibujarlo normal. */
  const ico = (id: string, cx: number, cy: number, size: number) => fitC(keep(PRO_ICONS[id](k).mirror([0, 1])), cx, cy, size, size);
  /** Calcomanía en relieve sobre una superficie curva: la figura de frente recortada a una cáscara de `t` mm. */
  const decal = (body: Manifold, cs: CrossSection, t = 0.6) => {
    const bb = body.boundingBox();
    const cx = (bb.min[0] + bb.max[0]) / 2,
      cy = (bb.min[1] + bb.max[1]) / 2,
      cz = (bb.min[2] + bb.max[2]) / 2;
    const r = Math.max(bb.max[0] - bb.min[0], bb.max[1] - bb.min[1]) / 2;
    const f = 1 + t / r;
    const shell = D(mv(sc(mv(body, -cx, -cy, -cz), f, f, f), cx, cy, cz), body);
    return I(shell, front(cs, cy, 60));
  };
  /** Carita kawaii (ojos, sonrisa y chapitas) sobre una superficie; surf(x, z) da la y del frente. */
  const face = (cx: number, cz: number, s: number, surf: (x: number, z: number) => number, blush = true): ObjLayer[] => {
    const er = 0.62 * s,
      sp = 1.55 * s;
    const at = (cs: CrossSection, x: number, z: number) => front(cs, surf(x, z) + 0.7, 1.25);
    const eyes = U(at(k.circle(cx - sp, cz, er), cx - sp, cz), at(k.circle(cx + sp, cz, er), cx + sp, cz));
    const smileCs = k.sub(
      k.circle(cx, cz - 0.55 * s, 0.95 * s),
      k.circle(cx, cz - 0.55 * s, 0.55 * s),
      k.rect(cx - 2 * s, cz - 0.55 * s, 4 * s, 2 * s),
    );
    const out: ObjLayer[] = [{ c: 'negro', m: U(eyes, at(smileCs, cx, cz - s)) }];
    if (blush) {
      const bx = sp + 1.15 * s;
      out.push({
        c: 'rosa',
        m: U(
          at(k.ellipse(cx - bx, cz - 0.75 * s, 0.8 * s, 0.5 * s), cx - bx, cz),
          at(k.ellipse(cx + bx, cz - 0.75 * s, 0.8 * s, 0.5 * s), cx + bx, cz),
        ),
      });
    }
    return out;
  };
  const cylSurf =
    (R: number, x0 = 0, y0 = 0) =>
    (x: number) =>
      y0 - Math.sqrt(Math.max(0.01, R * R - (x - x0) ** 2));
  return { M, mv, cyl, sph, box, rbox, rev, hull, U, D, I, rot, sc, front, sideX, fitC, ico, decal, face, cylSurf };
}

/** Perfil de media esfera (radio r, centro en z0) para revolve, de z0 hacia arriba. */
function domePts(r: number, z0: number, n = 16): [number, number][] {
  const pts: [number, number][] = [[0, z0]];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * (Math.PI / 2);
    pts.push([r * Math.cos(a), z0 + r * Math.sin(a)]);
  }
  return pts;
}

// ───────────────────────── objetos ─────────────────────────

function apple(g: G, x: number, y: number, z: number, s = 1): ObjLayer[] {
  const t = h3(g);
  const body = t.mv(
    t.sc(
      t.rev([
        [0, 0],
        [3.6, 0],
        [5.6, 1.9],
        [6.5, 4.4],
        [6.3, 7],
        [5.1, 9.3],
        [2.6, 10.4],
        [0.9, 9.7],
        [0, 9.3],
      ]),
      s,
    ),
    x,
    y,
    z,
  );
  const stem = t.mv(t.rot(t.cyl(3.4 * s, 0.6 * s), 0, 12, 0), x, y, z + 8.8 * s);
  const leaf = t.mv(t.rot(t.sc(t.sph(1, 0, 0, 0, 24), 2.8 * s, 1.3 * s, 0.7 * s), 0, -28, 0), x + 2.2 * s, y, z + 11 * s);
  const R = 6.45 * s;
  return [
    { c: 'rojo', m: body },
    { c: 'cafe', m: stem },
    { c: 'verde', m: leaf },
    ...t.face(x, z + 5.2 * s, 0.95 * s, (xx) => y - Math.sqrt(Math.max(0.01, R * R - (xx - x) ** 2))),
  ];
}

function books(g: G, colors: ColorKey[], label: ColorKey, withApple: boolean): ObjLayer[] {
  const t = h3(g);
  const spec = [
    { w: 26, d: 19, h: 5.6, rot: 0 },
    { w: 23.5, d: 17, h: 5, rot: 7 },
    { w: 21, d: 15.5, h: 4.6, rot: -5 },
  ];
  const out: ObjLayer[] = [];
  let z = 0;
  spec.forEach((b, i) => {
    // Lomo hacia el frente (−y); hojas a los lados y atrás, metidas 0.5 mm.
    let cover = t.rbox(0, 0, z, b.w, b.d, b.h, 0.8);
    const cut = t.box(-b.w / 2 - 1, -b.d / 2 + 1.4, z + 0.8, b.w / 2 + 1, b.d / 2 + 1, z + b.h - 0.8);
    cover = t.D(cover, cut);
    const pages = t.box(-b.w / 2 + 0.5, -b.d / 2 + 1.3, z + 0.8, b.w / 2 - 0.5, b.d / 2 - 0.5, z + b.h - 0.8);
    const lab = t.front(g.k.rect(-b.w * 0.22, z + b.h / 2 - 0.9, b.w * 0.44, 1.8), -b.d / 2 + 0.3, 0.75);
    const r = (m: Manifold) => t.rot(m, 0, 0, b.rot);
    out.push({ c: colors[i % colors.length], m: r(cover) }, { c: 'blanco', m: r(pages) }, { c: label, m: r(lab) });
    z += b.h;
  });
  if (withApple) out.push(...apple(g, 0.5, 0.5, z - 0.3, 1));
  else {
    // Pila más alta con un cuarto libro para el abogado.
    const b = { w: 19, d: 14, h: 4.2 };
    const cover = t.D(t.rbox(0, 0, z, b.w, b.d, b.h, 0.8), t.box(-b.w / 2 - 1, -b.d / 2 + 1.4, z + 0.8, b.w / 2 + 1, b.d / 2 + 1, z + b.h - 0.8));
    const pages = t.box(-b.w / 2 + 0.5, -b.d / 2 + 1.3, z + 0.8, b.w / 2 - 0.5, b.d / 2 - 0.5, z + b.h - 0.8);
    const lab = t.front(g.k.rect(-b.w * 0.22, z + b.h / 2 - 0.8, b.w * 0.44, 1.6), -b.d / 2 + 0.3, 0.75);
    const r = (m: Manifold) => t.rot(m, 0, 0, 4);
    out.push({ c: colors[3 % colors.length], m: r(cover) }, { c: 'blanco', m: r(pages) }, { c: label, m: r(lab) });
  }
  return out;
}

function pencilCup(g: G): ObjLayer[] {
  const t = h3(g);
  const cup = t.rev([
    [0, 0],
    [10, 0],
    [10, 17],
    [8.8, 17],
    [8.8, 1.6],
    [0, 1.6],
  ]);
  const rim = t.D(t.cyl(2.2, 10.35, 10.35, 0, 0, 14.8), t.cyl(3, 8.8, 8.8, 0, 0, 14.5));
  const pencils: ObjLayer[] = [];
  const mk = (px: number, py: number, rx: number, ry: number, len: number, c: ColorKey) => {
    const body = t.cyl(len, 1.8, 1.8, 0, 0, 0, 6);
    const tip = t.cyl(3.4, 1.8, 0.55, 0, 0, len, 6);
    const lead = t.cyl(1.1, 0.55, 0.05, 0, 0, len + 3.4, 12);
    const place = (m: Manifold) => t.mv(t.rot(m, rx, ry, 0), px, py, 1.2);
    pencils.push({ c, m: place(body) }, { c: 'madera', m: place(tip) }, { c: 'negro', m: place(lead) });
  };
  mk(-3, 1.2, 0, -9, 20, 'amarillo');
  mk(2.8, 2, -5, 8, 18, 'rojo');
  mk(0, -2.4, 7, 2, 16, 'azul');
  return [{ c: 'celeste', m: cup }, { c: 'blanco', m: rim }, ...pencils, ...t.face(0, 8.5, 1.25, t.cylSurf(10))];
}

function firstAid(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const box = t.rbox(0, 0, 0, 26, 16, 17, 2.4);
  const handle = t.front(k.sub(k.rrect(-7, 15.5, 14, 6.8, 2.8), k.rect(-4.8, 15, 9.6, 5.5)), 1.8, 3.6);
  const cross = t.front(k.union(k.rrect(-1.8, 4, 3.6, 9, 0.6), k.rrect(-4.5, 6.7, 9, 3.6, 0.6)), -7.6, 1.1);
  const latch = t.U(t.front(k.rrect(-10.5, 13, 3, 2.6, 0.6), -7.6, 1), t.front(k.rrect(7.5, 13, 3, 2.6, 0.6), -7.6, 1));
  return [
    { c: 'blanco', m: box },
    { c: 'rojo', m: t.U(handle, cross) },
    { c: 'gris', m: latch },
  ];
}

function pillBottle(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const bottle = t.U(t.cyl(16, 7), t.cyl(1.6, 7, 5.8, 0, 0, 16));
  const cap = t.U(t.cyl(5, 7.4, 7.4, 0, 0, 17.2), t.cyl(0.8, 7.4, 6.8, 0, 0, 22.2));
  const label = t.D(t.cyl(9, 7.4, 7.4, 0, 0, 4.5), t.cyl(9.4, 6.5, 6.5, 0, 0, 4.3));
  const cross = t.I(
    t.front(k.union(k.rect(-1.1, 6, 2.2, 6), k.rect(-3, 7.9, 6, 2.2)), 0, 10),
    t.D(t.cyl(9, 7.95, 7.95, 0, 0, 4.5), t.cyl(9, 7.3, 7.3, 0, 0, 4.5)),
  );
  const capsule = [
    { c: 'rojo' as ColorKey, m: t.cyl(4, 2.6, 2.6, 10.4, -6.5, 0) },
    { c: 'blanco' as ColorKey, m: t.U(t.cyl(3, 2.6, 2.6, 10.4, -6.5, 4), t.sph(2.6, 10.4, -6.5, 7)) },
  ];
  const tablet = t.U(t.cyl(1.8, 2.9, 2.9, -10, -7.6, 0), t.cyl(0.6, 2.9, 2.3, -10, -7.6, 1.8));
  return [{ c: 'naranja', m: bottle }, { c: 'blanco', m: t.U(cap, label, tablet) }, { c: 'rojo', m: cross }, ...capsule];
}

function molar(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const gum = t.rbox(0, 0, 0, 23, 17, 3.2, 5.5);
  const root = (x: number) => t.mv(g.keep(k.ellipse(0, 0, 3, 4.4).extrude(7.6, 0, 0, [1.4, 1.4])), x, 0, 2.2);
  const crown = t.hull(
    t.sph(4.8, -5, -2.8, 14.6),
    t.sph(4.8, 5, -2.8, 14.6),
    t.sph(4.8, -5, 2.8, 14.6),
    t.sph(4.8, 5, 2.8, 14.6),
    t.rbox(0, 0, 9.4, 18, 14, 1, 4),
  );
  // Las 4 cúspides de arriba.
  const cusps = t.U(t.sph(3.6, -4.4, -2.4, 17.2), t.sph(3.6, 4.4, -2.4, 17.2), t.sph(3.6, -4.4, 2.4, 17.2), t.sph(3.6, 4.4, 2.4, 17.2));
  const tooth = t.U(root(-4.6), root(4.6), crown, cusps);
  return [{ c: 'rosa', m: gum }, { c: 'blanco', m: tooth }, ...t.face(0, 13.4, 1.25, () => -7.55, true)];
}

function toothbrushCup(g: G): ObjLayer[] {
  const t = h3(g);
  const cup = t.rev([
    [0, 0],
    [7.6, 0],
    [8.1, 14],
    [6.9, 14],
    [6.6, 1.6],
    [0, 1.6],
  ]);
  const out: ObjLayer[] = [{ c: 'celeste', m: cup }];
  const brush = (x: number, ry: number, c: ColorKey, len: number) => {
    const handle = t.rbox(0, 0, 0, 2.6, 3.4, len, 1);
    const head = t.rbox(0, 0, len - 0.5, 3.6, 4.4, 8.5, 1.4);
    const bristles = t.hull(t.box(-1.5, -4.9, len + 1.5, 1.5, -2.1, len + 7.6), t.box(-1.5, -2.3, len - 1.2, 1.5, -2.1, len - 1.1));
    const place = (m: Manifold) => t.mv(t.rot(m, 0, ry, 0), x, 0.6, 1.2);
    out.push({ c, m: place(t.U(handle, head)) }, { c: 'blanco', m: place(bristles) });
  };
  brush(-2.4, -10, 'azul', 22);
  brush(2.4, 11, 'rosa', 20);
  out.push(...t.face(0, 6.6, 1.15, t.cylSurf(7.85)));
  return out;
}

function hardHat(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const brim = t.mv(g.keep(k.ellipse(0, -1.4, 14.6, 13.4).extrude(1.8)), 0, 0, 0);
  const dome = t.rev(domePts(11, 1.6, 20));
  const domeR = t.U(dome, t.cyl(1.7, 11, 11, 0, 0, 0.2));
  const ridge = t.I(t.box(-1.7, -15, 0, 1.7, 15, 30), t.mv(t.sc(t.sph(11.9, 0, 0, 0, 48), 1, 1, 1), 0, 0, 1.6));
  const logo = t.I(
    t.front(t.ico('engrane', 0, 7.2, 7.4), 0, 30),
    t.D(t.mv(t.sph(11.55, 0, 0, 0, 64), 0, 0, 1.6), t.mv(t.sph(10.6, 0, 0, 0, 64), 0, 0, 1.6)),
  );
  return [
    { c: 'amarillo', m: t.U(brim, domeR, ridge) },
    { c: 'negro', m: logo },
  ];
}

function house(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const walls = t.box(-14, -7, 0, 4, 7, 12);
  const roof = t.sideX(
    k.poly([
      [-8.4, 11.4],
      [8.4, 11.4],
      [0, 19.8],
    ]),
    -15.2,
    20.4,
  );
  const chimney = t.box(-9, 1, 13, -6, 4, 20.2);
  const door = t.front(k.rrect(-8, 0, 4.4, 7.6, 1.2), -6.6, 1.1);
  const win = t.U(t.front(k.rect(-12.4, 6, 3.4, 3.4), -6.6, 1.1), t.front(k.rect(-1.6, 6, 3.4, 3.4), -6.6, 1.1));
  const knob = t.front(k.circle(-4.6, 3.6, 0.45), -7.4, 0.5);
  const trunk = t.cyl(5.4, 1.3, 1.3, 9.6, 2, 0);
  const crown = t.hull(t.sph(4.6, 9.6, 2, 10.2), t.cyl(0.1, 1.3, 1.3, 9.6, 2, 5));
  return [
    { c: 'blanco', m: walls },
    { c: 'terracota', m: t.U(roof, chimney) },
    { c: 'cafe', m: t.U(door, trunk) },
    { c: 'celeste', m: win },
    { c: 'dorado', m: knob },
    { c: 'verde', m: crown },
  ];
}

function calculator(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const body = t.sideX(
    k.poly([
      [-11, 0],
      [11, 0],
      [11, 11],
      [-11, 5],
    ]),
    -11,
    22,
  );
  const a = Math.atan2(6, 22);
  const ca = Math.cos(a),
    sa = Math.sin(a);
  // Plano inclinado de arriba: (x, v) sobre la pendiente, e = hacia afuera.
  const slope = (cs: CrossSection, e0: number, e1: number) =>
    g.keep(g.keep(g.keep(cs.extrude(e1 - e0)).translate([0, 0, e0])).transform([1, 0, 0, 0, 0, ca, sa, 0, 0, -sa, ca, 0, 0, -11, 5, 1]));
  const screen = slope(k.rrect(-8.4, 15, 16.8, 6.4, 1), -0.3, 0.7);
  const digits = slope(t.fitC(g.text('$100'), 0, 18.2, 13, 3.8), 0.6, 1.2);
  const keysW: CrossSection[] = [];
  const keysO: CrossSection[] = [];
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) (c === 3 ? keysO : keysW).push(k.rrect(-8 + c * 4.2, 2 + r * 4, 3.2, 2.8, 0.7));
  return [
    { c: 'gris', m: body },
    { c: 'verdeClaro', m: screen },
    { c: 'negro', m: digits },
    { c: 'blanco', m: slope(k.union(...keysW), -0.3, 1) },
    { c: 'naranja', m: slope(k.union(...keysO), -0.3, 1) },
  ];
}

function moneyBag(g: G): ObjLayer[] {
  const t = h3(g);
  const bag = t.rev([
    [0, 0],
    [6.2, 0],
    [8.6, 2.6],
    [9.2, 6.5],
    [8.2, 10.4],
    [5.4, 12.8],
    [3.2, 13.6],
    [3.2, 14.4],
    [4.6, 15.8],
    [5, 17.2],
    [3.6, 17.9],
    [0, 17.6],
  ]);
  const tie = t.cyl(1.6, 3.95, 3.95, 0, 0, 13.3);
  const sign = t.decal(bag, t.fitC(g.text('$'), 0, 6.6, 8, 8.4), 0.7);
  const coins: Manifold[] = [];
  const stack = (x: number, y: number, n: number) => {
    for (let i = 0; i < n; i++) coins.push(t.U(t.cyl(1.5, 4.2, 4.2, x + ((i * 37) % 5) * 0.12 - 0.24, y + ((i * 53) % 5) * 0.1 - 0.2, i * 1.62)));
  };
  stack(10.6, -6.4, 4);
  stack(-10.8, -6.2, 2);
  return [
    { c: 'verde', m: bag },
    { c: 'dorado', m: t.U(tie, sign, ...coins) },
  ];
}

function cactus(g: G): ObjLayer[] {
  const t = h3(g);
  const pot = t.rev([
    [0, 0],
    [7.2, 0],
    [7.8, 8.4],
    [8.6, 8.4],
    [8.6, 11.4],
    [0, 11.4],
  ]);
  const soil = t.cyl(0.9, 7.8, 7.8, 0, 0, 10.9);
  const body = t.U(t.cyl(12.6, 4.5, 4.5, 0, 0, 10.4), t.sph(4.5, 0, 0, 23));
  const arm = (dir: number, z0: number, z1: number, z2: number, r: number) =>
    t.U(t.hull(t.sph(r, dir * 3.2, 0, z0), t.sph(r, dir * 7.2, 0, z1)), t.hull(t.sph(r, dir * 7.2, 0, z1), t.sph(r, dir * 7.2, 0, z2)));
  const arms = t.U(arm(-1, 14.4, 18.2, 21.8, 2.3), arm(1, 16.6, 19.8, 23.2, 2.1));
  const flower = t.U(t.sph(1.4, -1.6, 0, 26.6), t.sph(1.4, 1.6, 0, 26.6), t.sph(1.4, 0, -1.5, 26.8), t.sph(1.4, 0, 1.5, 26.8));
  const center = t.sph(1, 0, 0, 27.6);
  return [
    { c: 'terracota', m: pot },
    { c: 'cafe', m: soil },
    { c: 'verde', m: t.U(body, arms) },
    { c: 'rosa', m: flower },
    { c: 'amarillo', m: center },
    ...t.face(0, 17.6, 1.05, t.cylSurf(4.5)),
  ];
}

function dogBowl(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const by = 2;
  const bowl = t.mv(
    t.rev([
      [0, 0],
      [7.6, 0],
      [9.6, 6.2],
      [10.4, 6.2],
      [10.4, 7.2],
      [9.2, 7.2],
      [7.4, 2],
      [0, 2],
    ]),
    0,
    by,
    0,
  );
  const food = t.mv(
    t.rev([
      [0, 2],
      [7.4, 2],
      [8.9, 6.2],
      [0, 6.2],
    ]),
    0,
    by,
    0,
  );
  const kib: Manifold[] = [];
  const pts: [number, number][] = [
    [0, 0],
    [3, 1.4],
    [-3, 1.8],
    [1.6, -3.4],
    [-2.4, -2.8],
    [4.6, -1.8],
    [-5, -0.4],
    [0.4, 4.4],
    [-3.6, 4.2],
    [4, 4],
  ];
  for (const [x, y] of pts) kib.push(t.sph(1.45, x, y + by, 6.4, 20));
  const paw = t.decal(bowl, t.ico('huella', 0, 3.6, 5), 0.6);
  const bone = t.mv(
    g.keep(
      k
        .union(k.rect(-7, -1.4, 14, 2.8), k.circle(-7.2, -1.5, 2.1), k.circle(-7.2, 1.5, 2.1), k.circle(7.2, -1.5, 2.1), k.circle(7.2, 1.5, 2.1))
        .extrude(3.2),
    ),
    0,
    -12.3,
    0,
  );
  return [
    { c: 'rojo', m: bowl },
    { c: 'cafe', m: food },
    { c: 'naranja', m: t.U(...kib) },
    { c: 'blanco', m: paw },
    { c: 'hueso', m: bone },
  ];
}

function cupcake(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const star: [number, number][] = [];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    const r = i % 2 ? 6.55 : 7.2;
    star.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const liner = g.keep(k.poly(star).extrude(8.6, 0, 0, [1.22, 1.22]));
  const frost = t.rev([
    [0, 8.4],
    [9.4, 8.4],
    [10, 9.8],
    [9.2, 11.2],
    [8.4, 11.4],
    [8.8, 12.6],
    [7.6, 14.4],
    [6.4, 14.6],
    [6.6, 15.8],
    [4.6, 17.8],
    [3.2, 18.2],
    [2.8, 19.4],
    [0, 20.6],
  ]);
  const cherry = t.sph(2.4, 0, 0, 22.3);
  const stem = t.mv(t.rot(t.cyl(3, 0.45), 0, 18, 0), 0.2, 0, 24.2);
  const spr: Record<string, Manifold[]> = { amarillo: [], azul: [], blanco: [], verde: [] };
  const cols = ['amarillo', 'azul', 'blanco', 'verde'];
  const ring = [
    [10.4, 9.8],
    [12.8, 8.7],
    [15.6, 6.55],
  ];
  let n = 0;
  ring.forEach(([z, r], j) => {
    const cnt = 8 - j * 2;
    for (let i = 0; i < cnt; i++) {
      const a = ((i + j * 0.5) / cnt) * Math.PI * 2;
      const m = t.mv(
        t.rot(t.sc(t.sph(1, 0, 0, 0, 16), 1.5, 0.55, 0.55), 0, 0, (a * 180) / Math.PI + 60 * (i % 3)),
        r * Math.cos(a),
        r * Math.sin(a),
        z,
      );
      spr[cols[n++ % 4]].push(m);
    }
  });
  const out: ObjLayer[] = [
    { c: 'celeste', m: liner },
    { c: 'rosa', m: frost },
    { c: 'rojo', m: cherry },
    { c: 'cafe', m: stem },
  ];
  for (const c of cols) out.push({ c: c as ColorKey, m: t.U(...spr[c]) });
  out.push(...t.face(0, 4.8, 1.2, (x) => -Math.sqrt(Math.max(0.01, 7.75 ** 2 - x * x)), false));
  return out;
}

function fryingPan(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const px = -2.6,
    py = 2.6;
  const pan = t.mv(
    t.rev([
      [0, 0],
      [8.6, 0],
      [10, 4.6],
      [10.8, 5.6],
      [10.2, 6.2],
      [9.2, 5.4],
      [8.2, 5],
      [0, 5],
    ]),
    px,
    py,
    0,
  );
  const ang = -38;
  const handle = t.mv(
    t.rot(g.keep(k.rrect(0, -1.7, 12.5, 3.4, 1.6).extrude(3.6)), 0, 0, ang),
    px + 9.4 * Math.cos((ang * Math.PI) / 180),
    py + 9.4 * Math.sin((ang * Math.PI) / 180),
    0,
  );
  const white = t.mv(g.keep(k.union(k.circle(-1, 0.4, 5.2), k.circle(2.6, -1.4, 4), k.circle(1.2, 3, 3.6)).extrude(1.2)), px, py, 4.9);
  const yolk = t.sph(4.1, px + 0.2, py, 5.5);
  return [
    { c: 'negro', m: pan },
    { c: 'cafe', m: handle },
    { c: 'blanco', m: white },
    { c: 'amarillo', m: yolk },
    ...t.face(px + 0.2, 7.3, 0.8, (x) => py - Math.sqrt(Math.max(0.01, 4.1 ** 2 - 1.8 ** 2 - (x - px - 0.2) ** 2)), true),
  ];
}

function camera(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const body = t.rbox(0, 0, 0, 26, 12, 16, 2.2);
  const top = t.I(body, t.box(-14, -7, 12.2, 14, 7, 17));
  const hump = t.rbox(0, 0, 15.6, 10, 9, 4.2, 1.6);
  const shutter = t.cyl(1.4, 1.7, 1.7, 8.6, 0, 15.8);
  const mount = t.front(k.circle(0, 7.6, 7.2), -5.8, 2.6);
  const barrel = t.front(k.circle(0, 7.6, 6.2), -8.2, 3);
  const ringF = t.front(k.ring(0, 7.6, 6.4, 1.2), -11, 0.9);
  const glass = t.front(k.circle(0, 7.6, 5.1), -10.9, 0.8);
  const shine = t.front(k.circle(1.9, 9.6, 1.1), -11.5, 0.7);
  const flash = t.front(k.rrect(-11, 12.8, 5, 2.4, 0.6), -5.7, 0.8);
  return [
    { c: 'negro', m: t.D(body, top) },
    { c: 'plata', m: t.U(top, hump, mount, ringF) },
    { c: 'gris', m: barrel },
    { c: 'rojo', m: shutter },
    { c: 'celeste', m: glass },
    { c: 'blanco', m: t.U(shine, flash) },
  ];
}

function lens(g: G): ObjLayer[] {
  const t = h3(g);
  const body = t.rev([
    [0, 0],
    [8.4, 0],
    [8.4, 3],
    [8, 3],
    [8, 15],
    [8.6, 15],
    [8.6, 18.4],
    [6.6, 18.4],
    [6.6, 17.2],
    [0, 17.2],
  ]);
  const ribs = t.U(...[4.6, 6.4, 8.2, 10, 11.8].map((z) => t.cyl(1, 8.65, 8.65, 0, 0, z)));
  const red = t.cyl(0.8, 8.25, 8.25, 0, 0, 13.4);
  const glass = t.cyl(0.7, 6.6, 6.6, 0, 0, 17.1);
  const shine = t.cyl(0.5, 1.3, 1.3, 2.3, -2.3, 17.6);
  return [
    { c: 'negro', m: body },
    { c: 'gris', m: ribs },
    { c: 'rojo', m: red },
    { c: 'celeste', m: glass },
    { c: 'blanco', m: shine },
  ];
}

function gifts(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const bx = -3;
  const box = t.U(t.rbox(bx, 0, 0, 17, 17, 11.6, 1), t.rbox(bx, 0, 11.6, 18.6, 18.6, 4, 1));
  const rib = t.U(
    t.box(bx - 1.8, -8.9, 0, bx + 1.8, 8.9, 11.6),
    t.box(bx - 8.9, -1.8, 0, bx + 8.9, 1.8, 11.6),
    t.box(bx - 1.8, -9.7, 11.6, bx + 1.8, 9.7, 16),
    t.box(bx - 9.7, -1.8, 11.6, bx + 9.7, 1.8, 16),
  );
  const bow = t.front(k.union(k.ellipse(bx - 3.6, 18.6, 4, 2.5, 38), k.ellipse(bx + 3.6, 18.6, 4, 2.5, -38), k.circle(bx, 17.2, 2)), 1.7, 3.4);
  const sx = 11.2,
    sy = -7.4;
  const small = t.U(t.rbox(sx, sy, 0, 8.4, 8.4, 7, 0.8), t.rbox(sx, sy, 7, 9.2, 9.2, 2.6, 0.8));
  const sRib = t.U(
    t.box(sx - 1.1, sy - 4.6, 0, sx + 1.1, sy + 4.6, 9.6),
    t.box(sx - 4.6, sy - 1.1, 0, sx + 4.6, sy + 1.1, 9.6),
    t.cyl(1.4, 1.6, 1.2, sx, sy, 9.5),
  );
  return [
    { c: 'rojo', m: box },
    { c: 'amarillo', m: t.U(rib, bow) },
    { c: 'azul', m: small },
    { c: 'blanco', m: sRib },
  ];
}

function shoppingBag(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const bag = t.front(
    k.poly([
      [-9, 0],
      [9, 0],
      [9.8, 18],
      [-9.8, 18],
    ]),
    5.5,
    11,
  );
  const band = t.I(bag, t.box(-12, -8, 15.6, 12, 8, 18.5));
  const handleCs = k.sub(k.circle(0, 17.4, 6), k.circle(0, 17.4, 4.5), k.rect(-7, 10, 14, 7.4));
  const handles = t.U(t.front(handleCs, -2, 1.6), t.front(handleCs, 3.6, 1.6));
  const tissue = t.front(
    k.poly([
      [-6.5, 16],
      [6.5, 16],
      [6.5, 20.5],
      [4.6, 22.6],
      [2.4, 20.4],
      [0, 23.4],
      [-2.4, 20.4],
      [-4.6, 22.6],
      [-6.5, 20.5],
    ]),
    3,
    6,
  );
  const heart = t.front(t.ico('corazon', 0, 8.2, 8.6), -5.2, 0.9);
  return [
    { c: 'rosa', m: t.D(bag, band) },
    { c: 'blanco', m: t.U(band, heart) },
    { c: 'negro', m: handles },
    { c: 'amarillo', m: tissue },
  ];
}

// ── Figuras planas con pestaña (se imprimen acostadas y entran en una ranura) ──
// Se dibujan en 2D (x, y con y hacia arriba, base en y = 0) y la geometría del stand les pone grosor y pestaña.

// ───────────── Rascacielos (arquitectura): vidrio, estructura y podio en colores aparte ─────────────

/** Podio con un anexo bajito; lo que lo hace sentar firme en su hueco de la base. */
function podium(t: ReturnType<typeof h3>, annexLeft: boolean): Manifold {
  return t.U(t.rbox(0, 0, 0, 27, 23, 4.5, 1.5), annexLeft ? t.box(-13.5, -11.5, 4.4, -6.5, -1, 10) : t.box(6.5, -11.5, 4.4, 13.5, -1, 10));
}

/** Torre de prisma torcido que se adelgaza hacia arriba, con remate cortado en diagonal. */
function towerTwist(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const H = 88;
  const shaft = t.mv(g.keep(k.rect(-8.5, -8.5, 17, 17).extrude(H, 48, -32, [0.5, 0.6])), 0, 0, 4.4);
  const cut = t.mv(t.rot(t.box(-40, -40, 0, 40, 40, 60), 24, 0, 0), 0, 0, 4.4 + H - 12);
  const body = t.D(shaft, cut);
  const bands: Manifold[] = [];
  for (let z = 9; z < 4.4 + H - 6; z += 4.2) bands.push(t.box(-14, -14, z, 14, 14, z + 0.9));
  const fins = t.D(t.I(t.sc(body, 1.06, 1.06, 1), t.U(...bands)), cut);
  return [
    { c: 'gris', m: podium(t, true) },
    { c: 'celeste', m: body },
    { c: 'plata', m: fins },
  ];
}

/** Torre con estructura en diagonal (diagrid) por las cuatro caras y losas en cada piso. */
function towerDiagrid(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const z0 = 4.4,
    top = 4.4 + 76;
  const core = t.box(-8, -7, z0, 8, 7, top);
  const slabs: Manifold[] = [];
  for (let z = z0 + 3.5; z < top - 1; z += 3.8) slabs.push(t.box(-8.8, -7.8, z, 8.8, 7.8, z + 0.8));
  const xs: CrossSection[] = [];
  const ys: CrossSection[] = [];
  for (let z = z0 + 2; z + 18 <= top + 0.1; z += 18) {
    xs.push(k.line(-8.2, z, 8.2, z + 18, 1.5), k.line(8.2, z, -8.2, z + 18, 1.5));
    ys.push(k.line(-7.2, z, 7.2, z + 18, 1.5), k.line(7.2, z, -7.2, z + 18, 1.5));
  }
  const fx = k.union(...xs, k.rect(-8.6, z0, 1.6, top - z0), k.rect(7, z0, 1.6, top - z0));
  const fy = k.union(...ys, k.rect(-7.6, z0, 1.6, top - z0), k.rect(6, z0, 1.6, top - z0));
  const braces = t.U(t.front(fx, -7, 1.6), t.front(fx, 8.6, 1.6), t.sideX(fy, -9.6, 1.6), t.sideX(fy, 8, 1.6));
  const crown = t.U(t.box(-5.5, -4.5, top, 5.5, 4.5, top + 5), t.cyl(7, 0.8, 0.5, 2, 0, top + 5));
  return [
    { c: 'gris', m: podium(t, false) },
    { c: 'celeste', m: core },
    { c: 'plata', m: t.U(...slabs, braces, crown) },
  ];
}

/** Torre escalonada: cuatro cuerpos que se van metiendo, con losas y jardineras en cada terraza. */
function towerSteps(g: G): ObjLayer[] {
  const t = h3(g);
  const tiers: [number, number, number][] = [
    [21, 19, 28],
    [17, 15.5, 26],
    [13.5, 12, 20],
    [10, 9, 10],
  ];
  let z = 4.4;
  const glass: Manifold[] = [];
  const slabs: Manifold[] = [];
  const green: Manifold[] = [];
  tiers.forEach(([wx, dy, h], i) => {
    glass.push(t.box(-wx / 2, -dy / 2, z, wx / 2, dy / 2, z + h));
    for (let zz = z + 3.2; zz < z + h - 0.5; zz += 3.6) slabs.push(t.box(-wx / 2 - 0.8, -dy / 2 - 0.8, zz, wx / 2 + 0.8, dy / 2 + 0.8, zz + 0.8));
    const top = z + h;
    if (i < tiers.length - 1) {
      green.push(
        t.D(
          t.box(-wx / 2, -dy / 2, top, wx / 2, dy / 2, top + 1.6),
          t.box(-wx / 2 + 1.6, -dy / 2 + 1.6, top - 1, wx / 2 - 1.6, dy / 2 - 1.6, top + 3),
        ),
      );
    }
    z = top;
  });
  const crown = t.U(t.box(-3, -3, z, 3, 3, z + 3), t.cyl(6, 0.8, 0.5, 0, 0, z + 3));
  return [
    { c: 'gris', m: podium(t, true) },
    { c: 'celeste', m: t.U(...glass) },
    { c: 'plata', m: t.U(...slabs, crown) },
    { c: 'verde', m: t.U(...green) },
  ];
}

// ───────────── Objetos para el organizador (más grandes y con volumen) ─────────────

/** Tubo redondo que sigue una línea quebrada 3D. */
function tube(t: ReturnType<typeof h3>, pts: [number, number, number][], r: number, seg = 20): Manifold {
  const sp = pts.map((p) => t.sph(r, p[0], p[1], p[2], seg));
  return t.U(...sp.slice(1).map((s, i) => t.hull(sp[i], s)));
}

/** Basecita redonda donde se sienta el objeto (lleva el hueco del perno). */
const plinth = (t: ReturnType<typeof h3>, rx = 11, ry = 9, h = 3) => t.rbox(0, 0, 0, rx * 2, ry * 2, h, Math.min(rx, ry) * 0.6);

function stethoscope(g: G): ObjLayer[] {
  const t = h3(g);
  const r = 1.7;
  const stem = tube(
    t,
    [
      [-4, 0, 3.5],
      [-6, 0, 16],
      [-3, 0, 30],
      [0, 0, 42],
    ],
    r,
  );
  const arms = t.U(
    tube(
      t,
      [
        [0, 0, 42],
        [-7, 0, 56],
        [-9, 0, 66],
      ],
      r * 0.8,
    ),
    tube(
      t,
      [
        [0, 0, 42],
        [7, 0, 56],
        [9, 0, 66],
      ],
      r * 0.8,
    ),
  );
  const tips = t.U(t.sph(2.2, -9.4, 0, 67.5), t.sph(2.2, 9.4, 0, 67.5));
  const hose = tube(
    t,
    [
      [9, -1, 9],
      [6, 0, 20],
      [-3, 0, 30],
    ],
    r,
  );
  const chest = t.rot(t.cyl(3.4, 6.5, 6.5, 0, 0, 0, 40), 90, 0, 0);
  const head = t.mv(chest, 9, 1.2, 9.5);
  const face = t.mv(t.rot(t.cyl(0.8, 5.2, 5.2, 0, 0, 0, 40), 90, 0, 0), 9, -2.1, 9.5);
  return [
    { c: 'gris', m: plinth(t, 13, 8) },
    { c: 'negro', m: t.U(stem, hose) },
    { c: 'plata', m: t.U(arms, head) },
    { c: 'negro', m: face },
    { c: 'blanco', m: tips },
  ];
}

function caduceus(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const staff = t.U(t.cyl(64, 1.5, 1.5, 0, 0, 3), t.sph(2.8, 0, 0, 68));
  const wing = (s: number) => k.union(...[0, 1, 2, 3].map((i) => k.ellipse(s * (4 + i * 3.2), 57 + i * 2.6, 4.6 - i * 0.5, 2.2, s * (20 + i * 10))));
  const wings = t.front(k.union(wing(1), wing(-1)), 1.6, 3.2);
  const snake = (ph: number) => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const z = 7 + i * 1.2;
      const a = ph + (i / 40) * Math.PI * 5;
      pts.push([2.7 * Math.cos(a), 2.7 * Math.sin(a), z]);
    }
    return t.U(tube(t, pts, 1.25, 14), t.sph(2, pts[40][0] * 1.2, pts[40][1] * 1.2, 56));
  };
  return [
    { c: 'blanco', m: plinth(t, 9, 7) },
    { c: 'dorado', m: t.U(staff, wings) },
    { c: 'blanco', m: t.U(snake(0), snake(Math.PI)) },
  ];
}

function heart3d(g: G): ObjLayer[] {
  const t = h3(g);
  const body = t.U(t.hull(t.sph(10, -5, 0, 24), t.sph(3, 1, 0, 5)), t.hull(t.sph(10.5, 5, 0.5, 23), t.sph(3, 1, 0, 5)));
  const vessels = t.U(
    tube(
      t,
      [
        [-3, 0, 28],
        [-3, 0, 38],
        [-8, 0, 42],
      ],
      3,
    ),
    tube(
      t,
      [
        [3, 1, 28],
        [4, 1, 39],
      ],
      2.6,
    ),
  );
  const veins = t.U(
    tube(
      t,
      [
        [8, 2, 26],
        [10, 2, 36],
      ],
      2.2,
    ),
    tube(
      t,
      [
        [6, -9.2, 26],
        [2, -8.4, 16],
        [1, -5, 8],
      ],
      1,
      12,
    ),
  );
  return [
    { c: 'gris', m: plinth(t, 9, 8) },
    { c: 'rojo', m: t.U(body, vessels) },
    { c: 'azul', m: veins },
  ];
}

function dentalTools(g: G): ObjLayer[] {
  const t = h3(g);
  const tool = (s: number) => {
    const a = (s * 16 * Math.PI) / 180;
    const p = (z: number): [number, number, number] => [-s * 9 + Math.sin(a) * (z - 3) * s * s, 0, z];
    const top = p(58);
    return { handle: tube(t, [p(4), p(40)], 1.8, 16), grip: tube(t, [p(4), p(16)], 2.1, 16), neck: tube(t, [p(40), top], 1, 12), top };
  };
  const L = tool(1);
  const R = tool(-1);
  const mirror = t.mv(t.rot(t.cyl(1.6, 5.5, 5.5, 0, 0, 0, 40), 90, 0, 0), R.top[0] - 1, 0.8, R.top[2] + 4.5);
  const face = t.mv(t.rot(t.cyl(0.6, 4.5, 4.5, 0, 0, 0, 40), 90, 0, 0), R.top[0] - 1, -0.7, R.top[2] + 4.5);
  const hook = tube(t, [L.top, [L.top[0] + 1, 0, L.top[2] + 6], [L.top[0] - 3, 0, L.top[2] + 8], [L.top[0] - 5, 0, L.top[2] + 5]], 0.8, 12);
  return [
    { c: 'blanco', m: plinth(t, 13, 7) },
    { c: 'plata', m: t.U(L.handle, R.handle, L.neck, R.neck, mirror, hook) },
    { c: 'menta', m: t.U(L.grip, R.grip) },
    { c: 'celeste', m: face },
  ];
}

function toothpaste(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const cap = t.U(t.cyl(4, 6, 6, 0, 0, 3, 24), t.cyl(3, 4.2, 4.2, 0, 0, 7, 24));
  const tb = t.hull(
    t.mv(g.keep(k.ellipse(0, 0, 7.5, 5.5).extrude(1)), 0, 0, 9.5),
    t.mv(g.keep(k.rrect(-8.5, -0.9, 17, 1.8, 0.8).extrude(1)), 0, 0, 62),
  );
  const crimp = t.box(-8.6, -1.2, 59, 8.6, 1.2, 64);
  const band = t.I(
    t.sc(tb, 1.04, 1.06, 1),
    t.U(t.mv(t.rot(t.box(-20, -10, -2, 20, 10, 2), 0, 25, 0), 0, 0, 30), t.mv(t.rot(t.box(-20, -10, -1, 20, 10, 1), 0, 25, 0), 0, 0, 38)),
  );
  return [
    { c: 'blanco', m: t.U(plinth(t, 9, 7), cap, tb, crimp) },
    { c: 'menta', m: band },
  ];
}

function booksCap(g: G): ObjLayer[] {
  const t = h3(g);
  const out: ObjLayer[] = [];
  let z = 0;
  const covers: Manifold[][] = [[], [], []];
  const pages: Manifold[] = [];
  [0, 1, 2, 3, 4].forEach((i) => {
    const h = 5.2;
    const dx = i % 2 ? 1 : -0.6;
    const w = 24 - (i % 3) * 1.2;
    covers[i % 3].push(t.rbox(dx, 0, z, w, 17, h, 1));
    pages.push(t.box(dx - w / 2 + 1.4, -8.7, z + 0.9, dx + w / 2 - 0.6, 7.6, z + h - 0.9));
    z += h;
  });
  const capBody = t.cyl(4.5, 5.5, 8, 0, 0, z);
  const board = t.mv(t.rot(t.box(-8, -8, 0, 8, 8, 1.4), 0, 0, 45), 0, 0, z + 4.4);
  const button = t.cyl(1, 1.4, 1.4, 0, 0, z + 5.8);
  const tassel = t.U(
    tube(
      t,
      [
        [0, 0, z + 6],
        [8, -6, z + 5.6],
        [9.5, -7.5, z + 1],
      ],
      0.5,
      10,
    ),
    t.sph(1.2, 9.5, -7.5, z + 0.4),
  );
  out.push({ c: 'menta', m: t.U(...covers[0]) }, { c: 'rosa', m: t.U(...covers[1]) }, { c: 'azul', m: t.U(...covers[2]) });
  out.push({ c: 'hueso', m: t.U(...pages) });
  out.push({ c: 'negro', m: t.U(capBody, board, button) }, { c: 'dorado', m: tassel });
  return out;
}

function bigApple(g: G): ObjLayer[] {
  const t = h3(g);
  const fruit = t.D(t.U(t.sc(t.sph(11, 0, 0, 0, 48), 1, 1, 0.92), t.sc(t.sph(9, 0, 0, 0, 40), 1.1, 1.1, 1)), t.sph(3.2, 0, 0, 11.5));
  const apple = t.mv(fruit, 0, 0, 13);
  const stem = tube(
    t,
    [
      [0, 0, 22],
      [0.6, 0, 27],
      [1.8, 0, 30],
    ],
    0.9,
    12,
  );
  const leaf = t.mv(t.rot(t.sc(t.sph(4, 0, 0, 0, 24), 1.4, 0.35, 0.7), 0, -30, 0), 5, 0, 27.5);
  return [
    { c: 'rojo', m: t.U(t.rbox(0, 0, 0, 12, 12, 3, 4), apple) },
    { c: 'cafe', m: stem },
    { c: 'verde', m: leaf },
  ];
}

function bigPencil(g: G): ObjLayer[] {
  const t = h3(g);
  const r = 6.5;
  const hex = (h: number, z: number) => t.mv(g.keep(g.w.Manifold.cylinder(h, r, r, 6)), 0, 0, z);
  return [
    { c: 'rosa', m: t.cyl(8, r * 0.92, r * 0.92, 0, 0, 0, 32) },
    {
      c: 'plata',
      m: t.U(t.cyl(5, r * 0.98, r * 0.98, 0, 0, 7.9, 32), t.cyl(0.8, r * 1.03, r * 1.03, 0, 0, 9, 32), t.cyl(0.8, r * 1.03, r * 1.03, 0, 0, 11, 32)),
    },
    { c: 'amarillo', m: hex(46, 12.8) },
    { c: 'madera', m: t.mv(g.keep(g.w.Manifold.cylinder(13, r, 0, 6)), 0, 0, 58.79) },
    { c: 'negro', m: t.mv(g.keep(g.w.Manifold.cylinder(4, r * (4 / 13), 0, 6)), 0, 0, 67.79) },
  ];
}

function gearsStand(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const gear2 = (R: number, n: number) => {
    const teeth: CrossSection[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const c = Math.cos(a),
        s = Math.sin(a);
      const pt = (u: number, v: number): [number, number] => [u * c - v * s, u * s + v * c];
      teeth.push(k.poly([pt(R * 0.8, -R * 0.13), pt(R, -R * 0.08), pt(R, R * 0.08), pt(R * 0.8, R * 0.13)]));
    }
    const holes: CrossSection[] = [];
    for (let i = 0; i < 5; i++) {
      const a = (i * 2 * Math.PI) / 5;
      holes.push(k.circle(R * 0.5 * Math.cos(a), R * 0.5 * Math.sin(a), R * 0.17));
    }
    return k.sub(k.union(k.circle(0, 0, R * 0.84), ...teeth), ...holes);
  };
  const gs: [number, number, number, number][] = [
    [-2, 15, 12, 14],
    [10, 30, 8, 10],
    [-7, 32, 7.5, 9],
    [2, 45, 6.5, 8],
  ];
  const gears = gs.map(([x, z, R, n]) => t.front(g.keep(gear2(R, n).translate([x, z])), 2, 4));
  const hubs = gs.map(([x, z, R]) => t.mv(t.rot(t.cyl(6, R * 0.28, R * 0.28, 0, 0, 0, 24), 90, 0, 0), x, 3, z));
  // Placa de atrás (queda escondida) que une todos los engranes en una pieza.
  const back = t.front(g.keep(k.union(...gs.map(([x, z, R]) => k.circle(x, z, R * 0.72)), k.rect(-6, 2.5, 8, 14)).hull()), 4, 2);
  return [
    { c: 'gris', m: t.U(plinth(t, 13, 6), back) },
    { c: 'plata', m: t.U(...gears) },
    { c: 'gris', m: t.U(...hubs) },
  ];
}

function latticeTower(g: G): ObjLayer[] {
  const t = h3(g);
  const H = 70;
  const at = (s: number, z: number) => 9 - (z / H) * 4.5;
  const leg = (sx: number, sy: number) =>
    tube(
      t,
      [
        [sx * at(1, 3), sy * at(1, 3), 3],
        [sx * at(1, H), sy * at(1, H), H],
      ],
      1.1,
      8,
    );
  const legs = t.U(leg(1, 1), leg(1, -1), leg(-1, 1), leg(-1, -1));
  const parts: Manifold[] = [legs];
  for (let z = 3; z < H - 2; z += 13) {
    const a = at(1, z),
      b = at(1, z + 13 > H ? H : z + 13);
    const z2 = Math.min(H, z + 13);
    for (const [sx, sy, ex, ey] of [
      [1, 1, -1, 1],
      [-1, -1, 1, -1],
      [1, -1, 1, 1],
      [-1, 1, -1, -1],
    ]) {
      parts.push(
        tube(
          t,
          [
            [sx * a, sy * a, z],
            [ex * a, ey * a, z],
          ],
          0.7,
          8,
        ),
      );
      parts.push(
        tube(
          t,
          [
            [sx * a, sy * a, z],
            [ex * b, ey * b, z2],
          ],
          0.6,
          8,
        ),
      );
      parts.push(
        tube(
          t,
          [
            [ex * a, ey * a, z],
            [sx * b, sy * b, z2],
          ],
          0.6,
          8,
        ),
      );
    }
  }
  const topP = t.box(-5.5, -5.5, H - 0.5, 5.5, 5.5, H + 1.5);
  return [
    { c: 'gris', m: t.rbox(0, 0, 0, 24, 24, 3, 3) },
    { c: 'plata', m: t.U(...parts, topP) },
  ];
}

function caliper(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const beam = t.box(-2.5, -1.5, 3, 2.5, 1.5, 74);
  const jaw = (z: number) =>
    t.front(
      k.poly([
        [2, z],
        [15, z + 13],
        [15, z + 16],
        [2, z + 16],
      ]),
      1.5,
      3,
    );
  const fixed = t.U(jaw(58), t.box(-4, -1.5, 66, 2.6, 1.5, 74));
  const slider = t.U(jaw(40), t.box(-4.5, -2.6, 38, 4.5, 2.6, 57));
  const ticks: Manifold[] = [];
  for (let i = 0; i < 14; i++) ticks.push(t.box(-2.4, -1.9, 8 + i * 2, i % 5 ? -0.8 : 0.4, -1.4, 8.5 + i * 2));
  const screw = t.mv(t.rot(t.cyl(2, 2, 2, 0, 0, 0, 16), 90, 0, 0), 0, -2.5, 52);
  return [
    { c: 'gris', m: plinth(t, 11, 7) },
    { c: 'plata', m: t.U(beam, fixed, slider) },
    { c: 'negro', m: t.U(...ticks, screw) },
  ];
}

function dressForm(g: G): ObjLayer[] {
  const t = h3(g);
  const lp = (r: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    t.mv(t.sc(t.sph(r, 0, 0, 0, 7), sx, sy, sz), x, y, z);
  const hips = lp(1, 0, 0, 32, 9.5, 7, 5);
  const waist = lp(1, 0, 0, 42, 6.5, 5, 2.5);
  const bust = lp(1, 0, -0.6, 52, 9, 7, 4);
  const sh = lp(1, 0, 0, 60, 9.5, 5.5, 2.4);
  const torso = t.U(t.hull(t.sph(1.6, 0, 0, 22, 8), hips), t.hull(hips, waist), t.hull(waist, bust), t.hull(bust, sh));
  const neck = t.U(t.cyl(5, 2.8, 2.6, 0, 0, 60, 8), t.cyl(1.6, 3.6, 3.6, 0, 0, 65, 8));
  const pole = t.cyl(22, 1.6, 1.6, 0, 0, 4, 12);
  const foot = t.cyl(4, 9, 6, 0, 0, 0, 8);
  return [
    { c: 'rosa', m: t.U(foot, pole, torso, neck) },
    { c: 'dorado', m: t.cyl(1, 2.4, 2.4, 0, 0, 66.6, 12) },
  ];
}

function hanger(g: G): ObjLayer[] {
  const t = h3(g);
  const r = 1.5;
  const frame = tube(
    t,
    [
      [-15, 0, 30],
      [0, 0, 43],
      [15, 0, 30],
      [-15, 0, 30],
    ],
    r,
    14,
  );
  const hookPts: [number, number, number][] = [[0, 0, 43]];
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * (i / 10) * 1.25;
    hookPts.push([-4 + 4 * Math.cos(a), 0, 49 + 4 * Math.sin(a)]);
  }
  const hook = tube(t, [[0, 0, 43], [0, 0, 47], ...hookPts.slice(1)], 1.1, 12);
  const post = t.U(
    tube(
      t,
      [
        [0, 0, 3],
        [0, 0, 30],
      ],
      2,
      16,
    ),
    tube(
      t,
      [
        [-7, 0, 3.5],
        [7, 0, 3.5],
      ],
      1.8,
      12,
    ),
  );
  return [{ c: 'dorado', m: t.U(plinth(t, 10, 6), post, frame, hook) }];
}

function handbag(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const body = t.hull(
    t.mv(g.keep(k.rrect(-12, -5.5, 24, 11, 2.5).extrude(1)), 0, 0, 0),
    t.mv(g.keep(k.rrect(-9.5, -4, 19, 8, 2).extrude(1)), 0, 0, 25),
  );
  const corners = t.I(t.sc(body, 1.03, 1.05, 1), t.U(t.box(-14, -8, 0, -6.5, 8, 9), t.box(6.5, -8, 0, 14, 8, 9)));
  const handle = (y: number) => {
    const pts: [number, number, number][] = [];
    for (let i = 0; i <= 12; i++) {
      const a = Math.PI * (i / 12);
      pts.push([-6.5 * Math.cos(a), y, 25.5 + 9 * Math.sin(a)]);
    }
    return tube(t, pts, 1.1, 12);
  };
  const clasp = t.box(-2.5, -5, 17, 2.5, -3.9, 21);
  return [
    { c: 'blanco', m: body },
    { c: 'rosa', m: t.U(corners, handle(-2.6), handle(2.6)) },
    { c: 'dorado', m: clasp },
  ];
}

function hospital(g: G): ObjLayer[] {
  const t = h3(g);
  const main = t.box(-7, -8, 0, 7, 8, 40);
  const wingL = t.box(-14, -7, 0, -6.9, 7, 24);
  const wingR = t.box(6.9, -7, 0, 14, 7, 24);
  const wins: Manifold[] = [];
  for (let z = 6; z < 36; z += 5) for (const x of [-4.5, -1, 2.5]) wins.push(t.box(x, -8.5, z, x + 2.6, -7.8, z + 3));
  for (let z = 6; z < 21; z += 5) for (const x of [-12.5, -10, 8.5, 11]) wins.push(t.box(x, -7.5, z, x + 1.8, -6.8, z + 3));
  const door = t.box(-2.5, -8.5, 0, 2.5, -7.8, 4.5);
  const canopy = t.box(-4, -11, 4.5, 4, -7.9, 5.6);
  const sign = t.box(-3.5, -2.5, 40, 3.5, 2.5, 46);
  const cross = t.U(t.box(-0.9, -3, 41, 0.9, -2.4, 45), t.box(-2.2, -3, 42.1, 2.2, -2.4, 43.9));
  const legs = t.U(t.box(-3.8, -10.8, 0, -3, -10, 4.6), t.box(3, -10.8, 0, 3.8, -10, 4.6));
  return [
    { c: 'blanco', m: t.U(main, wingL, wingR, sign, canopy, legs) },
    { c: 'turquesa', m: t.U(...wins, door) },
    { c: 'rojo', m: cross },
  ];
}

function crossPulse(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const plus = k.union(k.rrect(-6, 2.5, 12, 41.5, 3), k.rrect(-20, 18, 40, 12, 3));
  const body = t.front(plus, 3.5, 7);
  const rim = t.front(k.sub(k.offset(plus, -1.6), k.offset(plus, -3.2)), -3.4, 0.9);
  const ecg = k.union(
    ...(
      [
        [-17, 24, -7, 24],
        [-7, 24, -4, 30],
        [-4, 30, -1, 15],
        [-1, 15, 2, 35],
        [2, 35, 5, 24],
        [5, 24, 17, 24],
      ] as const
    ).map(([a, b, c, d]) => k.line(a, b, c, d, 1.6)),
  );
  return [
    { c: 'turquesa', m: t.U(plinth(t, 12, 6), body) },
    { c: 'plata', m: t.U(rim, t.front(ecg, -3.4, 1)) },
  ];
}

function ambulance(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const box_ = t.rbox(3, 0, 6.5, 20, 13, 14, 1.5);
  const cabM = t.hull(t.box(-13, -6.5, 6.5, -7, 6.5, 11), t.box(-8.5, -6.5, 6.5, -7, 6.5, 18));
  const chassis = t.box(-12, -4.5, 3, 12, 4.5, 7);
  const wheels = [-8, 8].flatMap((x) => [-1, 1].map((s) => t.mv(t.rot(t.cyl(2.6, 3.6, 3.6, 0, 0, 0, 24), 90, 0, 0), x, s > 0 ? 6.9 : -4.3, 6.4)));
  const glass = t.U(t.I(t.sc(cabM, 1.03, 0.9, 1), t.box(-14, -6, 12, -10, 6, 17.5)), t.box(-10, -6.9, 12, -7.5, -6.3, 16.5));
  const stripe = t.I(t.sc(t.U(box_, cabM), 1.02, 1.06, 1), t.box(-20, -10, 10, 20, 10, 11.6));
  const crossS = t.U(t.box(4, -7.2, 14.5, 6, -6.4, 19.5), t.box(2.5, -7.2, 16, 7.5, -6.4, 18));
  return [
    { c: 'gris', m: t.U(t.rbox(0, 0, 0, 26, 12, 3, 2), chassis) },
    { c: 'negro', m: t.U(...wheels) },
    { c: 'blanco', m: t.U(box_, cabM) },
    { c: 'celeste', m: glass },
    { c: 'turquesa', m: stripe },
    { c: 'rojo', m: t.U(crossS, t.box(-6.5, -5, 20.4, -4, -1, 21.6)) },
    { c: 'azul', m: t.box(-6.5, 1, 20.4, -4, 5, 21.6) },
  ];
}

function bigTooth(g: G): ObjLayer[] {
  const t = h3(g);
  const crown = t.hull(
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => t.sph(6, sx * 4.5, sy * 3.2, 27, 28))),
    ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => t.sph(3.8, sx * 4.6, sy * 3, 34, 24))),
  );
  const root = (sx: number) => t.hull(t.sph(5.5, sx * 5, 0, 21, 24), t.sph(2.6, sx * 6.5, 0, 5.5, 20));
  return [{ c: 'blanco', m: t.U(plinth(t, 12, 8), crown, root(-1), root(1), t.hull(t.sph(4, 0, 0, 22, 20), t.sph(3, 0, 0, 16, 20))) }];
}

// ───────────── Más objetos para el organizador: leyes, finanzas, psicología, veterinaria, cocina y fotografía ─────────────

/** Cilindro acostado a lo largo de x (centro en x0..x0+len, y, z). */
const cylX = (t: ReturnType<typeof h3>, len: number, r: number, x0: number, y: number, z: number, seg = 32) =>
  t.mv(t.rot(t.cyl(len, r, r, 0, 0, 0, seg), 0, 90, 0), x0, y, z);
/** Cilindro acostado a lo largo de y, hacia el frente (de y0 a y0 − len). */
const cylY = (t: ReturnType<typeof h3>, len: number, r: number, x: number, y0: number, z: number, seg = 32, r2 = r) =>
  t.mv(t.rot(t.cyl(len, r, r2, 0, 0, 0, seg), 90, 0, 0), x, y0, z);

function scale3d(g: G): ObjLayer[] {
  const t = h3(g);
  const col = t.U(t.cyl(48, 1.9, 1.6, 0, 0, 3, 20), t.sph(2.6, 0, 0, 53), t.cyl(3, 4, 2, 0, 0, 3, 24));
  const arms = t.U(
    tube(
      t,
      [
        [0, 0, 40],
        [-13, 0, 53],
      ],
      1.3,
      12,
    ),
    tube(
      t,
      [
        [0, 0, 40],
        [13, 0, 53],
      ],
      1.3,
      12,
    ),
  );
  const pan = (x: number) =>
    t.U(
      t.cyl(1.8, 5.5, 7, x, 0, 27, 32),
      tube(
        t,
        [
          [x - 6, 0, 28.6],
          [x, 0, 53],
        ],
        0.6,
        8,
      ),
      tube(
        t,
        [
          [x + 6, 0, 28.6],
          [x, 0, 53],
        ],
        0.6,
        8,
      ),
      t.sph(1.4, x, 0, 53),
      t.cyl(24, 1, 1, x, 0, 3, 12),
    );
  return [
    { c: 'azulMarino', m: t.rbox(0, 0, 0, 28, 14, 3, 3) },
    { c: 'dorado', m: t.U(col, arms, pan(-13), pan(13)) },
  ];
}

function gavel(g: G): ObjLayer[] {
  const t = h3(g);
  const block = t.U(t.cyl(4, 11.5, 11.5, 0, 0, 0, 48), t.cyl(2, 10, 10, 0, 0, 4, 48));
  const head = t.U(cylX(t, 18, 4.6, -9, 3, 10.6), cylX(t, 1.6, 5.2, -9, 3, 10.6), cylX(t, 1.6, 5.2, 7.4, 3, 10.6));
  const handle = t.U(cylY(t, 18, 1.7, 0, 0, 7.7, 16), t.sph(2.3, 0, -18, 7.7));
  return [
    { c: 'madera', m: block },
    { c: 'cafe', m: t.U(head, handle) },
    { c: 'dorado', m: t.U(cylX(t, 1.6, 5.25, -9, 3, 10.6), cylX(t, 1.6, 5.25, 7.4, 3, 10.6)) },
  ];
}

function column(g: G): ObjLayer[] {
  const t = h3(g);
  const H = 56;
  let shaft = t.cyl(H - 12, 6.5, 5.6, 0, 0, 7, 40);
  const flutes: Manifold[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * 2 * Math.PI) / 12;
    flutes.push(t.hull(t.sph(0.9, 6.6 * Math.cos(a), 6.6 * Math.sin(a), 9, 8), t.sph(0.9, 5.7 * Math.cos(a), 5.7 * Math.sin(a), H - 7, 8)));
  }
  shaft = t.D(shaft, ...flutes);
  const base = t.U(t.box(-9.5, -9.5, 0, 9.5, 9.5, 3), t.cyl(4, 8.5, 7, 0, 0, 3, 40));
  const cap = t.U(t.cyl(3, 6, 8.5, 0, 0, H - 5, 40), t.box(-10, -10, H - 2, 10, 10, H + 1.5));
  return [{ c: 'hueso', m: t.U(base, shaft, cap) }];
}

function barChart(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const hs = [14, 24, 34, 46];
  const bars = hs.map((h, i) => t.box(-13 + i * 7, -4, 3, -8 + i * 7, 4, 3 + h));
  const arrow = tube(
    t,
    [
      [-12, -6, 16],
      [-5, -6, 26],
      [1, -6, 22],
      [10, -6, 44],
    ],
    1.3,
    12,
  );
  const head = t.front(
    k.poly([
      [13.5, 52],
      [5.5, 46],
      [12.5, 40],
    ]),
    -4.7,
    2.6,
  );
  return [
    { c: 'negro', m: t.rbox(0, 0, 0, 30, 16, 3, 3) },
    { c: 'verde', m: t.U(bars[0], bars[2]) },
    { c: 'verdeClaro', m: t.U(bars[1], bars[3]) },
    { c: 'dorado', m: t.U(arrow, head) },
  ];
}

function coins(g: G): ObjLayer[] {
  const t = h3(g);
  const stack = (x: number, y: number, n: number) =>
    t.U(...Array.from({ length: n }, (_, i) => t.cyl(1.7, 5.6, 5.6, x + Math.sin(i * 2.1) * 0.5, y + Math.cos(i * 1.7) * 0.4, 3 + i * 1.8, 32)));
  const big = t.I(cylY(t, 3, 10, 2, 7, 13, 48), t.box(-20, -10, 3, 20, 10, 40));
  const sym = t.front(g.keep(g.text('$').scale(1.1)), 0, 1);
  const sb = sym.boundingBox();
  const symC = t.mv(sym, 2 - (sb.min[0] + sb.max[0]) / 2, 4.2, 13 - (sb.min[2] + sb.max[2]) / 2);
  return [
    { c: 'negro', m: t.rbox(0, 0, 0, 28, 20, 3, 4) },
    { c: 'dorado', m: t.U(stack(-8, -4, 9), stack(7, -5, 5), stack(-9, 5, 4), big) },
    { c: 'amarillo', m: symC },
  ];
}

function piggy(g: G): ObjLayer[] {
  const t = h3(g);
  const body = t.mv(t.sc(t.sph(1, 0, 0, 0, 40), 12, 8.5, 9.5), 0, 0, 14);
  const snout = t.U(cylX(t, 4, 3.6, -14.5, 0, 14), t.sph(3.2, -11, 0, 14));
  const legs = [-6, 6].flatMap((x) => [-4, 4].map((y) => t.cyl(8, 2.4, 2.2, x, y, 2, 16)));
  const ears = [-3, 3].map((y) => t.mv(t.rot(t.cyl(4, 2.6, 0.3, 0, 0, 0, 12), 0, -25, 0), -7, y, 21));
  const tail = tube(
    t,
    [
      [11.5, 0, 15],
      [13.5, 1.5, 17],
      [14, -1, 18.5],
    ],
    0.8,
    10,
  );
  const slot = t.box(-0.6, -3.5, 22.5, 0.6, 3.5, 26);
  const nose = t.U(t.sph(0.7, -14.7, -1.2, 14.5, 10), t.sph(0.7, -14.7, 1.2, 14.5, 10));
  const eyes = t.U(t.sph(0.9, -9.5, -4.4, 17.5, 10), t.sph(0.9, -9.5, 4.4, 17.5, 10));
  const coin = t.I(cylX(t, 1.2, 4.2, -0.6, 0, 24.5), t.box(-2, -6, 22, 2, 6, 40));
  return [
    { c: 'rosa', m: t.D(t.U(t.rbox(0, 0, 0, 22, 14, 2.5, 3), body, snout, ...legs, ...ears, tail), slot) },
    { c: 'negro', m: t.U(nose, eyes) },
    { c: 'dorado', m: coin },
  ];
}

function brain(g: G): ObjLayer[] {
  const t = h3(g);
  const lobes: Manifold[] = [];
  for (const side of [-1, 1]) {
    lobes.push(t.mv(t.sc(t.sph(1, 0, 0, 0, 24), 6.2, 11, 8.5), side * 6, 0, 24));
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      for (const zf of [0.2, 0.75]) {
        const y = 10 * Math.cos(a) * (1 - zf * 0.35);
        const z = 24 + 7.5 * Math.sin(a) * (zf < 0.5 ? 1 : 0.6) + (zf > 0.5 ? 3 : 0);
        if (z < 18) continue;
        lobes.push(t.sph(3.2, side * (3.5 + 4 * (1 - zf * 0.5)), y, z, 12));
      }
    }
  }
  const cere = t.mv(t.sc(t.sph(1, 0, 0, 0, 20), 7, 4.5, 3.6), 0, 7, 16.5);
  const stem = t.cyl(8, 3, 2.4, 0, 3, 4, 16);
  // Girado 90° para que se vea de perfil (de frente parecía un par de pulmones).
  return [
    { c: 'lila', m: t.rbox(0, 0, 0, 20, 12, 4, 4) },
    { c: 'rosa', m: t.rot(t.U(t.mv(t.U(...lobes, cere), 0, 0, -7), stem), 0, 0, 90) },
  ];
}

function couch(g: G): ObjLayer[] {
  const t = h3(g);
  const seat = t.rbox(1, 0, 3, 24, 11, 5, 2);
  const back = t.hull(t.rbox(-10.5, 0, 3, 3, 11, 1, 1), t.rbox(-11.5, 0, 17, 3, 11, 1, 1));
  const roll = cylY(t, 12, 3.2, -10, 6, 17.5, 24);
  const legs = [-10, 12].flatMap((x) => [-4, 4].map((y) => t.cyl(3, 1, 0.8, x, y, 0, 10)));
  const pillow = t.mv(t.sc(t.sph(1, 0, 0, 0, 24), 3, 4.5, 2), -6.5, 0, 9.5);
  return [
    { c: 'dorado', m: t.U(t.rbox(1, 0, 0, 26, 11, 1, 1), ...legs) },
    { c: 'terracota', m: t.U(seat, back, roll) },
    { c: 'hueso', m: pillow },
  ];
}

function pottedPlant(g: G): ObjLayer[] {
  const t = h3(g);
  const pot = t.U(t.cyl(13, 6.5, 8.5, 0, 0, 0, 40), t.cyl(3, 9.3, 9.3, 0, 0, 12, 40));
  const soil = t.cyl(1, 8.2, 8.2, 0, 0, 14.4, 40);
  const leaves: Manifold[] = [];
  const stems: Manifold[] = [];
  const L: [number, number, number][] = [
    [0, 0, 34],
    [60, 25, 28],
    [140, 30, 26],
    [215, 28, 30],
    [290, 26, 24],
    [100, 12, 40],
  ];
  for (const [az, tilt, len] of L) {
    const a = (az * Math.PI) / 180;
    const tl = (tilt * Math.PI) / 180;
    const ex = Math.sin(tl) * Math.cos(a) * len,
      ey = Math.sin(tl) * Math.sin(a) * len,
      ez = 15 + Math.cos(tl) * len;
    stems.push(
      tube(
        t,
        [
          [0, 0, 15],
          [ex * 0.5, ey * 0.5, 15 + (ez - 15) * 0.5],
        ],
        0.8,
        8,
      ),
    );
    leaves.push(
      t.mv(t.rot(t.rot(t.sc(t.sph(1, 0, 0, 0, 16), 3.2, 1.4, len * 0.33), tilt, 0, 0), 0, 0, az + 90), ex * 0.7, ey * 0.7, 15 + (ez - 15) * 0.7),
    );
  }
  return [
    { c: 'terracota', m: pot },
    { c: 'cafe', m: soil },
    { c: 'verde', m: t.U(...stems, ...leaves) },
  ];
}

function dog(g: G): ObjLayer[] {
  const t = h3(g);
  const body = t.hull(t.sph(7, 0, 2, 11, 24), t.sph(6, 0, 3, 5, 24));
  const neck = t.hull(t.sph(4.5, 0, 0, 16, 16), t.sph(4, 0, -2, 21, 16));
  const head = t.sph(6.5, 0, -2, 25, 32);
  const snout = t.mv(t.sc(t.sph(1, 0, 0, 0, 24), 3.6, 3.6, 3), 0, -7.5, 23);
  const legs = [-3.4, 3.4].map((x) => t.U(t.cyl(10, 1.9, 1.9, x, -4, 3, 16), t.mv(t.sc(t.sph(1, 0, 0, 0, 12), 2.2, 3, 1.4), x, -5, 3.6)));
  const ears = [-1, 1].map((s) => t.mv(t.rot(t.sc(t.sph(1, 0, 0, 0, 16), 2, 1.6, 5), 0, s * 18, 0), s * 6.2, -1, 25));
  const tail = tube(
    t,
    [
      [0, 8.5, 6],
      [0, 11, 10],
      [0, 11.5, 14],
    ],
    1.2,
    10,
  );
  const nose = t.sph(1.4, 0, -10.6, 24, 12);
  const eyes = t.U(t.sph(1, -2.5, -7.6, 27.5, 10), t.sph(1, 2.5, -7.6, 27.5, 10));
  const collar = t.I(t.sc(neck, 1.12, 1.12, 1), t.box(-10, -10, 17, 10, 10, 18.6));
  return [
    { c: 'madera', m: t.U(t.rbox(0, 1, 0, 20, 22, 3, 4), body, neck, head, snout, ...legs, tail) },
    { c: 'cafe', m: t.U(...ears) },
    { c: 'negro', m: t.U(nose, eyes) },
    { c: 'rojo', m: collar },
  ];
}

function cat(g: G): ObjLayer[] {
  const t = h3(g);
  const body = t.hull(t.sph(6.5, 0, 2, 10, 24), t.sph(5.5, 0, 2.5, 4.5, 24), t.sph(4, 0, 0, 16, 20));
  const head = t.mv(t.sc(t.sph(1, 0, 0, 0, 32), 6.2, 5.6, 5.2), 0, -1, 22);
  const ears = [-1, 1].map((s) => t.mv(t.rot(t.cyl(5, 2.6, 0.3, 0, 0, 0, 12), 0, s * 18, 0), s * 3.6, -1, 25.5));
  const legs = [-2.6, 2.6].map((x) => t.cyl(9, 1.7, 1.7, x, -3.5, 3, 14));
  const tail = tube(
    t,
    [
      [3, 7.5, 4],
      [8, 4, 4],
      [9, -3, 4.5],
      [6, -7, 5],
    ],
    1.4,
    12,
  );
  const eyes = t.U(t.sph(1.1, -2.2, -5.9, 23, 10), t.sph(1.1, 2.2, -5.9, 23, 10));
  const nose = t.sph(0.8, 0, -6.2, 21, 10);
  return [
    { c: 'naranja', m: t.U(t.rbox(0, 0, 0, 22, 18, 3, 4), body, head, ...ears, ...legs, tail) },
    { c: 'verde', m: eyes },
    { c: 'rosa', m: nose },
  ];
}

function chefHat(g: G): ObjLayer[] {
  const t = h3(g);
  const band = t.cyl(9, 8.5, 8.5, 0, 0, 0, 48);
  const puffs: Manifold[] = [t.sph(7, 0, 0, 19, 32)];
  for (let i = 0; i < 6; i++) {
    const a = (i * 2 * Math.PI) / 6;
    puffs.push(t.sph(5.6, 6.2 * Math.cos(a), 6.2 * Math.sin(a), 15.5, 24));
  }
  const top = t.U(t.hull(t.cyl(1, 8.5, 8.5, 0, 0, 8.5, 48), t.cyl(1, 10, 10, 0, 0, 12, 48)), ...puffs);
  const pleats: Manifold[] = [];
  for (let i = 0; i < 12; i++) {
    const a = (i * 2 * Math.PI) / 12;
    pleats.push(t.cyl(6.5, 0.7, 0.7, 8.6 * Math.cos(a), 8.6 * Math.sin(a), 1.5, 8));
  }
  return [
    { c: 'blanco', m: t.U(band, top) },
    { c: 'gris', m: t.U(...pleats) },
  ];
}

function cookPot(g: G): ObjLayer[] {
  const t = h3(g);
  const pot = t.U(t.cyl(13, 10, 10, 0, 0, 0, 48), t.cyl(1.2, 10.8, 10.8, 0, 0, 12, 48));
  const handles = t.U(t.rbox(-12, 0, 8.5, 4, 3, 2, 1), t.rbox(12, 0, 8.5, 4, 3, 2, 1));
  const lid = t.U(t.cyl(3, 10.6, 7, 0, 0, 13.2, 48), t.cyl(2.5, 2, 2.6, 0, 0, 16.2, 20));
  const steam = [-5, 0, 5].map((x, i) => {
    const pts: [number, number, number][] = [];
    for (let j = 0; j <= 8; j++) pts.push([x + Math.sin(j * 0.9 + i) * 1.6, 0, 18 + j * 2.6]);
    return tube(t, pts, 1, 10);
  });
  return [
    { c: 'plata', m: t.U(pot, lid) },
    { c: 'negro', m: t.U(handles, t.cyl(2.5, 2, 2.6, 0, 0, 16.2, 20)) },
    { c: 'blanco', m: t.U(...steam) },
  ];
}

function whisk(g: G): ObjLayer[] {
  const t = h3(g);
  const handle = t.U(t.cyl(16, 3, 2.4, 0, 0, 3, 24), t.cyl(2, 2.6, 2.6, 0, 0, 19, 24));
  const loops: Manifold[] = [];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    const pts: [number, number, number][] = [];
    for (let j = 0; j <= 16; j++) {
      const u = (j / 16) * Math.PI;
      // Angosto junto al mango y ancho arriba, para que los alambres no queden acostados al imprimir.
      const r = 11 * Math.sin(u) * (u / Math.PI) ** 0.6;
      const z = 21 + 30 * (u / Math.PI);
      pts.push([r * Math.cos(a), r * Math.sin(a), z]);
    }
    const back = pts.map(([x, y, z]) => [-x, -y, z] as [number, number, number]).reverse();
    loops.push(tube(t, [...pts, ...back.slice(1)], 0.75, 8));
  }
  return [
    { c: 'negro', m: t.U(t.rbox(0, 0, 0, 14, 14, 3, 4), handle) },
    { c: 'plata', m: t.U(...loops) },
  ];
}

function dslr(g: G): ObjLayer[] {
  const t = h3(g);
  const k = g.k;
  const body = t.rbox(0, 1, 3, 26, 10, 15, 2.5);
  const prism = t.hull(t.box(-5, -2.5, 17.9, 5, 4.5, 18), t.box(-3, -1.5, 22, 3, 3.5, 23));
  const grip = t.rbox(10.5, -1.2, 3, 5, 7, 15, 2);
  const lens = t.U(cylY(t, 9, 6.5, 0, -3.9, 9.6, 40), cylY(t, 2, 7, 0, -9, 9.6, 40));
  const ring = cylY(t, 2.4, 6.8, 0, -6, 9.6, 40);
  const glass = cylY(t, 0.6, 5, 0, -12.9, 9.6, 40);
  const btn = t.cyl(1.4, 1.6, 1.6, 9.5, 1, 18, 16);
  const flash = t.front(k.rect(-2.5, 19.5, 5, 2.2), -2.4, 0.4);
  return [
    { c: 'gris', m: t.rbox(0, -2, 0, 28, 24, 3, 3) },
    { c: 'negro', m: t.U(body, prism, grip, lens) },
    { c: 'plata', m: t.U(ring, btn, flash) },
    { c: 'azulMarino', m: glass },
  ];
}

function tripod(g: G): ObjLayer[] {
  const t = h3(g);
  const legs: Manifold[] = [];
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3 + Math.PI / 2;
    legs.push(
      tube(
        t,
        [
          [0, 0, 38],
          [11 * Math.cos(a), 11 * Math.sin(a), 3.6],
        ],
        1.1,
        10,
      ),
    );
  }
  const col = t.U(t.cyl(10, 1.5, 1.5, 0, 0, 30, 12), t.cyl(2, 3, 3, 0, 0, 38, 16));
  const cam = t.rbox(0, 0, 40, 14, 7, 9, 1.5);
  const lens = cylY(t, 5, 3.2, 0, -3.4, 44.5, 24);
  const glass = cylY(t, 0.5, 2.4, 0, -8.3, 44.5, 24);
  return [
    { c: 'gris', m: t.cyl(3, 13.5, 13.5, 0, 0, 0, 48) },
    { c: 'negro', m: t.U(...legs, col, cam, lens) },
    { c: 'celeste', m: glass },
  ];
}

function filmRoll(g: G): ObjLayer[] {
  const t = h3(g);
  const can = t.U(t.cyl(15, 6.5, 6.5, -6, 3, 3, 40), t.cyl(2, 4, 4, -6, 3, 18, 24));
  const caps = t.U(t.cyl(1.2, 6.9, 6.9, -6, 3, 3, 40), t.cyl(1.2, 6.9, 6.9, -6, 3, 16.8, 40));
  const segs: Manifold[] = [];
  const holes: Manifold[] = [];
  let prev: Manifold | null = null;
  for (let i = 0; i <= 14; i++) {
    const a = -Math.PI / 2 + i * 0.16;
    const x = -6 + Math.cos(a) * (6.5 + i * 0.75) + i * 0.6;
    const y = 3 + Math.sin(a) * (6.5 + i * 0.75);
    const cur = t.box(x - 0.6, y - 0.6, 3, x + 0.6, y + 0.6, 15);
    if (prev) segs.push(t.hull(prev, cur));
    if (i % 2 === 0 && i > 1) {
      holes.push(t.box(x - 1, y - 1, 3.8, x + 1, y + 1, 5));
      holes.push(t.box(x - 1, y - 1, 13, x + 1, y + 1, 14.2));
    }
    prev = cur;
  }
  return [
    { c: 'gris', m: t.rbox(0, 0, 0, 26, 22, 3, 4) },
    { c: 'negro', m: can },
    { c: 'plata', m: caps },
    { c: 'cafe', m: t.D(t.U(...segs), ...holes) },
  ];
}

export type FlatObj = { outline: CrossSection; layers: { c: ColorKey; cs: CrossSection; z?: number; h?: number }[]; body: ColorKey };

export function flatObject(id: string, k: Kit, keep: G['keep'], size: number): FlatObj {
  const s = size;
  const fit = (cs: CrossSection, cx: number, cy: number, wd: number, ht: number) => {
    const b = cs.bounds();
    const sc = Math.min(wd / (b.max[0] - b.min[0]), ht / (b.max[1] - b.min[1]));
    return keep(keep(keep(cs.translate([-(b.min[0] + b.max[0]) / 2, -(b.min[1] + b.max[1]) / 2])).scale(sc)).translate([cx, cy]));
  };
  const foot = k.rrect(-s * 0.24, 0, s * 0.48, s * 0.2, s * 0.05);
  if (id === 'engrane') {
    const R = s / 2;
    const teeth: CrossSection[] = [];
    const n = 10;
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n;
      const c = Math.cos(a),
        si = Math.sin(a);
      const pt = (u: number, v: number): [number, number] => [u * c - v * si, R + u * si + v * c];
      teeth.push(k.poly([pt(R * 0.7, -R * 0.17), pt(R, -R * 0.12), pt(R, R * 0.12), pt(R * 0.7, R * 0.17)]));
    }
    const gear = k.sub(k.union(k.circle(0, R, R * 0.78), ...teeth), k.circle(0, R, R * 0.2));
    const outline = k.union(gear, foot);
    const hub = k.sub(k.circle(0, R, R * 0.46), k.circle(0, R, R * 0.2));
    const bolts: CrossSection[] = [];
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + (i * Math.PI) / 2;
      bolts.push(k.circle(R * 0.6 * Math.cos(a), R + R * 0.6 * Math.sin(a), R * 0.07));
    }
    return {
      outline,
      body: 'gris',
      layers: [
        { c: 'amarillo', cs: hub },
        { c: 'plata', cs: k.union(...bolts) },
      ],
    };
  }
  if (id === 'balanza') {
    const icon = fit(keep(PRO_ICONS.balanza(k).mirror([0, 1])), 0, s * 0.5, s * 0.9, s * 0.9);
    const b = icon.bounds();
    const sil = keep(keep(keep(icon.offset(s * 0.06, 'Round')).offset(-s * 0.02, 'Round')).translate([0, -b.min[1] + s * 0.05]));
    const top = keep(icon.translate([0, -b.min[1] + s * 0.05]));
    // Relleno de los huecos entre platos y brazos para que sea una sola pieza fuerte.
    const outline = k.union(keep(sil.hull()), foot);
    return { outline, body: 'azulMarino', layers: [{ c: 'dorado', cs: top }] };
  }
  // corazón (default)
  const heart = fit(keep(PRO_ICONS.corazon(k).mirror([0, 1])), 0, s * 0.52, s, s * 0.9);
  const b = heart.bounds();
  const hs = keep(heart.translate([0, -b.min[1] + s * 0.02]));
  const outline = k.union(hs, foot);
  const inner = keep(hs.offset(-s * 0.08, 'Round'));
  const hb = hs.bounds();
  const shine = k.ellipse(hb.min[0] + (hb.max[0] - hb.min[0]) * 0.27, hb.min[1] + (hb.max[1] - hb.min[1]) * 0.72, s * 0.09, s * 0.05, 35);
  return {
    outline,
    body: 'rojo',
    layers: [
      { c: 'rosa', cs: inner },
      { c: 'blanco', cs: shine, z: 0.8 },
    ],
  };
}

export const OBJECTS: ObjectDef[] = [
  { id: 'libros-manzana', label: 'Libros con manzana', type: 'peg', build: (g) => books(g, ['azul', 'rojo', 'amarillo'], 'blanco', true) },
  { id: 'lapicero', label: 'Lapicero con lápices', type: 'peg', build: pencilCup },
  { id: 'botiquin', label: 'Botiquín', type: 'peg', build: firstAid },
  { id: 'frasco', label: 'Frasco de medicina', type: 'peg', build: pillBottle },
  { id: 'muela', label: 'Muela feliz', type: 'peg', build: molar },
  { id: 'cepillos', label: 'Vaso con cepillos', type: 'peg', build: toothbrushCup },
  { id: 'casco', label: 'Casco de obra', type: 'peg', build: hardHat },
  { id: 'engrane', label: 'Engrane', type: 'slot', build: () => [] },
  { id: 'casita', label: 'Casita con árbol', type: 'peg', build: house },
  { id: 'libros-ley', label: 'Libros de leyes', type: 'peg', build: (g) => books(g, ['azulMarino', 'rojo', 'verdeOscuro', 'cafe'], 'dorado', false) },
  { id: 'balanza', label: 'Balanza de justicia', type: 'slot', build: () => [] },
  { id: 'calculadora', label: 'Calculadora', type: 'peg', build: calculator },
  { id: 'dinero', label: 'Bolsa de dinero', type: 'peg', build: moneyBag },
  { id: 'cactus', label: 'Cactus feliz', type: 'peg', build: cactus },
  { id: 'corazon', label: 'Corazón', type: 'slot', build: () => [] },
  { id: 'plato', label: 'Plato de croquetas', type: 'peg', build: dogBowl },
  { id: 'cupcake', label: 'Cupcake', type: 'peg', build: cupcake },
  { id: 'sarten', label: 'Sartén con huevito', type: 'peg', build: fryingPan },
  { id: 'camara', label: 'Cámara', type: 'peg', printTiltX: -90, build: camera },
  { id: 'lente', label: 'Lente', type: 'peg', build: lens },
  { id: 'regalos', label: 'Regalos', type: 'peg', build: gifts },
  { id: 'bolsa', label: 'Bolsa de compras', type: 'peg', build: shoppingBag },
  { id: 'torre-prisma', label: 'Rascacielos torcido', type: 'peg', build: towerTwist },
  { id: 'torre-diagrid', label: 'Rascacielos con diagonales', type: 'peg', build: towerDiagrid },
  { id: 'torre-escalonada', label: 'Rascacielos escalonado', type: 'peg', build: towerSteps },
  { id: 'estetoscopio', label: 'Estetoscopio', type: 'peg', build: stethoscope },
  { id: 'caduceo', label: 'Caduceo (símbolo de medicina)', type: 'peg', build: caduceus },
  { id: 'corazon3d', label: 'Corazón 3D', type: 'peg', build: heart3d },
  { id: 'hospital', label: 'Edificio de hospital', type: 'peg', build: hospital },
  { id: 'cruz-latido', label: 'Cruz con latido', type: 'peg', build: crossPulse },
  { id: 'ambulancia', label: 'Ambulancia', type: 'peg', build: ambulance },
  { id: 'muela-grande', label: 'Muela grande', type: 'peg', build: bigTooth },
  { id: 'instrumentos', label: 'Instrumentos dentales', type: 'peg', build: dentalTools },
  { id: 'pasta', label: 'Pasta de dientes', type: 'peg', build: toothpaste },
  { id: 'libros-birrete', label: 'Libros con birrete', type: 'peg', build: booksCap },
  { id: 'manzana', label: 'Manzana grande', type: 'peg', build: bigApple },
  { id: 'lapiz', label: 'Lápiz gigante', type: 'peg', build: bigPencil },
  { id: 'engranes', label: 'Engranes', type: 'peg', build: gearsStand },
  { id: 'torre', label: 'Torre de celosía', type: 'peg', build: latticeTower },
  { id: 'calibrador', label: 'Calibrador (vernier)', type: 'peg', build: caliper },
  { id: 'maniqui', label: 'Maniquí', type: 'peg', build: dressForm },
  { id: 'gancho', label: 'Gancho de ropa', type: 'peg', build: hanger },
  { id: 'bolso', label: 'Bolso', type: 'peg', build: handbag },
  { id: 'balanza3d', label: 'Balanza de la justicia', type: 'peg', build: scale3d },
  { id: 'mazo', label: 'Mazo de juez', type: 'peg', build: gavel },
  { id: 'columna', label: 'Columna griega', type: 'peg', build: column },
  { id: 'grafica3d', label: 'Gráfica que sube', type: 'peg', build: barChart },
  { id: 'monedas', label: 'Monedas', type: 'peg', build: coins },
  { id: 'alcancia', label: 'Alcancía de cochinito', type: 'peg', build: piggy },
  { id: 'cerebro', label: 'Cerebro', type: 'peg', build: brain },
  { id: 'divan', label: 'Diván', type: 'peg', build: couch },
  { id: 'planta', label: 'Planta en maceta', type: 'peg', build: pottedPlant },
  { id: 'perro', label: 'Perrito', type: 'peg', build: dog },
  { id: 'gato', label: 'Gatito', type: 'peg', build: cat },
  { id: 'gorro-chef', label: 'Gorro de chef', type: 'peg', build: chefHat },
  { id: 'olla', label: 'Olla con vapor', type: 'peg', build: cookPot },
  { id: 'batidor', label: 'Batidor', type: 'peg', build: whisk },
  { id: 'reflex', label: 'Cámara réflex', type: 'peg', build: dslr },
  { id: 'tripie', label: 'Tripié con cámara', type: 'peg', build: tripod },
  { id: 'rollo', label: 'Rollo de película', type: 'peg', build: filmRoll },
  { id: 'porta-celular', label: 'Porta celular', type: 'phone', build: () => [] },
];

export const OBJECT_LABELS: Record<string, string> = Object.fromEntries([...OBJECTS.map((o) => [o.id, o.label]), ['ninguno', 'Sin objeto']]);
