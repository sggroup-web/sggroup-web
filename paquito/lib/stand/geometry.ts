import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';
import QRCode from 'qrcode';
import { makeKit, PRO_ICONS, SOCIAL_ICONS, type Kit } from './icons';
import { flatObject, OBJECTS, type G, type ObjLayer } from './objects';
import type { ColorKey } from './palette';
import type { SocialId } from './presets';
import { pathToPolys } from './svgpath';
import { THEMES } from './themes';

/**
 * Generador de stands de escritorio por piezas que se encajan:
 *  - Base con ranuras pasantes y pernos.
 *  - Letrero con forma de la profesión, placa QR y círculos de redes: piezas planas con pestaña que entra en su ranura.
 *  - Objetos 3D de la profesión en las esquinas: llevan un hueco abajo que entra en un perno de la base.
 * Cada pieza se modela como se imprime y cada color es un sólido aparte (AMS, cambio de filamento o pintura).
 * Medidas en milímetros.
 */

export type StandParams = {
  theme: string;
  icon: string;
  title: string;
  name: string;
  subtitle: string;
  socials: SocialId[];
  qr: boolean;
  qrUrl: string;
  qrLabel: string;
  baseText: string;
  baseW: number;
  panelH: number;
  /** Holgura por lado entre pestaña y ranura (y entre perno y hueco). */
  clearance: number;
  objLeft: string;
  objRight: string;
};

export type MeshData = { pos: Float32Array; idx: Uint32Array };
export type Layer = { color: ColorKey; mesh: MeshData };

export type Part = {
  id: string;
  file: string;
  label: string;
  kind: 'base' | 'panel' | 'qr' | 'disc' | 'object' | 'test';
  layers: Layer[];
  /** Tamaño como se imprime. */
  size: [number, number, number];
  /** Matriz 4×4 (por renglones, como Matrix4.set de three) de "como se imprime" → "armado en el escritorio". */
  place?: number[];
};

export type StandResult = {
  parts: Part[];
  warnings: string[];
  dims: {
    W: number;
    D: number;
    tb: number;
    tp: number;
    panelH: number;
    panelW: number;
    frontH: number;
    objH: number;
    minPanelH: number;
    maxPanelH: number;
    totalH: number;
  };
};

export const DETAIL_H = 0.8; // relieve de letras e íconos
const CHAMFER = 0.8; // chaflán en la punta de las pestañas
export const PEG = 6; // perno cuadrado de la base
export const PEG_H = 3.2;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const r1 = (v: number) => Math.round(v * 10) / 10;

export function panelRange(baseW: number) {
  return { min: Math.round(Math.max(50, baseW * 0.34)), max: Math.round(baseW * 0.72) };
}

type Ctx = {
  w: ManifoldToplevel;
  k: Kit;
  keep: <T extends { delete(): void }>(o: T) => T;
  font: Font;
};

function toMesh(m: Manifold): MeshData {
  const mesh = m.getMesh();
  const np = mesh.numProp;
  const vp = mesh.vertProperties;
  const n = vp.length / np;
  const pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = vp[i * np];
    pos[i * 3 + 1] = vp[i * np + 1];
    pos[i * 3 + 2] = vp[i * np + 2];
  }
  return { pos, idx: new Uint32Array(mesh.triVerts) };
}

/** Texto como figura 2D (y hacia arriba). */
function textShape(c: Ctx, text: string) {
  const p = c.font.getPath(text, 0, 0, 10);
  const polys = pathToPolys(p.toPathData(3), 6);
  return c.keep(c.keep(c.w.CrossSection.nonZero(polys)).mirror([0, 1]));
}

/** Acomoda una figura dentro de una caja (escala uniforme). */
function fit(c: Ctx, cs: CrossSection, x: number, y: number, wd: number, h: number, align: 'center' | 'left' = 'center') {
  const b = cs.bounds();
  const bw = b.max[0] - b.min[0],
    bh = b.max[1] - b.min[1];
  if (bw <= 0 || bh <= 0) return { cs, w: 0, h: 0 };
  const s = Math.min(wd / bw, h / bh);
  const sc = c.keep(c.keep(cs.translate([-b.min[0], -b.min[1]])).scale(s));
  const ow = bw * s,
    oh = bh * s;
  const ox = align === 'left' ? x : x + (wd - ow) / 2;
  return { cs: c.keep(sc.translate([ox, y + (h - oh) / 2])), w: ow, h: oh };
}

function icon(c: Ctx, draw: (k: Kit) => CrossSection, cx: number, cy: number, size: number) {
  const raw = c.keep(draw(c.k).mirror([0, 1]));
  return fit(c, raw, cx - size / 2, cy - size / 2, size, size).cs;
}

