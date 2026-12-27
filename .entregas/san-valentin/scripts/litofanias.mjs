// Litofanías de San Valentín: "Corazón" (1 foto) y "Kiosko del amor" (4 fotos).
// Uso: node litofanias.mjs corazon datos-corazon.json salida
//      node litofanias.mjs kiosko  datos-kiosko.json  salida
// Las fotos se preparan con lito-fotos.py. Luz: vela LED de 38 mm (se mete por abajo de la base).
import { w, M, CS, stl, COL } from '../figuras-base.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';

const [, , KIND, IN, OUT = 'out-lito'] = process.argv;
mkdirSync(OUT, { recursive: true });
const D = JSON.parse(readFileSync(IN, 'utf8'));
const TMIN = 0.8, TMAX = 3.0; // grosor en claros / oscuros
const CL = 0.2; // holgura de encajes
const TEA_R = 20.4, TEA_H = 17; // hueco para vela LED 38 mm

// ── Placa de litofanía: acostada, cara plana abajo (z=0) y relieve hacia arriba (hacia quien la ve) ──
function lithoPlate(gray, nx, ny, W, H) {
  const V = [], T = [];
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) {
      const b = gray[j * nx + i];
      V.push((i / (nx - 1)) * W, H - (j / (ny - 1)) * H, TMIN + (1 - b) * (TMAX - TMIN));
    }
  const id = (i, j) => j * nx + i;
  for (let j = 0; j < ny - 1; j++)
    for (let i = 0; i < nx - 1; i++) T.push(id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j));
  const ring = [];
  for (let i = 0; i < nx; i++) ring.push(id(i, ny - 1));
  for (let j = ny - 2; j >= 0; j--) ring.push(id(nx - 1, j));
  for (let i = nx - 2; i >= 0; i--) ring.push(id(i, 0));
  for (let j = 1; j < ny - 1; j++) ring.push(id(0, j));
  const nb = V.length / 3;
  for (const k of ring) V.push(V[3 * k], V[3 * k + 1], 0);
  const L = ring.length;
  for (let a = 0; a < L; a++) {
    const b = (a + 1) % L;
    T.push(ring[a], nb + a, nb + b, ring[a], nb + b, ring[b]);
  }
  const c = V.length / 3;
  V.push(W / 2, H / 2, 0);
  for (let a = 0; a < L; a++) T.push(c, nb + ((a + 1) % L), nb + a);
  const m = new M(new w.Mesh({ numProp: 3, vertProperties: new Float32Array(V), triVerts: new Uint32Array(T) }));
  if (m.volume() <= 0) throw new Error('placa invertida');
  return m;
}
// Pasa de "acostada" (XY plano, Z grosor hacia el frente) a "de pie" (XZ plano, el frente mira a −Y)
const standUp = (m) => m.rotate([90, 0, 0]);

const parts = []; // { name, label, color, m (armado), print (orientación de impresión) }
function add(name, label, color, m, print) {
  parts.push({ name, label, color, m, print: print || m });
}

