// Genera los modelos de la biblioteca (diseños propios de Paquito life 3D) con manifold-3d.
// Uso: node scripts/biblioteca-modelos.mjs public/biblioteca [ids separados por coma]
// Guarda en <carpeta>/<id>/ los STL de cada pieza y el 3MF; avisa si alguna cara tiene más de 45° de voladizo.
import Module from 'manifold-3d';
import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';

const OUT = process.argv[2];
const w = await Module();
w.setup();
const { Manifold: M, CrossSection: CS } = w;

const TAU = Math.PI * 2;
const box = (x0, y0, z0, x1, y1, z1) => M.cube([x1 - x0, y1 - y0, z1 - z0]).translate([x0, y0, z0]);
const ring = (n, f) => Array.from({ length: n }, (_, i) => f((i / n) * TAU, i));
const circ = (r, n = 128) => CS.circle(r, n);
const rrect = (x0, y0, wd, ht, r) =>
  CS.square([wd - 2 * r, ht - 2 * r])
    .translate([x0 + r, y0 + r])
    .offset(r, 'Round', 2, 64);
const U = (...a) => M.union(a.filter(Boolean));

/** Extrusión con giro y escala lineales, evaluada entre z0 y z1 (la forma base está definida en z = 0, termina en H). */
function twisted(pts, z0, z1, H, twist, scale, divsPerMm = 0.45) {
  const s = (z) => 1 + (scale - 1) * (z / H);
  const cs = new CS([pts]).rotate((twist * z0) / H).scale(s(z0));
  const n = Math.max(1, Math.round((z1 - z0) * divsPerMm));
  return cs.extrude(z1 - z0, n, (twist * (z1 - z0)) / H, s(z1) / s(z0)).translate([0, 0, z0]);
}
const offPts = (pts, d, join = 'Round') => {
  const p = new CS([pts]).offset(d, join, 2, 128).toPolygons();
  return p.sort((a, b) => b.length - a.length)[0];
};
const wavy = (R, A, lobes, n = 240) => ring(n, (t) => [(R + A * Math.cos(lobes * t)) * Math.cos(t), (R + A * Math.cos(lobes * t)) * Math.sin(t)]);

// ───────── Macetas ─────────
function saucer(Rin, rib = true) {
  const R = Rin + 2.2;
  let m = circ(R)
    .extrude(11)
    .subtract(circ(Rin).extrude(20).translate([0, 0, 2.4]));
  // Borde redondeado arriba (chaflán pequeño) y costillas para que el agua escurra.
  if (rib) for (let i = 0; i < 3; i++) m = m.add(box(-Rin + 6, -1.2, 2.3, Rin - 6, 1.2, 4).rotate([0, 0, i * 60]));
  return m;
}

function macetaOndas() {
  const H = 95,
    tw = 55,
    sc = 1.3,
    wall = 2.2,
    bt = 3;
  const out = wavy(42, 3.5, 9);
  const inn = offPts(out, -wall);
  const pot = twisted(out, 0, H, H, tw, sc)
    .subtract(twisted(inn, bt, H + 6, H, tw, sc))
    .subtract(M.cylinder(10, 4, 4, 48).translate([0, 0, -2]));
  return {
    parts: [
      { name: 'maceta', m: pot },
      { name: 'plato', m: saucer(42 + 3.5 + 4) },
    ],
  };
}

function macetaFacetas() {
  const H = 92,
    wall = 2.4,
    bt = 3,
    n = 7;
  const step = 360 / n / 2;
  const hept = (r) => ring(n, (t) => [r * Math.cos(t), r * Math.sin(t)]);
  // Dos bandas que giran en sentido contrario: caras triangulares (estilo low-poly).
  const band = (r, z0, z1) => {
    const lo = new CS([hept(r)]).extrude(H / 2, 1, step, 1.18);
    const upH = z1 - H / 2;
    const k = upH / (H / 2);
    const hi = new CS([hept(r)])
      .rotate(step)
      .scale(1.18)
      .extrude(upH, 1, -step * k, 1 + (1.12 - 1) * k)
      .translate([0, 0, H / 2]);
    return U(lo, hi).intersect(box(-200, -200, z0, 200, 200, 500));
  };
  const outer = band(48, 0, H);
  // Hueco: misma forma, más chica (pared ≈ 2.4 mm).
  const inner = band(48 - wall / Math.cos(Math.PI / n), bt, H + 6);
  const pot = outer.subtract(inner).subtract(M.cylinder(10, 4, 4, 48).translate([0, 0, -2]));
  const bb = outer.boundingBox();
  return {
    parts: [
      { name: 'maceta', m: pot },
      { name: 'plato', m: saucer(48 + 4) },
    ],
    note: bb,
  };
}