/** Pestaña con chaflán en la punta (va de y=0 hacia abajo). */
function tab(c: Ctx, wd: number, h: number) {
  const ch = Math.min(CHAMFER, h / 3, wd / 4);
  return c.k.poly([
    [-wd / 2, 0.01],
    [-wd / 2, -h + ch],
    [-wd / 2 + ch, -h],
    [wd / 2 - ch, -h],
    [wd / 2, -h + ch],
    [wd / 2, 0.01],
  ]);
}

function extrude(c: Ctx, cs: CrossSection, h: number, z = 0) {
  const m = c.keep(cs.extrude(h));
  return z ? c.keep(m.translate([0, 0, z])) : m;
}

/** Matriz de pieza plana acostada → parada en su ranura (x, centro de la ranura en y). */
function standMatrix(x: number, slotY: number, tp: number, tb: number) {
  return [1, 0, 0, x, 0, 0, -1, slotY + tp / 2, 0, 1, 0, tb, 0, 0, 0, 1];
}

type FL = { c: ColorKey; cs: CrossSection; z: number; h: number };

/**
 * Convierte capas 2D (cada una con su altura) en sólidos por color:
 *  - la capa que va después gana donde se enciman (como pintar encima),
 *  - ninguna capa queda flotando: se recorta a lo que tiene abajo.
 */
function flatLayers(c: Ctx, layers: FL[]): { layers: Layer[]; height: number } {
  const { k } = c;
  const n = layers.length;
  const cs = layers.map((l) => l.cs);
  const overlap = (a: FL, b: FL) => a.z < b.z + b.h - 1e-6 && b.z < a.z + a.h - 1e-6;
  for (let i = 0; i < n; i++) {
    const later = layers.slice(i + 1).filter((l) => overlap(layers[i], l));
    if (later.length) cs[i] = k.sub(cs[i], ...later.map((l) => l.cs));
  }
  for (let i = 0; i < n; i++) {
    const L = layers[i];
    if (L.z <= 1e-6) continue;
    const sup = layers.map((l, j) => (j !== i && l.z < L.z - 1e-6 && l.z + l.h >= L.z - 1e-6 ? cs[j] : null)).filter(Boolean) as CrossSection[];
    cs[i] = sup.length ? c.keep(cs[i].intersect(k.union(...sup))) : k.sub(cs[i], cs[i]);
  }
  const byColor = new Map<ColorKey, Manifold[]>();
  let height = 0;
  layers.forEach((l, i) => {
    if (cs[i].isEmpty()) return;
    const m = extrude(c, cs[i], l.h, l.z);
    if (m.isEmpty()) return;
    height = Math.max(height, l.z + l.h);
    byColor.set(l.c, [...(byColor.get(l.c) ?? []), m]);
  });
  const out: Layer[] = [];
  for (const [color, ms] of byColor) out.push({ color, mesh: toMesh(ms.length > 1 ? c.keep(c.w.Manifold.union(ms)) : ms[0]) });
  return { layers: out, height };
}

function flatPart(c: Ctx, o: { id: string; file: string; label: string; kind: Part['kind']; layers: FL[]; place?: number[] }): Part {
  const { layers, height } = flatLayers(c, o.layers);
  const b = o.layers[0].cs.bounds();
  return {
    id: o.id,
    file: o.file,
    label: o.label,
    kind: o.kind,
    layers,
    size: [r1(b.max[0] - b.min[0]), r1(b.max[1] - b.min[1]), r1(height)],
    place: o.place,
  };
}

export function buildStand(w: ManifoldToplevel, font: Font, p: StandParams): StandResult {
  const tracked: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(o: T) => {
    tracked.push(o);
    return o;
  };
  const c: Ctx = { w, keep, font, k: makeKit(w, keep) };
  try {
    return build(c, p);
  } finally {
    for (const o of tracked) {
      try {
        o.delete();
      } catch {
        /* ya liberado */
      }
    }
  }
}

type Obj = {
  id: string;
  side: 'izq' | 'der';
  label: string;
  type: 'peg' | 'slot';
  tilt: number;
  layers: ObjLayer[];
  /** Caja nominal (escala 1). */
  bb: { min: number[]; max: number[] };
};

