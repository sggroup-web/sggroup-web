import { strToU8, zipSync } from 'fflate';
import type { MedalBlank, MeshData, Part } from './geometry';
import { COLOR_NAMES, PALETTE, type ColorKey } from './palette';

/** STL binario (lo abre cualquier laminador). */
export function toStl(mesh: MeshData, name = 'pieza'): Uint8Array {
  const tris = mesh.idx.length / 3;
  const buf = new ArrayBuffer(84 + tris * 50);
  const dv = new DataView(buf);
  const head = `Paquito life 3D - ${name}`.slice(0, 79);
  for (let i = 0; i < head.length; i++) dv.setUint8(i, head.charCodeAt(i) & 0x7f);
  dv.setUint32(80, tris, true);
  const p = mesh.pos;
  let o = 84;
  for (let t = 0; t < tris; t++) {
    const a = mesh.idx[t * 3] * 3,
      b = mesh.idx[t * 3 + 1] * 3,
      c = mesh.idx[t * 3 + 2] * 3;
    const ux = p[b] - p[a],
      uy = p[b + 1] - p[a + 1],
      uz = p[b + 2] - p[a + 2];
    const vx = p[c] - p[a],
      vy = p[c + 1] - p[a + 1],
      vz = p[c + 2] - p[a + 2];
    let nx = uy * vz - uz * vy,
      ny = uz * vx - ux * vz,
      nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l;
    ny /= l;
    nz /= l;
    for (const v of [nx, ny, nz, p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]]) {
      dv.setFloat32(o, v, true);
      o += 4;
    }
    o += 2;
  }
  return new Uint8Array(buf);
}

function bounds(m: MeshData) {
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m.pos.length; i += 3)
    for (let a = 0; a < 3; a++) {
      min[a] = Math.min(min[a], m.pos[i + a]);
      max[a] = Math.max(max[a], m.pos[i + a]);
    }
  return { min, max };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

function meshXml(id: number, name: string, m: MeshData, dx: number, dy: number, dz = 0, col?: { pid: number; i: number }) {
  const v: string[] = [];
  for (let i = 0; i < m.pos.length; i += 3)
    v.push(`<vertex x="${(m.pos[i] + dx).toFixed(4)}" y="${(m.pos[i + 1] + dy).toFixed(4)}" z="${(m.pos[i + 2] + dz).toFixed(4)}"/>`);
  const t: string[] = [];
  for (let i = 0; i < m.idx.length; i += 3)
    t.push(`<triangle v1="${m.idx[i]}" v2="${m.idx[i + 1]}" v3="${m.idx[i + 2]}"${col ? ` pid="${col.pid}" p1="${col.i}"` : ''}/>`);
  return `<object id="${id}" name="${esc(name)}" type="model"${col ? ` pid="${col.pid}" pindex="${col.i}"` : ''}><mesh><vertices>${v.join('')}</vertices><triangles>${t.join('')}</triangles></mesh></object>`;
}

/**
 * 3MF con todas las piezas en la cama (256 × 256), como se imprimen. Cada pieza es UN objeto con una parte
 * por color (el nombre de la parte dice el color), para asignarle su filamento en Bambu Studio / Orca.
 */
