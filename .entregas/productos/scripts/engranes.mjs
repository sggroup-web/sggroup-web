// Engranes de escritorio "imprime-armado": engrane planetario de dientes en V (herringbone).
// Sale de la impresora ya armado: el sol, los planetas y el anillo quedan atrapados por la V de los dientes.
// Uso: node scripts/productos/engranes.mjs <carpeta-salida>
import { M, CS, stl, COL } from '../figuras-base.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';

const OUT = process.argv[2] || 'out-engranes';
mkdirSync(OUT, { recursive: true });

// ── Parámetros ──
const m = 2.6; // módulo (tamaño de diente)
const NS = 13, NP = 8, NR = NS + 2 * NP; // sol, planetas, anillo (29)
const NPL = 6; // número de planetas: (NS+NR)/NPL debe ser entero → 42/6 = 7
const H = 16; // alto total
const HELIX = 32; // ángulo de la V (grados)
const GAP = +(process.env.GAP || 0.5); // holgura total entre dientes que engranan
const PA = +(process.env.PA || 28); // ángulo de presión
const ADD = +(process.env.ADD || 0.85); // altura de la punta del diente (× módulo)
const RING_OD = 96; // diámetro exterior del anillo
const CH = 0.5, CHI = 0.3; // chaflán de la primera capa (contra "pata de elefante")

// ── Perfil de un engrane (involuta) ──
function involutePts(N, inner = false) {
  const rp = (m * N) / 2;
  const rb = rp * Math.cos((PA * Math.PI) / 180);
  const ra = inner ? rp + (ADD + 0.25) * m : rp + ADD * m; // un anillo interno necesita "huecos" más profundos
  const rf = Math.max(inner ? rp - ADD * m : rp - (ADD + 0.25) * m, 0.5);
  const inv = (a) => Math.tan(a) - a;
  const ap = Math.acos(rb / rp);
  const half = Math.PI / (2 * N) + inv(ap); // medio ancho angular del diente en el radio base
  const pts = [];
  const steps = 10;
  for (let t = 0; t < N; t++) {
    const c = (2 * Math.PI * t) / N;
    const flank = [];
    for (let i = 0; i <= steps; i++) {
      const r = Math.max(rb, rf) + ((ra - Math.max(rb, rf)) * i) / steps;
      const a = Math.acos(Math.min(1, rb / r));
      flank.push([r, half - inv(a)]);
    }
    // raíz
    pts.push([rf * Math.cos(c - Math.PI / N), rf * Math.sin(c - Math.PI / N)]);
    if (rf < rb) pts.push([rf * Math.cos(c - half), rf * Math.sin(c - half)]);
    for (const [r, h] of flank) pts.push([r * Math.cos(c - h), r * Math.sin(c - h)]);
    for (const [r, h] of [...flank].reverse()) pts.push([r * Math.cos(c + h), r * Math.sin(c + h)]);
    if (rf < rb) pts.push([rf * Math.cos(c + half), rf * Math.sin(c + half)]);
  }
  return pts;
}
const gearCS = (N, inner) => new CS([involutePts(N, inner)], 'Positive');

// Extrusión en V: la mitad de abajo gira hacia un lado y la de arriba regresa.
// twist (grados) = (H/2)·tan(hélice)/r_paso
function herring(cs, rp, hand) {
  const tw = (hand * ((H / 2) * Math.tan((HELIX * Math.PI) / 180)) / rp) * (180 / Math.PI);
  const lo = cs.extrude(H / 2, 24, tw);
  const hi = cs.rotate(tw).extrude(H / 2, 24, -tw).translate([0, 0, H / 2]);
  return lo.add(hi);
}
// Chaflán de la primera capa: los primeros CH mm se recortan CHI hacia adentro (o hacia afuera en huecos).
function chamfer(solid, csBottom) {
  const top = solid.subtract(M.cube([400, 400, CH]).translate([-200, -200, 0]));
  const bottom = solid.intersect(csBottom.extrude(CH));
  return top.add(bottom);
}

const rS = (m * NS) / 2, rP = (m * NP) / 2, rR = (m * NR) / 2;
const dist = rS + rP;