// ───────── Lámparas (para vela LED de 38 mm) ─────────
function lampBase(rIn, rOut) {
  // Base con hueco para vela LED (Ø 38–39 mm) y aro donde entra la pantalla.
  const h = 12;
  let b = circ(rOut)
    .extrude(h - 2)
    .add(
      circ(rOut)
        .extrude(2, 1, 0, (rOut - 2) / rOut)
        .translate([0, 0, h - 2]),
    );
  b = b.add(
    circ(rIn - 0.4)
      .extrude(5)
      .subtract(circ(rIn - 2.6).extrude(6))
      .translate([0, 0, h - 0.01]),
  );
  b = b.subtract(circ(20.2).extrude(20).translate([0, 0, 3]));
  // Muesca para sacar la vela con el dedo.
  b = b.subtract(M.cylinder(20, 7, 7, 32).translate([20, 0, 6]));
  return b;
}

function lamparaEspiral() {
  const H = 150,
    tw = 100,
    sc = 0.78,
    wall = 1.2;
  const out = wavy(47, 3, 14);
  const inn = offPts(out, -wall);
  const shade = twisted(out, 0, H, H, tw, sc).subtract(twisted(inn, -5, H + 5, H, tw, sc));
  return {
    parts: [
      { name: 'pantalla', m: shade },
      { name: 'base', m: lampBase(47 - 3 - wall, 54) },
    ],
  };
}

function lamparaRombos() {
  const R = 48,
    H = 140,
    wall = 2;
  let shade = M.cylinder(H, R, R, 160).subtract(M.cylinder(H + 10, R - wall, R - wall, 160).translate([0, 0, -5]));
  // Rombos altos (techo a 60°): se imprimen sin soportes.
  const dia = new CS([
    [0, -8.5],
    [4.6, 0],
    [0, 8.5],
    [-4.6, 0],
  ])
    .extrude(10, 1, 0, 1, true)
    .rotate([90, 0, 0]);
  const cuts = [];
  const cols = 16;
  for (let r = 0, z = 20; z < H - 16; r++, z += 11) {
    for (let c = 0; c < cols; c++) {
      const a = ((c + (r % 2) * 0.5) / cols) * 360;
      cuts.push(dia.translate([0, -R + wall / 2, z]).rotate([0, 0, a]));
    }
  }
  shade = shade.subtract(M.union(cuts));
  return {
    parts: [
      { name: 'pantalla', m: shade },
      { name: 'base', m: lampBase(R - wall, R + 6) },
    ],
  };
}

// ───────── Organizadores ─────────
function organizadorPanal() {
  const ai = 16,
    wall = 2,
    bt = 2.4;
  const hex = (ap) => CS.circle(ap / Math.cos(Math.PI / 6), 6);
  const d = 2 * ai + wall;
  const cells = [[0, 0, 100]];
  const hs = [82, 64, 92, 56, 74, 88];
  for (let i = 0; i < 6; i++) {
    const a = ((30 + 60 * i) * Math.PI) / 180;
    cells.push([d * Math.cos(a), d * Math.sin(a), hs[i]]);
  }
  const outer = M.union(
    cells.map(([x, y, h]) =>
      hex(ai + wall)
        .extrude(h)
        .translate([x, y, 0]),
    ),
  );
  const inner = M.union(
    cells.map(([x, y, h]) =>
      hex(ai)
        .extrude(h + 5)
        .translate([x, y, bt]),
    ),
  );
  return { parts: [{ name: 'organizador', m: outer.subtract(inner) }] };
}

function organizadorEscalonado() {
  const W = 200,
    D = 100;
  let m = U(rrect(-W / 2, 0, W, D, 10).extrude(30), rrect(-W / 2, 50, W, 50, 10).extrude(82), rrect(-W / 2, 40, W, 60, 10).extrude(30));
  const cuts = [];
  // Atrás: 3 compartimentos para plumas, tijeras, reglas.
  for (const x of [-64, 0, 64])
    cuts.push(
      rrect(x - 28, 57, 56, 36, 6)
        .extrude(100)
        .translate([0, 0, 3]),
    );
  // Enfrente: charola de fondo redondo para clips y USB.
  const sph = (x, y, z) => M.sphere(11, 48).translate([x, y, z]);
  const tray = M.hull([
    sph(-86, 17, 14),
    sph(12, 17, 14),
    sph(-86, 33, 14),
    sph(12, 33, 14),
    sph(-86, 17, 60),
    sph(12, 17, 60),
    sph(-86, 33, 60),
    sph(12, 33, 60),
  ]);
  cuts.push(tray);
  // Enfrente derecha: ranura para tarjetas / celular parado de lado y 2 vasitos.
  cuts.push(M.cylinder(40, 13, 13, 64).translate([50, 25, 6]), M.cylinder(40, 13, 13, 64).translate([82, 25, 6]));
  return { parts: [{ name: 'organizador', m: m.subtract(M.union(cuts)) }] };
}