export function to3mf(parts: Part[], bed = 256): Uint8Array {
  const objs: string[] = [];
  const items: string[] = [];
  // Colores estándar del 3MF (grupo de colores): Bambu Studio y Orca los leen y los asignan a un filamento.
  const used: ColorKey[] = [];
  for (const p of parts) for (const l of p.layers) if (!used.includes(l.color)) used.push(l.color);
  const CG = 1;
  let id = 2;
  let x = 6,
    y = 6,
    rowH = 0;
  const pb = (p: Part) => {
    const min = [Infinity, Infinity, Infinity],
      max = [-Infinity, -Infinity, -Infinity];
    for (const l of p.layers) {
      const b = bounds(l.mesh);
      for (let a = 0; a < 3; a++) {
        min[a] = Math.min(min[a], b.min[a]);
        max[a] = Math.max(max[a], b.max[a]);
      }
    }
    return { min, max };
  };
  const sorted = [...parts].sort((a, b) => b.size[1] - a.size[1]);
  for (const p of sorted) {
    const bb = pb(p);
    const w = bb.max[0] - bb.min[0],
      h = bb.max[1] - bb.min[1];
    if (x + w > bed - 6 && x > 6) {
      x = 6;
      y += rowH + 8;
      rowH = 0;
    }
    const dx = x - bb.min[0],
      dy = y - bb.min[1];
    const comps: string[] = [];
    for (const l of p.layers) {
      const lid = id++;
      objs.push(meshXml(lid, `${p.label} - ${COLOR_NAMES[l.color]}`, l.mesh, dx, dy, -bb.min[2], { pid: CG, i: used.indexOf(l.color) }));
      comps.push(`<component objectid="${lid}"/>`);
    }
    const objId = id++;
    objs.push(`<object id="${objId}" name="${esc(p.label)}" type="model"><components>${comps.join('')}</components></object>`);
    items.push(`<item objectid="${objId}"/>`);
    x += w + 8;
    rowH = Math.max(rowH, h);
  }
  const model = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="es-MX" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:m="http://schemas.microsoft.com/3dmanufacturing/material/2015/02"><metadata name="Title">Stand Paquito life 3D</metadata><metadata name="Designer">Paquito life 3D</metadata><resources><m:colorgroup id="${CG}">${used.map((c) => `<m:color color="${PALETTE[c].toUpperCase()}FF"/>`).join('')}</m:colorgroup>${objs.join('')}</resources><build>${items.join('')}</build></model>`;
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

export function slug(s: string) {
  return (
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'stand'
  );
}

/**
 * Contorno del medallón en DXF (R12, mm) con el arco exacto: lo abren Fusion 360, SolidWorks, AutoCAD, etc.
 * Capa MEDALLON = contorno para extruir; capa ZONA_LOGO = círculo de referencia (no se imprime).
 */
export function medalDxf(m: MedalBlank): Uint8Array {
  const R = m.d / 2,
    cy = R - m.cut;
  const xc = Math.sqrt(R * R - cy * cy);
  const a0 = (Math.atan2(-cy, xc) * 180) / Math.PI + 360;
  const a1 = 180 - (a0 - 360);
  const f = (n: number) => n.toFixed(4);
  const out: string[] = ['0', 'SECTION', '2', 'HEADER', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES'];
  const line = (x1: number, y1: number, x2: number, y2: number) =>
    out.push('0', 'LINE', '8', 'MEDALLON', '10', f(x1), '20', f(y1), '30', '0', '11', f(x2), '21', f(y2), '31', '0');
  out.push('0', 'ARC', '8', 'MEDALLON', '10', '0', '20', f(cy), '30', '0', '40', f(R), '50', f(a0), '51', f(a1));
  const w = m.tabW / 2,
    h = m.tabH,
    ch = m.ch;
  const pts: [number, number][] = [
    [-xc, 0],
    [-w, 0],
    [-w, -h + ch],
    [-w + ch, -h],
    [w - ch, -h],
    [w, -h + ch],
    [w, 0],
    [xc, 0],
  ];
  for (let i = 0; i < pts.length - 1; i++) line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]);
  out.push('0', 'CIRCLE', '8', 'ZONA_LOGO', '10', '0', '20', f(cy), '30', '0', '40', f(R * 0.78));
  out.push('0', 'ENDSEC', '0', 'EOF');
  return strToU8(out.join('\r\n') + '\r\n');
}

export function medalReadme(m: MedalBlank) {
  const R = m.d / 2;
  return `MEDALLÓN EN BLANCO PARA TU LOGO - Paquito life 3D
================================================

Archivos:
- medallon-en-blanco.stl: el medallón listo, sin logo. Ábrelo en Blender, Fusion 360,
  SolidWorks, Tinkercad, Bambu Studio u Orca.
- medallon-contorno.dxf: el contorno exacto (en mm) para Fusion 360, SolidWorks o AutoCAD.
  Ábrelo como boceto y extrúyelo ${m.t} mm. El círculo de la capa ZONA_LOGO es solo
  referencia de dónde cabe el logo; no lo extruyas.

Medidas:
- Diámetro del medallón: ${m.d} mm (círculo cortado abajo ${m.cut.toFixed(1)} mm).
- Grosor: ${m.t} mm.
- Pestaña de abajo: ${m.tabW} mm de ancho × ${m.tabH} mm de largo (puntas con chaflán de ${m.ch} mm).
- Zona recomendada para el logo: círculo de ${(R * 1.56).toFixed(1)} mm de diámetro.

Reglas para que siga entrando en el stand:
1. NO cambies la pestaña ni el grosor: es la parte que entra en la ranura del soporte.
2. El logo va en relieve sobre la cara de arriba (de 0.6 a 1.2 mm de alto) o grabado.
   Líneas y letras de mínimo 0.6 mm de grueso para que salgan al imprimir.
3. Exporta en STL o 3MF e imprímelo acostado, con la cara del logo hacia arriba.
   Para dos colores: logo como parte separada y cambia el filamento en esa capa.
`;
}

/** ZIP del medallón en blanco: STL, DXF y las instrucciones. */
export function medalZip(m: MedalBlank): Uint8Array {
  return zipSync(medalFiles(m), { level: 6 });
}

function medalFiles(m: MedalBlank, dir = ''): Record<string, Uint8Array> {
  return {
    [`${dir}medallon-en-blanco.stl`]: toStl(m.mesh, 'Medallon en blanco'),
    [`${dir}medallon-contorno.dxf`]: medalDxf(m),
    [`${dir}LEEME-medallon.txt`]: strToU8(medalReadme(m).replace(/\n/g, '\r\n')),
  };
}

/** ZIP con el 3MF de todo, los STL de cada pieza (un archivo por color) y las instrucciones. */
export function standZip(parts: Part[], readme: string, medal?: MedalBlank): Uint8Array {
  const files: Record<string, Uint8Array> = {
    'stand-completo.3mf': to3mf(parts),
    'LEEME.txt': strToU8(readme.replace(/\n/g, '\r\n')),
    ...(medal ? medalFiles(medal, 'medallon-para-tu-logo/') : {}),
  };
  for (const p of parts)
    for (const l of p.layers) files[`stl/${p.file}/${p.file}-${l.color}.stl`] = toStl(l.mesh, `${p.label} ${COLOR_NAMES[l.color]}`);
  return zipSync(files, { level: 6 });
}