// Sol (mano +), planetas (mano −), anillo interno (misma mano que los planetas)
const sunCS = gearCS(NS).offset(-GAP / 2, 'Round');
const ringHoleCS0 = gearCS(NR, true).offset(GAP / 2, 'Round');
// Fase del anillo: el planeta de la posición 0 (girado para engranar con el sol) debe engranar también con el anillo.
const planet0 = (() => {
  const pb = gearCS(NP).offset(-GAP / 2, 'Round');
  let best = null;
  for (let k = 0; k < 240; k++) {
    const r = (360 / NP) * k / 240;
    const a = pb.offset(GAP / 2 - 0.02, 'Round').rotate(r).translate([(m * (NS + NP)) / 2, 0]).intersect(sunCS).area();
    if (!best || a < best.a) best = { a, r };
  }
  return pb.rotate(best.r).translate([(m * (NS + NP)) / 2, 0]);
})();
let ringRot = 0;
{
  let best = null;
  for (let k = 0; k < 160; k++) {
    const r = (360 / NR) * k / 160;
    const a = planet0.offset(GAP / 2 - 0.02, 'Round').intersect(CS.circle(RING_OD / 2, 180).subtract(ringHoleCS0.rotate(r))).area();
    if (!best || a < best.a) best = { a, r };
  }
  ringRot = best.r;
}
const ringHoleCS = ringHoleCS0.rotate(ringRot);
let sun = chamfer(herring(sunCS, rS, +1), sunCS.offset(-CHI, 'Round'));
// Agujero hexagonal al centro del sol para girarlo con el dedo o un lápiz
const hex = CS.circle(4.2, 6);
sun = sun.subtract(hex.extrude(H + 2).translate([0, 0, -1]));

// Fase de cada planeta: se busca el giro que no choca con el sol ni con el anillo.
const ringBody = CS.circle(RING_OD / 2, 180).subtract(ringHoleCS);
const planetBase = gearCS(NP).offset(-GAP / 2, 'Round');
function bestPhase(ang) {
  const px = dist * Math.cos(ang), py = dist * Math.sin(ang);
  let best = null;
  const pitch = 360 / NP;
  for (let k = 0; k < 240; k++) {
    const r = (pitch * k) / 240;
    const p = planetBase.offset(GAP / 2 - 0.02, 'Round').rotate(r).translate([px, py]);
    const a = p.intersect(sunCS).area() + p.intersect(ringBody).area();
    if (!best || a < best.a) best = { a, r, s: p.intersect(sunCS).area(), g: p.intersect(ringBody).area() };
  }
  return best;
}
const planets = [];
for (let i = 0; i < NPL; i++) {
  const ang = (2 * Math.PI * i) / NPL;
  const { a, r } = bestPhase(ang);
  const bp = bestPhase(ang); if (a > 0.5) console.log('  aviso: planeta', i, 'choca sol', bp.s.toFixed(2), 'anillo', bp.g.toFixed(2));
  const px = dist * Math.cos(ang), py = dist * Math.sin(ang);
  const cs = planetBase.rotate(r);
  // Los planetas giran en sentido contrario, por eso la V va al revés.
  let p = chamfer(herring(cs, rP, -1), cs.offset(-CHI, 'Round'));
  // Un pequeño hueco redondo para que se vea el giro
  p = p.subtract(CS.circle(2.2, 32).extrude(H + 2).translate([0, 0, -1]));
  planets.push(p.translate([px, py, 0]));
}
// Anillo: disco exterior menos el hueco en V. La V del hueco va con la mano de los planetas.
const ringHole = herring(ringHoleCS, rR, -1);
let ring = CS.circle(RING_OD / 2, 180).extrude(H).subtract(ringHole);
ring = ring.subtract(ringHoleCS.offset(CHI, 'Round').extrude(CH)); // chaflán interior
// Muescas de agarre en el borde exterior
for (let i = 0; i < 36; i++) {
  const a = (360 * i) / 36;
  ring = ring.subtract(M.cylinder(H + 2, 1.6, 1.6, 24).translate([RING_OD / 2 + 0.6, 0, -1]).rotate([0, 0, a]));
}
// Chaflán exterior del anillo (abajo y arriba)
const outerCh = CS.circle(RING_OD / 2 + 5, 180).subtract(CS.circle(RING_OD / 2 - CHI, 180));
ring = ring.subtract(outerCh.extrude(CH).translate([0, 0, -0.001]));