// ───────── Soportes de celular ─────────
/** Perfil (u = fondo, v = alto) extruido a lo ancho (x); queda parado como se imprime. */
const profile3d = (cs, width) =>
  cs
    .extrude(width)
    .rotate([90, 0, 0])
    .rotate([0, 0, 90])
    .translate([-width / 2, 0, 0]);
const smooth = (cs, r) =>
  cs
    .offset(r, 'Round', 2, 48)
    .offset(-2 * r, 'Round', 2, 48)
    .offset(r, 'Round', 2, 48);

function soporteOla() {
  const W = 80;
  const a = (65 * Math.PI) / 180,
    L = 112,
    gap = 14,
    t = 7,
    D = 100;
  const p0 = [10 + gap, 8];
  const top = [p0[0] + L * Math.cos(a), p0[1] + L * Math.sin(a)];
  // Pata trasera en curva de ola (bezier) desde arriba hasta el final de la base.
  const bez = (P0, P1, P2, P3, n = 40) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const u = i / n,
        k = 1 - u;
      return [0, 1].map((j) => k * k * k * P0[j] + 3 * k * k * u * P1[j] + 3 * k * u * u * P2[j] + u * u * u * P3[j]);
    });
  const curve = bez([top[0] + t, top[1]], [top[0] + 14, top[1] - 42], [D - 22, 46], [D, 9]);
  const outer = new CS([[[0, 0], [D, 0], ...curve.reverse(), [top[0] - 1, top[1] + 1], [p0[0], 9], [10, 9], [10, 24], [0, 24]]]);
  // Ventana: el hueco entre el respaldo, la ola y la base, con 7 mm de pared.
  const inside = new CS([
    [[p0[0], 9], [top[0], top[1]], ...bez([top[0] + t, top[1]], [top[0] + 14, top[1] - 42], [D - 22, 46], [D, 9]), [D, 9]].reverse(),
  ]);
  const win = inside.offset(-t, 'Round', 2, 64);
  let prof = smooth(outer, 2.5)
    .add(CS.square([D, 4]))
    .subtract(win);
  let m = profile3d(prof, W);
  // Pasacables al centro: ranura en el tope de enfrente y en el piso donde se apoya el teléfono.
  m = m.subtract(box(-7, -1, 4, 7, p0[0] + 0.01, 40));
  return { parts: [{ name: 'soporte', m }] };
}

function soporteCubo() {
  const W = 90;
  const a = (70 * Math.PI) / 180;
  // Bloque con un frente bajo y una ranura inclinada.
  let prof = smooth(
    new CS([
      [
        [0, 0],
        [70, 0],
        [70, 62],
        [42, 62],
        [30, 24],
        [0, 24],
      ],
    ]),
    3,
  ).add(CS.square([70, 4]));
  const gap = 13.5,
    y0 = 14,
    zf = 9;
  const dirU = Math.cos(a),
    dirV = Math.sin(a);
  const slot = new CS([
    [
      [y0, zf],
      [y0 + gap / dirV, zf],
      [y0 + gap / dirV + 90 * dirU, zf + 90 * dirV],
      [y0 + 90 * dirU, zf + 90 * dirV],
    ],
  ]);
  prof = prof.subtract(slot);
  let m = profile3d(prof, W);
  // Salida del cable enfrente, al centro.
  m = m.subtract(
    rrect(-7, -20, 14, 60, 3)
      .extrude(60)
      .translate([0, 0, zf])
      .intersect(box(-10, -1, zf, 10, y0 + gap / dirV - 1, 60)),
  );
  m = m.subtract(box(-7, -1, zf, 7, y0 + 3, 60));
  return { parts: [{ name: 'soporte', m }] };
}

// ───────── Salida ─────────
function stl(m, name) {
  const mesh = m.getMesh();
  const nt = mesh.numTri;
  const buf = new ArrayBuffer(84 + nt * 50);
  const dv = new DataView(buf);
  const head = `Paquito life 3D - ${name}`.slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i));
  dv.setUint32(80, nt, true);
  const P = mesh.vertProperties,
    S = mesh.numProp,
    T = mesh.triVerts;
  let o = 84;
  for (let i = 0; i < nt; i++) {
    const v = [0, 1, 2].map((k) => [P[T[3 * i + k] * S], P[T[3 * i + k] * S + 1], P[T[3 * i + k] * S + 2]]);
    const e1 = v[1].map((x, j) => x - v[0][j]),
      e2 = v[2].map((x, j) => x - v[0][j]);
    let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const l = Math.hypot(...n) || 1;
    n = n.map((x) => x / l);
    for (const x of n) (dv.setFloat32(o, x, true), (o += 4));
    for (const p of v) for (const x of p) (dv.setFloat32(o, x, true), (o += 4));
    o += 2;
  }
  return new Uint8Array(buf);
}