function build(c: Ctx, p: StandParams): StandResult {
  const { k, keep, w } = c;
  const warnings: string[] = [];
  const theme = THEMES.find((t) => t.id === p.theme) ?? THEMES[THEMES.length - 1];
  const W = clamp(p.baseW, 100, 260);
  const range = panelRange(W);
  let panelH = clamp(p.panelH, range.min, range.max);
  if (p.panelH !== panelH) warnings.push(`La altura del letrero se ajustó a ${panelH} mm para que quede proporcionada con la base.`);

  const tb = r1(clamp(W * 0.055, 7, 11)); // grosor de la base
  const tp = r1(clamp(W * 0.03, 4, 6)); // grosor de las piezas paradas
  const m = r1(Math.max(6, W * 0.04)); // orilla
  const cl = clamp(p.clearance, 0.05, 0.5);
  const th = r1(tb - 0.6); // largo de las pestañas (no llegan al fondo de la base)
  const gap = r1(Math.max(4, W * 0.025));
  const panelW = r1(W - 2 * m);

  // ── Objetos de las esquinas (se construyen a escala 1 y se escalan después) ──
  const g: G = { w, k, keep, text: (s) => textShape(c, s) };
  const objs: Obj[] = [];
  for (const [side, id] of [
    ['izq', p.objLeft],
    ['der', p.objRight],
  ] as const) {
    const def = OBJECTS.find((o) => o.id === id);
    if (!def) continue;
    if (def.type === 'peg') {
      const layers = def.build(g);
      const bb = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
      for (const l of layers) {
        const b = l.m.boundingBox();
        for (let a = 0; a < 3; a++) {
          bb.min[a] = Math.min(bb.min[a], b.min[a]);
          bb.max[a] = Math.max(bb.max[a], b.max[a]);
        }
      }
      objs.push({ id, side, label: def.label, type: 'peg', tilt: def.printTiltX ?? 0, layers, bb });
    } else {
      const fo = flatObject(id, k, keep, 30);
      const b = fo.outline.bounds();
      objs.push({
        id,
        side,
        label: def.label,
        type: 'slot',
        tilt: 0,
        layers: [],
        bb: { min: [b.min[0], -tp / 2, 0], max: [b.max[0], tp / 2, b.max[1]] },
      });
    }
  }
  // Tamaño de los objetos según la base (nominal 30 mm).
  let os = clamp(W * 0.2, 24, 54) / 30;
  const objW = (o: Obj) => (o.bb.max[0] - o.bb.min[0]) * os;
  const sideW = () => objs.reduce((a, o) => a + objW(o) + gap, 0);

  // Fila de enfrente: placa QR + círculos de redes (entre los objetos).
  const Q_MIN = 30; // QR más chico ya no se escanea bien impreso
  const D_MIN = 22; // círculos más chicos ya no se ve el ícono
  let avail = W - 2 * m - sideW();
  const need = p.qr ? Q_MIN : p.socials.length ? D_MIN : 0;
  if (objs.length && avail < need) {
    const room = W - 2 * m - need - objs.length * gap;
    const nominal = objs.reduce((a, o) => a + (o.bb.max[0] - o.bb.min[0]), 0);
    os = Math.max(0.6, room / nominal);
    avail = W - 2 * m - sideW();
    if (avail < need) warnings.push('La base es angosta para los objetos y el QR: hazla más ancha o quita un objeto.');
  }
  const socials = [...p.socials];
  const fits = (nn: number) => (p.qr ? Q_MIN : 0) + nn * D_MIN + Math.max(0, (p.qr ? 1 : 0) + nn - 1) * gap <= avail;
  while (socials.length && !fits(socials.length)) socials.pop();
  if (socials.length < p.socials.length)
    warnings.push(
      `Con una base de ${W} mm caben máximo ${socials.length} ${socials.length === 1 ? 'red' : 'redes'}${p.qr ? ' junto al QR' : ''}${objs.length ? ' y los objetos' : ''}. Haz la base más ancha o quita un objeto.`,
    );
  const n = socials.length;
  const frontMax = panelH * 0.4;
  const labelK = p.qr && p.qrLabel.trim() ? 0.24 : 0;
  let q = p.qr ? Math.max(Q_MIN, frontMax / (1 + labelK)) : 0;
  let d = n ? Math.max(D_MIN, Math.min(frontMax * 0.8, 56)) : 0;
  const count = (p.qr ? 1 : 0) + n;
  const gaps = Math.max(0, count - 1) * gap;
  const over = () => q + n * d + gaps > avail;
  if (n && over()) d = Math.max(Math.min(d, 26), (avail - gaps - q) / n);
  if (p.qr && over()) q = Math.max(Q_MIN, avail - gaps - n * d);
  if (n && over()) d = (avail - gaps - q) / n;
  q = r1(q);
  d = r1(d);
  const qh = r1(q * (1 + labelK));
  const frontH = Math.max(p.qr ? qh : 0, d);
  if (frontH > panelH * 0.6 && panelH < range.max) {
    panelH = Math.min(range.max, Math.ceil(frontH / 0.55));
    warnings.push(`Subí el letrero a ${panelH} mm para que el QR y los círculos no tapen el nombre.`);
  }
  const objH = objs.reduce((a, o) => Math.max(a, (o.type === 'slot' ? o.bb.max[2] : o.tilt ? o.bb.max[2] - o.bb.min[2] : o.bb.max[2]) * os), 0);

  // Fondo de la base: franja para el texto, fila de enfrente (con los objetos), espacio, letrero.
  const strip = p.baseText.trim() ? r1(clamp(W * 0.085, 9, 16)) : 0;
  const rowGap = r1(Math.max(7, W * 0.04));
  const bandD = Math.max(count ? tp + 6 : 0, ...objs.map((o) => (o.type === 'peg' ? (o.bb.max[1] - o.bb.min[1]) * os : tp + 6)));
  let yF = m + strip + bandD / 2;
  let yP = bandD ? m + strip + bandD + rowGap + tp / 2 : m + strip + tp / 2;
  let D = yP + tp / 2 + m;
  const minD = Math.max(42, panelH * 0.42, W * 0.28);
  if (D < minD) {
    const extra = minD - D;
    if (bandD) {
      yF += extra * 0.3;
      yP += extra * 0.6;
    } else yP += extra / 2;
    D = minD;
  }
  D = r1(D);
  yF = r1(yF);
  yP = r1(yP);

  const parts: Part[] = [];
  const slots: CrossSection[] = [];
  const slot = (x: number, y: number, tabW: number) => slots.push(k.rect(x - tabW / 2 - cl, y - tp / 2 - cl, tabW + 2 * cl, tp + 2 * cl));
  const pegs: [number, number][] = [];

  // ── Letrero ──
  const low = Math.max(count ? frontH + Math.max(4, panelH * 0.05) : 0, objH ? objH * 0.9 : 0);
  const th0 = theme.draw(k, panelW, panelH, low);
  const panelTabW = r1(panelW * 0.62);
  const body = k.union(th0.outline, tab(c, panelTabW, th));
  const zF = tp + DETAIL_H; // donde empiezan las letras
  const fl: FL[] = [
    { c: theme.id === 'clasico' ? 'blanco' : th0.face.c, cs: body, z: 0, h: tp },
    { c: th0.face.c, cs: th0.face.cs, z: tp, h: DETAIL_H },
    ...th0.layers.filter((l) => !l.avoidText).map((l) => ({ c: l.c, cs: l.cs, z: tp + (l.z ?? 0), h: l.h ?? DETAIL_H })),
  ];
  // Cuerpo del letrero: del color del marco del tema.
  fl[0].c = bodyColor(theme.id);
  const A = th0.area;
  const areaH = A.y1 - A.y0;
  const areaW = A.x1 - A.x0;
  if (areaH < 12) warnings.push('Queda poco espacio para el nombre: sube la altura del letrero o quita el QR/objetos.');
  const hasIcon = p.icon !== 'ninguno' && PRO_ICONS[p.icon];
  const iconS = hasIcon ? r1(Math.min(areaH * 0.86, areaW * 0.28)) : 0;
  const iconGap = hasIcon ? iconS * 0.16 : 0;
  const tx0 = A.x0 + iconS + iconGap;
  const tW = areaW - iconS - iconGap;
  const line1 = [p.title.trim(), p.name.trim()].filter(Boolean).join(' ');
  const line2 = p.subtitle.trim();
  let textBlockH = 0;
  const texts: CrossSection[] = [];
  if (line1 && areaH > 2 && tW > 4) {
    const raw1 = textShape(c, line1);
    const raw2 = line2 ? textShape(c, line2) : null;
    const b1 = raw1.bounds();
    const w1 = b1.max[0] - b1.min[0],
      h1 = b1.max[1] - b1.min[1];
    const lineGap = 0.32;
    const maxH1 = raw2 ? areaH / (1 + lineGap + 0.62) : areaH * 0.62;
    const s1 = Math.min(tW / w1, maxH1 / h1);
    const H1 = h1 * s1;
    let H2 = 0;
    if (raw2) {
      const b2 = raw2.bounds();
      const s2 = Math.min(tW / (b2.max[0] - b2.min[0]), (H1 * 0.62) / (b2.max[1] - b2.min[1]));
      H2 = (b2.max[1] - b2.min[1]) * s2;
    }
    textBlockH = H1 + (raw2 ? H1 * lineGap + H2 : 0);
    const top = A.y0 + (areaH + textBlockH) / 2;
    const align = hasIcon ? 'left' : 'center';
    texts.push(fit(c, raw1, tx0, top - H1, tW, H1, align).cs);
    if (H1 < 6) warnings.push('El nombre queda con letras chicas: acórtalo o haz el letrero más alto.');
    if (raw2) {
      texts.push(fit(c, raw2, tx0, top - H1 - H1 * lineGap - H2, tW, H2, align).cs);
      if (H2 < 4) warnings.push('El segundo renglón queda con letras muy chicas: acórtalo.');
    }
  }
  let iconCs: CrossSection | null = null;
  if (hasIcon) {
    const icy = A.y0 + areaH / 2;
    const icx = line1 ? A.x0 + iconS / 2 : (A.x0 + A.x1) / 2;
    iconCs = icon(c, PRO_ICONS[p.icon], icx, icy, line1 ? Math.min(iconS, Math.max(textBlockH * 1.15, iconS * 0.7)) : iconS);
  }
  const ink = [...texts, ...(iconCs ? [iconCs] : [])];
  // Alrededor de las letras no van rayas ni cuadrícula (se deja un recuadro limpio por renglón).
  const halo = ink.length
    ? k.union(
        ...ink.map((cs) => {
          const b = cs.bounds();
          return k.rrect(b.min[0] - 2.5, b.min[1] - 2, b.max[0] - b.min[0] + 5, b.max[1] - b.min[1] + 4, 1.5);
        }),
      )
    : null;
  for (const l of th0.layers.filter((l) => l.avoidText))
    fl.push({ c: l.c, cs: halo ? k.sub(l.cs, halo) : l.cs, z: tp + (l.z ?? 0), h: l.h ?? DETAIL_H });
  if (texts.length) fl.push({ c: th0.text, cs: k.union(...texts), z: zF, h: DETAIL_H });
  if (iconCs) fl.push({ c: th0.icon, cs: iconCs, z: zF, h: DETAIL_H });
  parts.push(
    flatPart(c, {
      id: 'letrero',
      file: '2-letrero',
      label: `Letrero (${theme.label.toLowerCase()})`,
      kind: 'panel',
      layers: fl,
      place: standMatrix(0, yP, tp, tb),
    }),
  );
  slot(0, yP, panelTabW);
  const totalPanelH = th0.outline.bounds().max[1];

  // ── Objetos ──
  let leftEdge = -W / 2 + m;
  let rightEdge = W / 2 - m;
  for (const o of objs) {
    const ow = objW(o);
    const x0 = o.side === 'izq' ? leftEdge : rightEdge - ow;
    if (o.side === 'izq') leftEdge += ow + gap;
    else rightEdge -= ow + gap;
    const ox = x0 - o.bb.min[0] * os;
    const num = o.side === 'izq' ? 1 : 2;
    if (o.type === 'slot') {
      const fo = flatObject(o.id, k, keep, 30 * os);
      const b = fo.outline.bounds();
      const tabW = r1(Math.min((b.max[0] - b.min[0]) * 0.4, 30 * os * 0.42));
      const ofl: FL[] = [
        { c: fo.body, cs: k.union(fo.outline, tab(c, tabW, th)), z: 0, h: tp },
        ...fo.layers.map((l) => ({ c: l.c, cs: l.cs, z: tp + (l.z ?? 0), h: l.h ?? DETAIL_H })),
      ];
      parts.push(
        flatPart(c, {
          id: `objeto-${num}`,
          file: `5-objeto-${num}-${o.id}`,
          label: o.label,
          kind: 'object',
          layers: ofl,
          place: standMatrix(ox, yF, tp, tb),
        }),
      );
      slot(ox, yF, tabW);
      continue;
    }
    // Objeto 3D con hueco para el perno.
    const oy = yF - ((o.bb.min[1] + o.bb.max[1]) / 2) * os;
    const pk = PEG + 2 * cl;
    const pocket = keep(
      w.Manifold.union([
        keep(w.Manifold.cube([pk, pk, PEG_H + 0.4 + 1], true).translate([0, 0, (PEG_H + 0.4 - 1) / 2])),
        // Boca con chaflán para que entre aunque la primera capa quede un poco aplastada.
        keep(keep(keep(w.CrossSection.square([pk + 1, pk + 1], true)).extrude(0.5, 0, 0, [pk / (pk + 1), pk / (pk + 1)])).translate([0, 0, -0.001])),
      ]),
    );
    // Del mismo color se juntan; la capa que va después gana donde se enciman.
    const byC = new Map<ColorKey, Manifold[]>();
    for (const l of o.layers) byC.set(l.c, [...(byC.get(l.c) ?? []), keep(l.m.scale(os))]);
    const order = [...byC.keys()];
    const solids = order.map((col) => {
      const ms = byC.get(col)!;
      return ms.length > 1 ? keep(w.Manifold.union(ms)) : ms[0];
    });
    const fin: { c: ColorKey; m: Manifold }[] = [];
    for (let i = 0; i < solids.length; i++) {
      let s = solids[i];
      const later = solids.slice(i + 1);
      if (later.length) s = keep(s.subtract(keep(w.Manifold.union(later))));
      s = keep(s.subtract(pocket));
      if (!s.isEmpty() && s.volume() > 0.05) fin.push({ c: order[i], m: s });
    }
    // Giro para imprimir (cámara: acostada con el lente hacia arriba).
    const a = (o.tilt * Math.PI) / 180;
    const ca = Math.cos(a),
      sa = Math.sin(a);
    const rot = o.tilt ? (mm: Manifold) => keep(mm.rotate([o.tilt, 0, 0])) : (mm: Manifold) => mm;
    const printed = fin.map((f) => ({ c: f.c, m: rot(f.m) }));
    let zmin = Infinity;
    const bbP = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const f of printed) {
      const b = f.m.boundingBox();
      zmin = Math.min(zmin, b.min[2]);
      for (let ax = 0; ax < 3; ax++) {
        bbP.min[ax] = Math.min(bbP.min[ax], b.min[ax]);
        bbP.max[ax] = Math.max(bbP.max[ax], b.max[ax]);
      }
    }
    const dz = -zmin;
    const layers: Layer[] = printed.map((f) => ({ color: f.c, mesh: toMesh(dz ? keep(f.m.translate([0, 0, dz])) : f.m) }));
    // Impreso = R·armado + (0,0,dz)  →  armado = Rᵀ·(impreso − (0,0,dz)) + (ox, oy, tb)
    // R = giro sobre X por `a`: [[1,0,0],[0,ca,−sa],[0,sa,ca]]; Rᵀ = [[1,0,0],[0,ca,sa],[0,−sa,ca]].
    const place = [1, 0, 0, ox, 0, ca, sa, oy - sa * dz, 0, -sa, ca, tb - ca * dz, 0, 0, 0, 1];
    parts.push({
      id: `objeto-${num}`,
      file: `5-objeto-${num}-${o.id}`,
      label: o.label,
      kind: 'object',
      layers,
      size: [r1(bbP.max[0] - bbP.min[0]), r1(bbP.max[1] - bbP.min[1]), r1(bbP.max[2] - bbP.min[2])],
      place,
    });
    pegs.push([ox, oy]);
  }

  // ── Fila de enfrente ──
  const frontW = q + n * d + Math.max(0, count - 1) * gap;
  let x = (leftEdge - gap + rightEdge + gap) / 2 - frontW / 2;
  if (!objs.length) x = -frontW / 2;
  if (p.qr) {
    const cx = x + q / 2;
    const qTab = r1(q * 0.5);
    const plate = k.rrect(-q / 2, 0, q, qh, Math.min(4, q * 0.08));
    const qbody = k.union(plate, tab(c, qTab, th));
    const qr = QRCode.create(p.qrUrl, { errorCorrectionLevel: 'M' });
    const N = qr.modules.size;
    const border = Math.max(3, (2 * q) / (N + 4));
    const side = q - 2 * border;
    const mod = side / N;
    const y0 = qh - border - side;
    const rects: [number, number][][] = [];
    for (let row = 0; row < N; row++) {
      let col = 0;
      while (col < N) {
        if (!qr.modules.get(row, col)) {
          col++;
          continue;
        }
        const s0 = col;
        while (col < N && qr.modules.get(row, col)) col++;
        const xa = -side / 2 + s0 * mod,
          xb = -side / 2 + col * mod;
        const ya = y0 + (N - row - 1) * mod,
          yb = ya + mod;
        rects.push([
          [xa, ya],
          [xb, ya],
          [xb, yb],
          [xa, yb],
        ]);
      }
    }
    const qDet: CrossSection[] = [keep(w.CrossSection.nonZero(rects))];
    if (labelK) {
      const lab = textShape(c, p.qrLabel.trim());
      const lh = y0 - border * 1.4;
      qDet.push(fit(c, lab, -side / 2, border * 0.7 + lh * 0.19, side, Math.max(2, lh * 0.62)).cs);
    }
    if (mod < 0.8) warnings.push(`Los cuadritos del QR miden ${mod.toFixed(2)} mm: imprime la placa QR con boquilla 0.4 y capa de 0.12–0.16 mm.`);
    parts.push(
      flatPart(c, {
        id: 'qr',
        file: '3-qr',
        label: 'Placa QR',
        kind: 'qr',
        layers: [
          { c: 'blanco', cs: qbody, z: 0, h: tp },
          { c: 'negro', cs: k.union(...qDet), z: tp, h: DETAIL_H },
        ],
        place: standMatrix(cx, yF, tp, tb),
      }),
    );
    slot(cx, yF, qTab);
    x += q + gap;
  }
  socials.forEach((sid, i) => {
    const cx = x + d / 2;
    const r = d / 2;
    const flatW = d * 0.62;
    const y0 = -Math.sqrt(r * r - (flatW / 2) ** 2);
    const disc = keep(k.sub(k.circle(0, 0, r), k.rect(-r - 1, -r - 1, 2 * r + 2, y0 + r + 1)).translate([0, -y0]));
    const dTab = r1(Math.min(d * 0.42, flatW - 4));
    const ring = k.sub(k.offset(disc, -Math.max(1.3, d * 0.035)), k.offset(disc, -Math.max(2.7, d * 0.075)));
    parts.push(
      flatPart(c, {
        id: `red-${i + 1}`,
        file: `4-red-${i + 1}-${sid}`,
        label: `Círculo ${i + 1}`,
        kind: 'disc',
        layers: [
          { c: theme.disc, cs: k.union(disc, tab(c, dTab, th)), z: 0, h: tp },
          { c: theme.discIcon, cs: k.union(icon(c, SOCIAL_ICONS[sid], 0, -y0, d * 0.56), ring), z: tp, h: DETAIL_H },
        ],
        place: standMatrix(cx, yF, tp, tb),
      }),
    );
    slot(cx, yF, dTab);
    x += d + gap;
  });

  // ── Base ──
  const baseR = Math.min(10, D * 0.18);
  const baseOutline = k.rrect(-W / 2, 0, W, D, baseR);
  let base = extrude(c, baseOutline, tb);
  if (slots.length) {
    const allSlots = k.union(...slots);
    base = keep(base.subtract(extrude(c, allSlots, tb + 2, -1)));
    // Bisel de entrada (0.5 mm) para que las pestañas entren sin atorarse.
    base = keep(base.subtract(extrude(c, keep(allSlots.offset(0.5, 'Miter')), 1, tb - 0.5)));
  }
  if (pegs.length) {
    const ch = 0.6;
    const peg = keep(
      w.Manifold.union([
        keep(keep(w.CrossSection.square([PEG, PEG], true)).extrude(PEG_H - ch)),
        keep(
          keep(keep(w.CrossSection.square([PEG, PEG], true)).extrude(ch, 0, 0, [(PEG - 2 * ch) / PEG, (PEG - 2 * ch) / PEG])).translate([
            0,
            0,
            PEG_H - ch,
          ]),
        ),
      ]),
    );
    base = keep(w.Manifold.union([base, ...pegs.map(([px, py]) => keep(peg.translate([px, py, tb - 0.01])))]));
  }
  const baseLayers: Layer[] = [{ color: theme.base, mesh: toMesh(base) }];
  if (strip) {
    const t = textShape(c, p.baseText.trim());
    const f = fit(c, t, -W / 2 + m, m * 0.6, W - 2 * m, strip * 0.66);
    if (f.h < 4) warnings.push('El texto de la base queda chico: acórtalo.');
    baseLayers.push({ color: theme.baseText, mesh: toMesh(extrude(c, f.cs, DETAIL_H, tb)) });
  }
  parts.unshift({
    id: 'base',
    file: '1-base',
    label: 'Base',
    kind: 'base',
    layers: baseLayers,
    size: [W, D, r1(tb + (pegs.length ? PEG_H : strip ? DETAIL_H : 0))],
  });

  return {
    parts,
    warnings,
    dims: {
      W,
      D,
      tb,
      tp,
      panelH,
      panelW,
      frontH,
      objH: r1(objH),
      minPanelH: range.min,
      maxPanelH: range.max,
      totalH: r1(tb + Math.max(totalPanelH, objH)),
    },
  };
}