// ── Revisión ──
const parts = [
  { name: 'anillo', label: 'Anillo', color: 'negro', m: ring },
  { name: 'sol', label: 'Sol', color: 'naranja', m: sun },
  ...planets.map((p, i) => ({ name: `planeta-${i + 1}`, label: `Planeta ${i + 1}`, color: 'blanco', m: p })),
];
let clash = 0;
for (let i = 0; i < parts.length; i++)
  for (let j = i + 1; j < parts.length; j++) clash += parts[i].m.intersect(parts[j].m).volume();
console.log('choques entre piezas (mm³):', clash.toFixed(3));
// Separación mínima (aprox.): se engorda cada pieza y se mide el choque.
for (const g of [0.1, 0.15, 0.2]) {
  let c = 0;
  const fat = (x) => x.minkowskiSum ? null : null;
  for (const p of planets) {
    const sl = p.slice(H / 4), ss = sun.slice(H / 4), rr = ring.slice(H / 4);
    c += sl.offset(g, 'Round').intersect(ss).area() + sl.offset(g, 'Round').intersect(rr).area();
  }
  console.log(`  solape si cada pieza creciera ${g} mm:`, c.toFixed(3), 'mm²');
}
for (const p of parts) console.log(p.name.padEnd(11), 'piezas sueltas:', p.m.decompose().length, 'vol', (p.m.volume() / 1000).toFixed(1), 'cm³', 'genus', p.m.genus());

// ── Exportar: un solo objeto armado (3MF multicolor) + STL ──
const all = M.union(parts.map((p) => p.m));
writeFileSync(`${OUT}/engranes-escritorio.stl`, stl(all, 'engranes escritorio'));
function meshXml(id, name, mm, pindex) {
  const g = mm.getMesh();
  const V = [], T = [];
  for (let i = 0; i < g.numVert; i++) {
    const o = i * g.numProp;
    V.push(`<vertex x="${(g.vertProperties[o] + 128).toFixed(3)}" y="${(g.vertProperties[o + 1] + 128).toFixed(3)}" z="${g.vertProperties[o + 2].toFixed(3)}"/>`);
  }
  for (let i = 0; i < g.numTri; i++) T.push(`<triangle v1="${g.triVerts[3 * i]}" v2="${g.triVerts[3 * i + 1]}" v3="${g.triVerts[3 * i + 2]}"/>`);
  return `<object id="${id}" name="${name}" type="model" pid="1" pindex="${pindex}"><mesh><vertices>${V.join('')}</vertices><triangles>${T.join('')}</triangles></mesh></object>`;
}
function write3mf(file, list, title) {
  const colors = [...new Set(list.map((p) => p.color))];
  let id = 2;
  const objs = list.map((p) => meshXml(id++, `${p.label} - ${COL[p.color][1]}`, p.m, colors.indexOf(p.color)));
  const comps = list.map((_, i) => `<component objectid="${i + 2}"/>`).join('');
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Title">${title}</metadata><metadata name="Designer">Paquito life 3D</metadata><resources><m:colorgroup id="1">${colors.map((c) => `<m:color color="${COL[c][0]}FF"/>`).join('')}</m:colorgroup>${objs.join('')}<object id="${id}" name="${title}" type="model"><components>${comps}</components></object></resources><build><item objectid="${id}"/></build></model>`;
  writeFileSync(file, zipSync({
    '[Content_Types].xml': strToU8('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>'),
    '_rels/.rels': strToU8('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>'),
    '3D/3dmodel.model': strToU8(model),
  }));
}
write3mf(`${OUT}/engranes-escritorio.3mf`, parts, 'Engranes de escritorio');
// Piezas por separado para renders
mkdirSync(`${OUT}/piezas`, { recursive: true });
for (const p of parts) writeFileSync(`${OUT}/piezas/${p.name}.stl`, stl(p.m, p.name));
const bb = all.boundingBox();
console.log('tamaño', [0, 1, 2].map((a) => (bb.max[a] - bb.min[a]).toFixed(1)).join(' × '), 'mm');