if (KIND === 'corazon') {
  // ── Contorno de corazón ──
  const pts = [];
  for (let k = 0; k < 360; k++) {
    const t = (2 * Math.PI * k) / 360;
    pts.push([16 * Math.sin(t) ** 3, 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)]);
  }
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const s = D.w / (Math.max(...xs) - Math.min(...xs));
  const ymin = Math.min(...ys) * s, ymax = Math.max(...ys) * s;
  pts.reverse();
  const heart = new CS([pts.map(([x, y]) => [x * s + D.w / 2, y * s - ymin])], 'Positive'); // x 0..W, y 0..alto
  const HH = ymax - ymin;
  // Corte plano abajo donde el corazón mide ~36 mm de ancho
  let yCut = 0;
  for (let y = 0; y < HH / 2; y += 0.25) {
    const b = heart.intersect(CS.square([D.w + 20, 0.25]).translate([-10, y])).bounds();
    if (b.max[0] - b.min[0] >= 36) { yCut = y; break; }
  }
  const cutBox = (m, extra = 0) => m.intersect(M.cube([400, 400, 400]).translate([-200, yCut - extra, -200]));
  // Placa con la foto (la imagen ocupa todo el rectángulo del corazón)
  let plate = lithoPlate(D.fotos[0], D.nx, D.ny, D.w, HH);
  const BORDER = 2.6;
  const ring = heart.subtract(heart.offset(-BORDER, 'Round'));
  plate = plate.intersect(heart.extrude(10)).add(ring.extrude(TMAX));
  plate = cutBox(plate);
  // Caja de luz detrás (acostada: Z negativo = hacia atrás)
  const DEP = 32;
  const outer = heart.offset(1.6, 'Round');
  let box = outer.extrude(DEP + TMAX + 0.4).translate([0, 0, -DEP]);
  box = box.subtract(heart.offset(-1.2, 'Round').extrude(DEP - 4).translate([0, 0, -DEP + 2])); // cámara de luz
  box = box.subtract(heart.offset(-BORDER + 0.4, 'Round').extrude(2.2).translate([0, 0, -2.1])); // ventana
  box = box.subtract(heart.offset(CL, 'Round').extrude(TMAX + 1).translate([0, 0, 0])); // asiento de la placa
  box = cutBox(box);
  // Agujero de abajo para que entre la luz de la vela
  // De pie: x = centro, y (profundidad) ≈ centro de la cámara
  const toStand = (m) => standUp(m).translate([-D.w / 2, 0, -yCut]);
  const plateS = toStand(plate), boxS = toStand(box);
  const bb = boxS.boundingBox();
  const cy = (bb.min[1] + bb.max[1]) / 2 + 1;
  // ── Base tipo monumento: 3 escalones ──
  const rr = (wx, wy, r) => CS.square([wx - 2 * r, wy - 2 * r], true).offset(r, 'Round');
  const BH = 26;
  let base = rr(140, 76, 8).extrude(8).translate([0, cy, 0])
    .add(rr(124, 64, 6).extrude(9).translate([0, cy, 8]))
    .add(rr(108, 54, 5).extrude(9).translate([0, cy, 17]));
  const lift = BH; // la caja se apoya arriba
  // Asiento para la caja (huella + holgura), 3 mm de profundidad
  const foot = boxS.slice(3.3).add(plateS.slice(3.3)).hull().offset(CL, 'Round');
  base = base.subtract(foot.extrude(3.2).translate([0, 0, BH - 3]));
  // Base hueca por dentro (paredes de 2.4 mm) para ahorrar material
  base = base.subtract(rr(140 - 4.8, 76 - 4.8, 6).extrude(6).translate([0, cy, -0.01])
    .add(rr(108 - 4.8, 54 - 4.8, 3).extrude(BH - 5.6).translate([0, cy, -0.01])));
  // Hueco para la vela, abierto por abajo, y paso de luz arriba
  base = base.subtract(M.cylinder(TEA_H, TEA_R, TEA_R, 96).translate([0, cy, -0.01]));
  base = base.subtract(M.cylinder(BH + 2, 11, 11, 64).translate([0, cy, 0]));
  // Corazoncitos calados al frente del escalón de en medio (decoración)
  const smallHeart = new CS([pts.map(([x, y]) => [x * 0.22, y * 0.22])], 'Positive');
  for (const x of [-44, 44]) {
    const h = smallHeart.extrude(2).rotate([90, 0, 0]).translate([x, cy - 32 + 1.2, 12.5]);
    base = base.subtract(h);
  }
  console.log('piezas base:', base.decompose().map((x) => x.volume().toFixed(1) + '@' + x.boundingBox().min.map((v) => v.toFixed(1))).join(' | '));
  add('base', 'Base', 'negro', base);
  add('caja', 'Caja de luz', 'blanco', boxS.translate([0, 0, lift - 3]), box); // se imprime acostada (espalda abajo)
  add('foto', 'Corazón con foto', 'blanco', plateS.translate([0, 0, lift - 3]), plateS); // se imprime de pie
} else {
  // ── Kiosko del amor: 4 columnas, 4 paredes con foto y techo ──
  const PW = D.w, PH = D.h; // 70 × 95
  const C = 37.5; // centro de columna
  const COL_R = 6.2;
  const SLOT_W = TMAX + 0.6, SLOT_D = 4.2;
  const PLAT = 14; // alto de la plataforma
  // Plataforma escalonada
  const sq = (a, r) => CS.square([a - 2 * r, a - 2 * r], true).offset(r, 'Round');
  let base = sq(120, 4).extrude(5).add(sq(110, 3).extrude(5).translate([0, 0, 5])).add(sq(100, 2).extrude(4).translate([0, 0, 10]));
  // Columnas con base y capitel
  const ZT = PLAT + PH + 0.5; // arriba de las columnas
  for (const sx of [-1, 1])
    for (const sy of [-1, 1]) {
      let col = M.cylinder(ZT - PLAT, COL_R, COL_R, 48).translate([sx * C, sy * C, PLAT]);
      col = col.add(M.cube([17, 17, 3], true).translate([sx * C, sy * C, PLAT + 1.5])); // basa
      col = col.add(M.cylinder(3, COL_R + 0.8, COL_R + 2.2, 48).translate([sx * C, sy * C, ZT - 3])); // capitel
      // Estrías decorativas
      for (let k = 0; k < 12; k++) {
        const a = (360 * k) / 12;
        col = col.subtract(M.cylinder(ZT - PLAT - 10, 0.8, 0.8, 12).translate([COL_R + 0.25, 0, PLAT + 5]).rotate([0, 0, a]).translate([sx * C, sy * C, 0]));
      }
      // Ranuras para las paredes (hacia el centro de cada lado)
      col = col.subtract(M.cube([SLOT_D * 2, SLOT_W, ZT - PLAT + 1], true).translate([sx * (C - COL_R), sy * C, (ZT + PLAT) / 2 + 0.5]));
      col = col.subtract(M.cube([SLOT_W, SLOT_D * 2, ZT - PLAT + 1], true).translate([sx * C, sy * (C - COL_R), (ZT + PLAT) / 2 + 0.5]));
      // Perno arriba para el techo
      col = col.add(M.cylinder(4, 2.4, 2.4, 32).translate([sx * C, sy * C, ZT]));
      base = base.add(col);
    }
  // Canal en el piso para asentar las paredes (1 mm)
  for (const r of [0, 90, 180, 270])
    base = base.subtract(M.cube([2 * (C - COL_R + SLOT_D) - 0.01, SLOT_W, 2], true).translate([0, -C, PLAT]).rotate([0, 0, r]));
  // Hueco para la vela (abierto por abajo) y paso de luz
  base = base.subtract(M.cylinder(TEA_H - 4, TEA_R, TEA_R, 96).translate([0, 0, -0.01]));
  base = base.subtract(M.cylinder(PLAT + 2, 13, 13, 64).translate([0, 0, -1]));
  add('base', 'Base con columnas', 'blanco', base);
  // Paredes: ancho entre fondos de ranura
  const PWX = 2 * (C - COL_R + SLOT_D) - 2 * CL * 2; // ≈ 70
  const names = ['frente', 'derecha', 'atras', 'izquierda'];
  D.fotos.forEach((g, i) => {
    let plate = lithoPlate(g, D.nx, D.ny, PWX, PH - 1);
    // marco de 2.4 mm a todo el grosor
    const frame = CS.square([PWX, PH - 1]).subtract(CS.square([PWX - 4.8, PH - 1 - 4.8]).translate([2.4, 2.4]));
    plate = plate.add(frame.extrude(TMAX));
    const st = standUp(plate).translate([-PWX / 2, 0, PLAT - 1]); // frente en y≈−TMAX..0
    // Colocar: centro del grosor sobre la línea de columnas, relieve hacia afuera
    const placed = st.translate([0, -C + TMAX / 2, 0]).rotate([0, 0, 90 * i]);
    add(`pared-${names[i]}`, `Pared ${names[i]}`, 'blanco', placed, st);
  });
  // Techo: losa + pirámide escalonada + corazón arriba
  let roof = sq(104, 3).extrude(5).translate([0, 0, ZT]);
  roof = roof.add(M.cylinder(14, 50, 6, 4).rotate([0, 0, 45]).translate([0, 0, ZT + 5]));
  roof = roof.add(sq(88, 2).extrude(3).translate([0, 0, ZT + 5]));
  // corazón de remate
  const hp = [];
  for (let k = 0; k < 180; k++) {
    const t = (2 * Math.PI * k) / 180;
    hp.push([(16 * Math.sin(t) ** 3) * 0.75, (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 0.75]);
  }
  const hcs = new CS([hp.reverse()], 'Positive');
  roof = roof.add(hcs.extrude(5, 1, 0).translate([0, 0, -2.5]).rotate([90, 0, 0]).translate([0, 0, ZT + 19 + 12.5]));
  roof = roof.add(M.cylinder(6, 2.5, 2.5, 24).translate([0, 0, ZT + 16]));
  // Agujeros para los pernos de las columnas
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) roof = roof.subtract(M.cylinder(4.6, 2.4 + CL, 2.4 + CL, 32).translate([sx * C, sy * C, ZT - 0.1]));
  // Ranuras bajo el techo para atrapar la parte de arriba de las paredes
  for (const r of [0, 90, 180, 270])
    roof = roof.subtract(M.cube([2 * (C - COL_R + SLOT_D), SLOT_W, 3], true).translate([0, -C, ZT]).rotate([0, 0, r]));
  add('techo', 'Techo con corazón', 'rojo', roof);
}