/** Color del cuerpo (marco) del letrero en cada tema. */
function bodyColor(id: string): ColorKey {
  const map: Record<string, ColorKey> = {
    pizarron: 'madera',
    portapapeles: 'madera',
    muela: 'celeste',
    plano: 'azulMarino',
    casa: 'cafe',
    templo: 'hueso',
    calculadora: 'gris',
    nube: 'lila',
    hueso: 'hueso',
    tabla: 'madera',
    camara: 'negro',
    tienda: 'blanco',
    clasico: 'blanco',
  };
  return map[id] ?? 'blanco';
}

/** Pieza de prueba: una base chiquita con 3 ranuras (1 punto = ajustada, 2 = normal, 3 = holgada), 3 pernos y una pestaña. */
export const TEST_CLEARANCES = [0.15, 0.2, 0.3];

export function buildFitTest(w: ManifoldToplevel, baseW: number): Part[] {
  const tracked: { delete(): void }[] = [];
  const keep = <T extends { delete(): void }>(o: T) => {
    tracked.push(o);
    return o;
  };
  const k = makeKit(w, keep);
  try {
    const tb = r1(clamp(baseW * 0.055, 7, 11));
    const tp = r1(clamp(baseW * 0.03, 4, 6));
    const th = r1(tb - 0.6);
    const tabW = 14;
    const pitch = 24;
    const bw = pitch * 3 + 6,
      bd = 30;
    let base = keep(k.rrect(-bw / 2, 0, bw, bd, 4).extrude(tb));
    const marks: CrossSection[] = [];
    TEST_CLEARANCES.forEach((cl, i) => {
      const x = (i - 1) * pitch;
      const s = k.rect(x - tabW / 2 - cl, 17 - tp / 2 - cl, tabW + 2 * cl, tp + 2 * cl);
      base = keep(base.subtract(keep(keep(s.extrude(tb + 2)).translate([0, 0, -1]))));
      base = keep(base.subtract(keep(keep(keep(s.offset(0.5, 'Miter')).extrude(1)).translate([0, 0, tb - 0.5]))));
      for (let j = 0; j <= i; j++) marks.push(k.circle(x + (j - i / 2) * 3.4, 6.5, 1.2));
    });
    // Pernos para probar los objetos 3D (uno por holgura, junto a sus puntitos).
    const ch = 0.6;
    const peg = keep(
      w.Manifold.union([
        keep(keep(w.CrossSection.square([PEG, PEG], true)).extrude(PEG_H - ch)),
        keep(
          keep(keep(w.CrossSection.square([PEG, PEG], true)).extrude(ch, 0, 0, [(PEG - 2 * ch) / PEG, (PEG - 2 * ch) / PEG])).translate([
            0,
            0,
            PEG_H - ch,
          ]),
        ),
      ]),
    );
    base = keep(w.Manifold.union([base, ...TEST_CLEARANCES.map((_, i) => keep(peg.translate([(i - 1) * pitch + 8.5, 6.5, tb - 0.01])))]));
    const markM = keep(keep(k.union(...marks).extrude(DETAIL_H)).translate([0, 0, tb]));
    const tabBody = k.union(
      k.rrect(-12, 0, 24, 16, 3),
      k.poly([
        [-tabW / 2, 0.01],
        [-tabW / 2, -th + CHAMFER],
        [-tabW / 2 + CHAMFER, -th],
        [tabW / 2 - CHAMFER, -th],
        [tabW / 2, -th + CHAMFER],
        [tabW / 2, 0.01],
      ]),
    );
    const tabM = keep(tabBody.extrude(tp));
    // Tapón con hueco para el perno (holgura normal 0.2).
    const pk = PEG + 0.4;
    const cap = keep(
      keep(k.rrect(-7, -7, 14, 14, 3).extrude(7)).subtract(
        keep(
          w.Manifold.union([
            keep(w.Manifold.cube([pk, pk, PEG_H + 1.4], true).translate([0, 0, (PEG_H + 0.4 - 1) / 2])),
            keep(
              keep(keep(w.CrossSection.square([pk + 1, pk + 1], true)).extrude(0.5, 0, 0, [pk / (pk + 1), pk / (pk + 1)])).translate([0, 0, -0.001]),
            ),
          ]),
        ),
      ),
    );
    return [
      {
        id: 'prueba-base',
        file: 'prueba-encaje-base',
        label: 'Base de prueba',
        kind: 'test',
        layers: [
          { color: 'negro', mesh: toMesh(base) },
          { color: 'blanco', mesh: toMesh(markM) },
        ],
        size: [bw, bd, tb + PEG_H],
      },
      {
        id: 'prueba-pestana',
        file: 'prueba-encaje-pestana',
        label: 'Pestaña de prueba',
        kind: 'test',
        layers: [{ color: 'blanco', mesh: toMesh(tabM) }],
        size: [24, 16 + th, tp],
      },
      {
        id: 'prueba-tapon',
        file: 'prueba-encaje-tapon',
        label: 'Tapón para el perno (holgura 0.2)',
        kind: 'test',
        layers: [{ color: 'blanco', mesh: toMesh(cap) }],
        size: [14, 14, 7],
      },
    ];
  } finally {
    for (const o of tracked) {
      try {
        o.delete();
      } catch {
        /* */
      }
    }
  }
}