function overhang(m) {
  // Área (mm²) de caras que miran hacia abajo más de 45° (sin contar las que tocan la cama).
  const mesh = m.getMesh();
  const P = mesh.vertProperties,
    S = mesh.numProp,
    T = mesh.triVerts;
  let bad = 0,
    worst = 0;
  for (let i = 0; i < mesh.numTri; i++) {
    const v = [0, 1, 2].map((k) => [P[T[3 * i + k] * S], P[T[3 * i + k] * S + 1], P[T[3 * i + k] * S + 2]]);
    const e1 = v[1].map((x, j) => x - v[0][j]),
      e2 = v[2].map((x, j) => x - v[0][j]);
    const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const A = Math.hypot(...n) / 2;
    if (A < 1e-9) continue;
    const nz = n[2] / (2 * A);
    const zmin = Math.min(v[0][2], v[1][2], v[2][2]);
    if (zmin < 0.05 && nz < -0.99) continue;
    if (nz < -Math.cos(Math.PI / 4)) {
      bad += A;
      worst = Math.max(worst, (Math.acos(-nz) * 180) / Math.PI);
    }
  }
  return { bad: Math.round(bad), ang: Math.round(90 - worst) };
}

function to3mf(parts) {
  const objs = [],
    items = [];
  let id = 1,
    x = 6;
  for (const p of parts) {
    const bb = p.m.boundingBox();
    const dx = x - bb.min[0],
      dy = 6 - bb.min[1],
      dz = -bb.min[2];
    const mesh = p.m.getMesh();
    const P = mesh.vertProperties,
      S = mesh.numProp,
      T = mesh.triVerts;
    const vs = [],
      ts = [];
    for (let i = 0; i < mesh.numVert; i++)
      vs.push(`<vertex x="${(P[i * S] + dx).toFixed(3)}" y="${(P[i * S + 1] + dy).toFixed(3)}" z="${(P[i * S + 2] + dz).toFixed(3)}"/>`);
    for (let i = 0; i < mesh.numTri; i++) ts.push(`<triangle v1="${T[3 * i]}" v2="${T[3 * i + 1]}" v3="${T[3 * i + 2]}"/>`);
    objs.push(
      `<object id="${id}" name="${p.name}" type="model"><mesh><vertices>${vs.join('')}</vertices><triangles>${ts.join('')}</triangles></mesh></object>`,
    );
    items.push(`<item objectid="${id}"/>`);
    id++;
    x += bb.max[0] - bb.min[0] + 10;
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Designer">Paquito life 3D</metadata><resources>${objs.join('')}</resources><build>${items.join('')}</build></model>`;
  return zipSync({
    '[Content_Types].xml': strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>',
    ),
    '_rels/.rels': strToU8(
      '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>',
    ),
    '3D/3dmodel.model': strToU8(model),
  });
}

const MODELS = {
  'maceta-ondas': macetaOndas,
  'maceta-facetas': macetaFacetas,
  'lampara-espiral': lamparaEspiral,
  'lampara-rombos': lamparaRombos,
  'organizador-panal': organizadorPanal,
  'organizador-escalonado': organizadorEscalonado,
  'soporte-ola': soporteOla,
  'soporte-cubo': soporteCubo,
};
const only = process.argv[3];
for (const [id, fn] of Object.entries(MODELS)) {
  if (only && !only.split(',').includes(id)) continue;
  const { parts } = fn();
  mkdirSync(`${OUT}/${id}`, { recursive: true });
  for (const p of parts) {
    const bb = p.m.boundingBox();
    const size = [0, 1, 2].map((a) => (bb.max[a] - bb.min[a]).toFixed(1)).join(' × ');
    const oh = overhang(p.m);
    const st = p.m.status();
    console.log(
      id,
      p.name,
      size,
      'mm',
      'vol',
      (p.m.volume() / 1000).toFixed(1),
      'cm3',
      'genus',
      p.m.genus(),
      'overhang>45°',
      oh.bad,
      'mm2',
      'status',
      st,
    );
    // Se guarda con la base en z = 0.
    const m0 = p.m.translate([0, 0, -bb.min[2]]);
    writeFileSync(`${OUT}/${id}/${id}-${p.name}.stl`, stl(m0, `${id} ${p.name}`));
  }
  writeFileSync(`${OUT}/${id}/${id}-paquitolife3d.3mf`, to3mf(parts));
}