// ── Revisión de choques (armado) ──
let clash = [];
for (let i = 0; i < parts.length; i++)
  for (let j = i + 1; j < parts.length; j++) {
    const v = parts[i].m.intersect(parts[j].m).volume();
    if (v > 0.05) clash.push(`${parts[i].name}×${parts[j].name}=${v.toFixed(2)}`);
  }
console.log('choques:', clash.length ? clash.join(' ') : 'ninguno');
const all = M.union(parts.map((p) => p.m));
const bb = all.boundingBox();
console.log('tamaño armado', [0, 1, 2].map((a) => (bb.max[a] - bb.min[a]).toFixed(1)).join(' × '), 'mm');
mkdirSync(`${OUT}/armado`, { recursive: true });
for (const p of parts) {
  writeFileSync(`${OUT}/armado/${p.name}.stl`, stl(p.m, p.name));
  // pieza para imprimir apoyada en z=0
  const pb = p.print.boundingBox();
  p.pm = p.print.translate([0, 0, -pb.min[2]]);
  writeFileSync(`${OUT}/${KIND}-${p.name}.stl`, stl(p.pm, p.name));
  const b2 = p.pm.boundingBox();
  console.log(p.name.padEnd(16), 'imprimir', [0, 1, 2].map((a) => (b2.max[a] - b2.min[a]).toFixed(1)).join('×'), 'vol', (p.pm.volume() / 1000).toFixed(1), 'cm³', 'sueltas', p.pm.decompose().length);
}
// 3MF con las piezas acomodadas en la cama
function meshXml(id, name, mm, dx, dy, pindex) {
  const g = mm.getMesh();
  let vs = '', ts = '';
  for (let i = 0; i < g.numVert; i++) {
    const o = i * g.numProp;
    vs += `<vertex x="${(g.vertProperties[o] + dx).toFixed(3)}" y="${(g.vertProperties[o + 1] + dy).toFixed(3)}" z="${g.vertProperties[o + 2].toFixed(3)}"/>`;
  }
  for (let i = 0; i < g.numTri; i++) ts += `<triangle v1="${g.triVerts[3 * i]}" v2="${g.triVerts[3 * i + 1]}" v3="${g.triVerts[3 * i + 2]}"/>`;
  return `<object id="${id}" name="${name}" type="model" pid="1" pindex="${pindex}"><mesh><vertices>${vs}</vertices><triangles>${ts}</triangles></mesh></object>`;
}
const colors = [...new Set(parts.map((p) => p.color))];
let x = 6, y = 6, rowH = 0, id = 2;
const objs = [], items = [];
for (const p of parts) {
  const b = p.pm.boundingBox();
  const wd = b.max[0] - b.min[0], ht = b.max[1] - b.min[1];
  if (x + wd > 250 && x > 6) ((x = 6), (y += rowH + 8), (rowH = 0));
  objs.push(meshXml(id, `${p.label} - ${COL[p.color][1]}`, p.pm, x - b.min[0], y - b.min[1], colors.indexOf(p.color)));
  items.push(`<item objectid="${id}"/>`);
  id++; x += wd + 8; rowH = Math.max(rowH, ht);
}
const title = KIND === 'corazon' ? 'Corazón con foto - Paquito life 3D' : 'Kiosko del amor - Paquito life 3D';
const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Title">${title}</metadata><metadata name="Designer">Paquito life 3D</metadata><resources><m:colorgroup id="1">${colors.map((c) => `<m:color color="${COL[c][0]}FF"/>`).join('')}</m:colorgroup>${objs.join('')}</resources><build>${items.join('')}</build></model>`;
writeFileSync(`${OUT}/${KIND}.3mf`, zipSync({
  '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
  '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
  '3D/3dmodel.model': strToU8(model),
}));
console.log('3MF listo:', `${OUT}/${KIND}.3mf`, 'colores:', colors.join(', '));
