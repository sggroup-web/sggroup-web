// Mapa en relieve multicolor (por altura) a partir de la cuadrícula de relieve-datos.py
// Uso: node scripts/productos/relieve.mjs datos.json carpeta-salida [ancho_mm=150] [exageracion=1.6]
import { w, M, stl, COL } from '../figuras-base.mjs';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';

const [, , IN, OUT = 'out-relieve', WMM = '150', EXA = '1.6'] = process.argv;
mkdirSync(OUT, { recursive: true });
const d = JSON.parse(readFileSync(IN, 'utf8'));
const { nx, ny } = d;
const W = +WMM, Hmm = (W * d.hkm) / d.wkm;
const mPerMm = (d.wkm * 1000) / W;
const BASE = 3.0; // placa de abajo (marco)
const hmin = Math.min(...d.h);
const zOf = (h) => BASE + 0.6 + ((h - hmin) / mPerMm) * +EXA;

// Bandas de color por altura real (metros)
const BANDS = [
  { name: 'valle', label: 'Base y valle', color: 'verde', z0: 0, h1: 2650 },
  { name: 'bosque', label: 'Bosque', color: 'verdeOscuro', h1: 3800 },
  { name: 'roca', label: 'Roca', color: 'cafe', h1: 4450 },
  { name: 'nieve', label: 'Nieve', color: 'blanco', h1: 99999 },
];

// ── Malla cerrada del terreno ──
const V = [], T = [];
for (let j = 0; j < ny; j++)
  for (let i = 0; i < nx; i++) V.push((i / (nx - 1)) * W, Hmm - (j / (ny - 1)) * Hmm, zOf(d.h[j * nx + i]));
const id = (i, j) => j * nx + i;
for (let j = 0; j < ny - 1; j++)
  for (let i = 0; i < nx - 1; i++) {
    T.push(id(i, j), id(i, j + 1), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i + 1, j));
  }
// Borde (sentido antihorario visto desde arriba)
const ring = [];
for (let i = 0; i < nx; i++) ring.push(id(i, ny - 1)); // sur, oeste→este
for (let j = ny - 2; j >= 0; j--) ring.push(id(nx - 1, j)); // este, sur→norte
for (let i = nx - 2; i >= 0; i--) ring.push(id(i, 0)); // norte, este→oeste
for (let j = 1; j < ny - 1; j++) ring.push(id(0, j)); // oeste, norte→sur
const nb = V.length / 3;
for (const k of ring) V.push(V[3 * k], V[3 * k + 1], 0);
const L = ring.length;
for (let a = 0; a < L; a++) {
  const b = (a + 1) % L;
  T.push(ring[a], nb + a, nb + b, ring[a], nb + b, ring[b]);
}
const c = V.length / 3;
V.push(W / 2, Hmm / 2, 0);
for (let a = 0; a < L; a++) T.push(c, nb + (a + 1) % L, nb + a);
let terrain = new M(new w.Mesh({ numProp: 3, vertProperties: new Float32Array(V), triVerts: new Uint32Array(T) }));
console.log('terreno: vol', (terrain.volume() / 1000).toFixed(1), 'cm³', 'estado', terrain.status());
if (terrain.volume() < 0) throw new Error('malla invertida');

// ── Cortar en bandas ──
const slab = (z0, z1) => M.cube([W + 2, Hmm + 2, z1 - z0]).translate([-1, -1, z0]);
let zPrev = 0;
const parts = [];
for (const b of BANDS) {
  let z0 = b.z0 ?? zPrev, z1 = b.z1 ?? zOf(b.h1);
  const pm = terrain.intersect(slab(z0, Math.min(z1, 200)));
  zPrev = z1;
  if (pm.isEmpty()) continue;
  parts.push({ ...b, m: pm });
  console.log(b.label.padEnd(16), 'vol', (pm.volume() / 1000).toFixed(1), 'cm³', `z ${z0.toFixed(1)}–${Math.min(z1, terrain.boundingBox().max[2]).toFixed(1)} mm`);
}
const bb = terrain.boundingBox();
console.log('tamaño', [0, 1, 2].map((a) => (bb.max[a] - bb.min[a]).toFixed(1)).join(' × '), 'mm', '| 1 mm =', mPerMm.toFixed(0), 'm');
console.log('cambios de color a las alturas (mm):', parts.slice(1).map((p) => p.m.boundingBox().min[2].toFixed(2)).join(', '));

writeFileSync(`${OUT}/mapa-relieve.stl`, stl(terrain, 'mapa relieve'));
mkdirSync(`${OUT}/piezas`, { recursive: true });
for (const p of parts) writeFileSync(`${OUT}/piezas/${p.name}.stl`, stl(p.m, p.name));
// 3MF: un objeto con una parte por color, en su lugar
const colors = parts.map((p) => p.color);
let oid = 2;
const objs = parts.map((p) => {
  const g = p.m.getMesh();
  let vs = '', ts = '';
  for (let i = 0; i < g.numVert; i++) {
    const o = i * g.numProp;
    vs += `<vertex x="${(g.vertProperties[o] + 128 - W / 2).toFixed(3)}" y="${(g.vertProperties[o + 1] + 128 - Hmm / 2).toFixed(3)}" z="${g.vertProperties[o + 2].toFixed(3)}"/>`;
  }
  for (let i = 0; i < g.numTri; i++) ts += `<triangle v1="${g.triVerts[3 * i]}" v2="${g.triVerts[3 * i + 1]}" v3="${g.triVerts[3 * i + 2]}"/>`;
  return `<object id="${oid++}" name="${p.label} - ${COL[p.color][1]}" type="model" pid="1" pindex="${colors.indexOf(p.color)}"><mesh><vertices>${vs}</vertices><triangles>${ts}</triangles></mesh></object>`;
});
const comps = parts.map((_, i) => `<component objectid="${i + 2}"/>`).join('');
const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Title">Mapa en relieve - Paquito life 3D</metadata><metadata name="Designer">Paquito life 3D</metadata><resources><m:colorgroup id="1">${colors.map((c) => `<m:color color="${COL[c][0]}FF"/>`).join('')}</m:colorgroup>${objs.join('')}<object id="${oid}" name="Mapa en relieve" type="model"><components>${comps}</components></object></resources><build><item objectid="${oid}"/></build></model>`;
writeFileSync(`${OUT}/mapa-relieve.3mf`, zipSync({
  '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
  '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
  '3D/3dmodel.model': strToU8(model),
}));
