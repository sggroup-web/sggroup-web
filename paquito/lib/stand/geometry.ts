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
  /** 'recuadro' = letrero con forma; 'letras' = solo las letras en 3D. */
  style: 'recuadro' | 'letras';
  /** Tipografía (id de FONTS en runtime.ts); la geometría recibe la letra ya cargada. */
  font: string;
  line3: string;
  /** Dónde va el QR: placa parada enfrente, en el letrero o acostado en la base. */
  qrPos: 'placa' | 'letrero' | 'base';
  /** Redes acostadas sobre la base (en relieve) en lugar de círculos parados. */
  socialsFlat: boolean;
  objects: ObjPlace[];
};

export type ObjSlot = 'frente-izq' | 'frente-der' | 'atras-izq' | 'atras-der';
export type ObjPlace = { id: string; slot: ObjSlot; dx: number; dy: number };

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
  slot: ObjSlot;
  label: string;
  type: 'peg' | 'slot';
  tilt: number;
  dx: number;
  dy: number;
  layers: ObjLayer[];
  /** Caja nominal (escala 1). */
  bb: { min: number[]; max: number[] };
};

type Rect = { name: string; x0: number; x1: number; y0: number; y1: number };

const SLOT_NAMES: Record<ObjSlot, string> = {
  'frente-izq': 'enfrente a la izquierda',
  'frente-der': 'enfrente a la derecha',
  'atras-izq': 'atrás a la izquierda',
  'atras-der': 'atrás a la derecha',
};

/** Figuras 2D del QR: placa (0..q de ancho, 0..qh de alto, centrada en x) con los cuadritos y el texto. */
function qrShapes(c: Ctx, url: string, label: string, q: number, qh: number) {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' });
  const N = qr.modules.size;
  const border = Math.max(2.5, (2 * q) / (N + 4));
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
  const ink: CrossSection[] = [c.keep(c.w.CrossSection.nonZero(rects))];
  if (label && qh > q + 1) {
    const lab = textShape(c, label);
    const lh = y0 - border * 1.4;
    ink.push(fit(c, lab, -side / 2, border * 0.7 + lh * 0.19, side, Math.max(2, lh * 0.62)).cs);
  }
  return { ink: c.k.union(...ink), mod };
}

/** Bloque de texto (renglones + ícono a la izquierda) a escala: renglón 1 mide `h1` de alto. */
function textBlock(c: Ctx, lines: string[], iconId: string | null, h1: number) {
  const out: CrossSection[] = [];
  const shapes = lines.map((t, i) => {
    const raw = textShape(c, t);
    const b = raw.bounds();
    const hh = i === 0 ? h1 : h1 * 0.6;
    const s = hh / (b.max[1] - b.min[1]);
    return { raw, w: (b.max[0] - b.min[0]) * s, h: hh };
  });
  const gapL = h1 * 0.3;
  const blockH = shapes.reduce((a, s) => a + s.h, 0) + gapL * Math.max(0, shapes.length - 1);
  const iconS = iconId ? Math.min(blockH, h1 * 1.6) : 0;
  const iconGap = iconId ? h1 * 0.3 : 0;
  const textW = Math.max(0, ...shapes.map((s) => s.w));
  let y = blockH;
  for (const s of shapes) {
    y -= s.h;
    out.push(fit(c, s.raw, iconS + iconGap, y, textW, s.h, 'left').cs);
    y -= gapL;
  }
  const icon_ = iconId ? icon(c, PRO_ICONS[iconId], iconS / 2, blockH / 2, iconS) : null;
  return { text: out.length ? c.k.union(...out) : null, icon: icon_, w: iconS + iconGap + textW, h: blockH };
}

function build(c: Ctx, p: StandParams): StandResult {
  const { k, keep, w } = c;
  const warnings: string[] = [];
  const theme = THEMES.find((t) => t.id === p.theme) ?? THEMES[THEMES.length - 1];
  const letras = p.style === 'letras';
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

  let qrPos = p.qr ? p.qrPos : null;
  if (letras && qrPos === 'letrero') {
    qrPos = 'placa';
    warnings.push('Con «solo letras» el QR no puede ir en el letrero: lo puse en una placa parada.');
  }
  const flatSoc = p.socialsFlat;

  // ── Objetos (se construyen a escala 1 y se escalan después) ──
  const g: G = { w, k, keep, text: (s) => textShape(c, s) };
  const objs: Obj[] = [];
  const used = new Set<ObjSlot>();
  for (const op of p.objects.slice(0, 4)) {
    const def = OBJECTS.find((o) => o.id === op.id);
    if (!def) continue;
    if (used.has(op.slot)) {
      warnings.push(`Ya hay un objeto ${SLOT_NAMES[op.slot]}: «${def.label}» no se agregó. Elige otro lugar.`);
      continue;
    }
    used.add(op.slot);
    const base = { id: op.id, slot: op.slot, label: def.label, dx: op.dx || 0, dy: op.dy || 0 };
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
      objs.push({ ...base, type: 'peg', tilt: def.printTiltX ?? 0, layers, bb });
    } else {
      const fo = flatObject(op.id, k, keep, 30);
      const b = fo.outline.bounds();
      objs.push({ ...base, type: 'slot', tilt: 0, layers: [], bb: { min: [b.min[0], -tp / 2, 0], max: [b.max[0], tp / 2, b.max[1]] } });
    }
  }
  const front = objs.filter((o) => o.slot.startsWith('frente'));
  const back = objs.filter((o) => o.slot.startsWith('atras'));
  let os = clamp(W * 0.2, 24, 54) / 30;
  const objW = (o: Obj) => (o.bb.max[0] - o.bb.min[0]) * os;
  const objD = (o: Obj) => (o.type === 'peg' ? (o.bb.max[1] - o.bb.min[1]) * os : tp + 6);
  const objHt = (o: Obj) => (o.type === 'slot' ? o.bb.max[2] : o.tilt ? o.bb.max[2] - o.bb.min[2] : o.bb.max[2]) * os;
  const sumW = (list: Obj[]) => list.reduce((a, o) => a + objW(o) + gap, 0);

  // ── Fila de enfrente: QR (placa parada o acostado) + redes (paradas o acostadas) entre los objetos de enfrente ──
  const Q_MIN = 30; // QR más chico ya no se escanea bien impreso
  const D_MIN = flatSoc ? 18 : 22;
  const frontQr = qrPos === 'placa' || qrPos === 'base';
  let avail = W - 2 * m - sumW(front);
  const need = frontQr ? Q_MIN : p.socials.length ? D_MIN : 0;
  if (front.length && avail < need) {
    const nominal = front.reduce((a, o) => a + (o.bb.max[0] - o.bb.min[0]), 0);
    os = Math.max(0.6, (W - 2 * m - need - front.length * gap) / nominal);
    avail = W - 2 * m - sumW(front);
    if (avail < need) warnings.push('La base es angosta para los objetos de enfrente y el QR: hazla más ancha o mueve un objeto atrás.');
  }
  const backAvail = W - 2 * m - sumW(back);
  if (backAvail < W * 0.4) warnings.push('Los objetos de atrás dejan poco espacio para el letrero: hazla más ancha o pasa un objeto adelante.');
  const socials = [...p.socials];
  const fits = (nn: number) => (frontQr ? Q_MIN : 0) + nn * D_MIN + Math.max(0, (frontQr ? 1 : 0) + nn - 1) * gap <= avail;
  while (socials.length && !fits(socials.length)) socials.pop();
  if (socials.length < p.socials.length)
    warnings.push(
      `Con una base de ${W} mm caben máximo ${socials.length} ${socials.length === 1 ? 'red' : 'redes'}${frontQr ? ' junto al QR' : ''}${front.length ? ' y los objetos de enfrente' : ''}. Haz la base más ancha, pon el QR en el letrero o mueve un objeto atrás.`,
    );
  const n = socials.length;
  const frontMax = panelH * 0.4;
  const labelK = p.qr && p.qrLabel.trim() ? 0.24 : 0;
  let q = !frontQr ? 0 : qrPos === 'placa' ? Math.max(Q_MIN, frontMax / (1 + labelK)) : clamp(W * 0.17, Q_MIN, 42);
  let d = !n ? 0 : flatSoc ? clamp(W * 0.12, D_MIN, 30) : Math.max(D_MIN, Math.min(frontMax * 0.8, 56));
  const count = (frontQr ? 1 : 0) + n;
  const gaps = Math.max(0, count - 1) * gap;
  const over = () => q + n * d + gaps > avail;
  if (n && over()) d = Math.max(Math.min(d, 26), (avail - gaps - q) / n);
  if (frontQr && over()) q = Math.max(Q_MIN, avail - gaps - n * d);
  if (n && over()) d = (avail - gaps - q) / n;
  q = r1(q);
  d = r1(d);
  const qh = r1(q * (1 + labelK));
  const frontH = Math.max(qrPos === 'placa' ? qh : 0, n && !flatSoc ? d : 0);
  if (frontH > panelH * 0.6 && panelH < range.max) {
    panelH = Math.min(range.max, Math.ceil(frontH / 0.55));
    warnings.push(`Subí el letrero a ${panelH} mm para que el QR y los círculos no tapen el nombre.`);
  }
  const frontObjH = front.reduce((a, o) => Math.max(a, objHt(o)), 0);
  const objH = objs.reduce((a, o) => Math.max(a, objHt(o)), 0);

  // ── Acomodo de fondo (y) ──
  const strip = p.baseText.trim() ? r1(clamp(W * 0.085, 9, 16)) : 0;
  const rowGap = r1(Math.max(7, W * 0.04));
  const fD = Math.max(
    (qrPos === 'placa' ? 1 : 0) + (n && !flatSoc ? 1 : 0) ? tp + 6 : 0,
    qrPos === 'base' ? qh + 4 : 0,
    n && flatSoc ? d + 4 : 0,
    ...front.map(objD),
  );
  const bD = Math.max(tp + 4, ...back.map(objD));
  let yF = m + strip + fD / 2;
  let yB = m + strip + fD + (fD ? rowGap : 0) + bD / 2;
  let D = yB + bD / 2 + m;
  const minD = Math.max(42, panelH * 0.42, W * 0.28);
  if (D < minD) {
    const extra = minD - D;
    if (fD) {
      yF += extra * 0.3;
      yB += extra * 0.6;
    } else yB += extra / 2;
    D = minD;
  }
  D = r1(D);
  yF = r1(yF);
  yB = r1(yB);

  const parts: Part[] = [];
  const slots: CrossSection[] = [];
  const slot = (x: number, y: number, tabW: number) => slots.push(k.rect(x - tabW / 2 - cl, y - tp / 2 - cl, tabW + 2 * cl, tp + 2 * cl));
  const pegs: [number, number][] = [];
  const rects: Rect[] = [];
  const baseLayers: { c: ColorKey; m: Manifold }[] = [];

  // ── Objetos: posición por lugar + ajuste fino ──
  let fl0 = -W / 2 + m,
    fr0 = W / 2 - m,
    bl0 = -W / 2 + m,
    br0 = W / 2 - m;
  const objPos = new Map<Obj, { x: number; y: number }>();
  for (const o of objs) {
    const ow = objW(o);
    let x0: number;
    if (o.slot === 'frente-izq') ((x0 = fl0), (fl0 += ow + gap));
    else if (o.slot === 'frente-der') ((x0 = fr0 - ow), (fr0 -= ow + gap));
    else if (o.slot === 'atras-izq') ((x0 = bl0), (bl0 += ow + gap));
    else ((x0 = br0 - ow), (br0 -= ow + gap));
    const yc = o.slot.startsWith('frente') ? yF : yB;
    let ox = x0 - o.bb.min[0] * os + o.dx;
    let oy = (o.type === 'peg' ? yc - ((o.bb.min[1] + o.bb.max[1]) / 2) * os : yc) + o.dy;
    // Que no se salga de la base.
    const minY = o.type === 'peg' ? o.bb.min[1] * os : -tp / 2;
    const maxY = o.type === 'peg' ? o.bb.max[1] * os : tp / 2;
    ox = clamp(ox, -W / 2 + 1 - o.bb.min[0] * os, W / 2 - 1 - o.bb.max[0] * os);
    oy = clamp(oy, 1 - minY, D - 1 - maxY);
    objPos.set(o, { x: ox, y: oy });
    rects.push({ name: `«${o.label}»`, x0: ox + o.bb.min[0] * os, x1: ox + o.bb.max[0] * os, y0: oy + minY, y1: oy + maxY });
  }

  // ── Letrero (recuadro con forma) o letras 3D ──
  const bcx = back.length ? (bl0 + br0) / 2 : 0;
  const low = Math.max(frontH ? frontH + Math.max(4, panelH * 0.05) : 0, front.length ? frontObjH * 0.9 : 0);
  const lines = [[p.title.trim(), p.name.trim()].filter(Boolean).join(' '), p.subtitle.trim(), (p.line3 ?? '').trim()].filter(Boolean);
  const hasIcon = p.icon !== 'ninguno' && !!PRO_ICONS[p.icon];
  const panelW = r1(Math.max(40, br0 - bl0));
  const zF = tp + DETAIL_H;
  let pieceTop = 0;
  let pieceW = 0;
  const th0 = theme.draw(k, letras ? 100 : panelW, panelH, low);
  if (!letras) {
    const panelTabW = r1(panelW * 0.62);
    const fl: FL[] = [
      { c: bodyColor(theme.id), cs: k.union(th0.outline, tab(c, panelTabW, th)), z: 0, h: tp },
      { c: th0.face.c, cs: th0.face.cs, z: tp, h: DETAIL_H },
      ...th0.layers.filter((l) => !l.avoidText).map((l) => ({ c: l.c, cs: l.cs, z: tp + (l.z ?? 0), h: l.h ?? DETAIL_H })),
    ];
    const A = { ...th0.area };
    const ink: CrossSection[] = [];
    // QR en el letrero: a la derecha del área de texto.
    if (qrPos === 'letrero') {
      const areaH = A.y1 - A.y0;
      let qs = Math.min(areaH / (1 + labelK), (A.x1 - A.x0) * 0.34);
      if (qs < 26) {
        qs = Math.min((A.x1 - A.x0) * 0.34, 26);
        warnings.push('El QR del letrero queda chico: sube la altura del letrero o quita objetos/redes de enfrente.');
      }
      const qsh = qs * (1 + labelK);
      const qx = A.x1 - qs / 2;
      const qy = A.y0 + (areaH - qsh) / 2;
      const shp = qrShapes(c, p.qrUrl, labelK ? p.qrLabel.trim() : '', qs, qsh);
      const plate = keep(k.rrect(-qs / 2, 0, qs, qsh, Math.min(2.5, qs * 0.06)).translate([qx, qy]));
      fl.push({ c: 'blanco', cs: plate, z: tp, h: DETAIL_H });
      fl.push({ c: 'negro', cs: keep(shp.ink.translate([qx, qy])), z: zF, h: DETAIL_H });
      ink.push(plate);
      if (shp.mod < 0.8) warnings.push(`Los cuadritos del QR miden ${shp.mod.toFixed(2)} mm: imprime el letrero con capa de 0.12–0.16 mm.`);
      A.x1 -= qs + Math.max(5, qs * 0.15);
    }
    const areaH = A.y1 - A.y0;
    const areaW = A.x1 - A.x0;
    if (areaH < 12) warnings.push('Queda poco espacio para el nombre: sube la altura del letrero o quita el QR/objetos de enfrente.');
    if (lines.length && areaH > 2 && areaW > 6) {
      // Tamaño del renglón 1 que cabe en el área.
      const unit = textBlock(c, lines, hasIcon ? p.icon : null, 10);
      const s = Math.min(areaW / unit.w, areaH / unit.h, (areaH * (lines.length === 1 ? 0.62 : 1)) / unit.h);
      const blk = textBlock(c, lines, hasIcon ? p.icon : null, 10 * s);
      const ox = hasIcon ? A.x0 : A.x0 + (areaW - blk.w) / 2;
      const oy = A.y0 + (areaH - blk.h) / 2;
      if (10 * s < 6) warnings.push('El nombre queda con letras chicas: acórtalo o haz el letrero más alto.');
      if (blk.text) {
        const t = keep(blk.text.translate([ox, oy]));
        fl.push({ c: th0.text, cs: t, z: zF, h: DETAIL_H });
        ink.push(t);
      }
      if (blk.icon) {
        const ic = keep(blk.icon.translate([ox, oy]));
        fl.push({ c: th0.icon, cs: ic, z: zF, h: DETAIL_H });
        ink.push(ic);
      }
    } else if (hasIcon && areaH > 6) {
      const s = Math.min(areaH, areaW) * 0.86;
      const ic = icon(c, PRO_ICONS[p.icon], (A.x0 + A.x1) / 2, A.y0 + areaH / 2, s);
      fl.push({ c: th0.icon, cs: ic, z: zF, h: DETAIL_H });
      ink.push(ic);
    }
    // Alrededor de las letras no van rayas ni cuadrícula (recuadro limpio por figura).
    const halo = ink.length
      ? k.union(
          ...ink.map((cs) => {
            const b = cs.bounds();
            return k.rrect(b.min[0] - 2.5, b.min[1] - 2, b.max[0] - b.min[0] + 5, b.max[1] - b.min[1] + 4, 1.5);
          }),
        )
      : null;
    // Las capas que esquivan el texto van antes que el texto y el QR (para que ellos ganen donde se toquen).
    const avoid = th0.layers
      .filter((l) => l.avoidText)
      .map((l) => ({ c: l.c, cs: halo ? k.sub(l.cs, halo) : l.cs, z: tp + (l.z ?? 0), h: l.h ?? DETAIL_H }));
    fl.splice(2 + th0.layers.filter((l) => !l.avoidText).length, 0, ...avoid);
    parts.push(
      flatPart(c, {
        id: 'letrero',
        file: '2-letrero',
        label: `Letrero (${theme.label.toLowerCase()})`,
        kind: 'panel',
        layers: fl,
        place: standMatrix(bcx, yB, tp, tb),
      }),
    );
    slot(bcx, yB, panelTabW);
    pieceTop = th0.outline.bounds().max[1];
    pieceW = panelW;
  } else {
    // Solo letras 3D: el texto con un contorno que las une (puntos y acentos incluidos) y una barra abajo con pestaña.
    // Con letras sueltas los objetos van a los lados: la barra solo sube lo necesario para librar lo que está parado enfrente.
    const barH = Math.max(Math.min(7, panelH * 0.08), frontH ? frontH + 3 : 0);
    const unit = textBlock(c, lines.length ? lines : ['Nombre'], hasIcon ? p.icon : null, 10);
    // k (contorno) ≈ 0.12 del alto del renglón 1.
    const s = Math.min(panelW / (unit.w + 2.4), Math.max(4, panelH - barH) / (unit.h + 1.8));
    const h1 = 10 * s;
    const kk = Math.max(2, h1 * 0.12);
    const blk = textBlock(c, lines.length ? lines : ['Nombre'], hasIcon ? p.icon : null, h1);
    const ox = -blk.w / 2;
    const oy = barH;
    const ink = [blk.text, blk.icon].filter(Boolean).map((cs) => keep(cs!.translate([ox, oy])));
    const blob = k.offset(k.offset(k.union(...ink), kk * 1.6), -kk * 0.6);
    const barW = Math.max(blk.w * 0.6, 30);
    const outline = k.union(blob, k.rrect(-barW / 2, 0, barW, barH + kk, Math.min(3, barH / 2)));
    const tabW = r1(Math.min(barW * 0.62, panelW * 0.62));
    const fl: FL[] = [{ c: th0.face.c, cs: k.union(outline, tab(c, tabW, th)), z: 0, h: tp }];
    if (blk.text) fl.push({ c: th0.text, cs: ink[0], z: tp, h: 1.6 });
    if (blk.icon) fl.push({ c: th0.icon, cs: ink[blk.text ? 1 : 0], z: tp, h: 1.6 });
    if (h1 < 8) warnings.push('Las letras quedan chicas: acorta el texto, sube la altura o haz la base más ancha.');
    parts.push(flatPart(c, { id: 'letrero', file: '2-letras', label: 'Letras 3D', kind: 'panel', layers: fl, place: standMatrix(bcx, yB, tp, tb) }));
    slot(bcx, yB, tabW);
    const ob = outline.bounds();
    pieceTop = ob.max[1];
    pieceW = ob.max[0] - ob.min[0];
  }
  rects.push({ name: letras ? 'las letras' : 'el letrero', x0: bcx - pieceW / 2, x1: bcx + pieceW / 2, y0: yB - tp / 2, y1: yB + tp / 2 });

  // ── Objetos: piezas ──
  for (const o of objs) {
    const { x: ox, y: oy } = objPos.get(o)!;
    const num = objs.indexOf(o) + 1;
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
          place: standMatrix(ox, oy, tp, tb),
        }),
      );
      slot(ox, oy, tabW);
      continue;
    }
    const pk = PEG + 2 * cl;
    const pocket = keep(
      w.Manifold.union([
        keep(w.Manifold.cube([pk, pk, PEG_H + 0.4 + 1], true).translate([0, 0, (PEG_H + 0.4 - 1) / 2])),
        // Boca con chaflán para que entre aunque la primera capa quede un poco aplastada.
        keep(keep(keep(w.CrossSection.square([pk + 1, pk + 1], true)).extrude(0.5, 0, 0, [pk / (pk + 1), pk / (pk + 1)])).translate([0, 0, -0.001])),
      ]),
    );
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
    const a = (o.tilt * Math.PI) / 180;
    const ca = Math.cos(a),
      sa = Math.sin(a);
    const printed = fin.map((f) => ({ c: f.c, m: o.tilt ? keep(f.m.rotate([o.tilt, 0, 0])) : f.m }));
    const bbP = { min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] };
    for (const f of printed) {
      const b = f.m.boundingBox();
      for (let ax = 0; ax < 3; ax++) {
        bbP.min[ax] = Math.min(bbP.min[ax], b.min[ax]);
        bbP.max[ax] = Math.max(bbP.max[ax], b.max[ax]);
      }
    }
    const dz = -bbP.min[2];
    const layers: Layer[] = printed.map((f) => ({ color: f.c, mesh: toMesh(dz ? keep(f.m.translate([0, 0, dz])) : f.m) }));
    // Impreso = R·armado + (0,0,dz)  →  armado = Rᵀ·(impreso − (0,0,dz)) + (ox, oy, tb)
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
  let x = (fl0 + fr0) / 2 - frontW / 2;
  if (frontQr) {
    const cx = x + q / 2;
    const shp = qrShapes(c, p.qrUrl, labelK ? p.qrLabel.trim() : '', q, qh);
    if (shp.mod < 0.8) warnings.push(`Los cuadritos del QR miden ${shp.mod.toFixed(2)} mm: imprime el QR con boquilla 0.4 y capa de 0.12–0.16 mm.`);
    if (qrPos === 'placa') {
      const qTab = r1(q * 0.5);
      const qbody = k.union(k.rrect(-q / 2, 0, q, qh, Math.min(4, q * 0.08)), tab(c, qTab, th));
      parts.push(
        flatPart(c, {
          id: 'qr',
          file: '3-qr',
          label: 'Placa QR',
          kind: 'qr',
          layers: [
            { c: 'blanco', cs: qbody, z: 0, h: tp },
            { c: 'negro', cs: shp.ink, z: tp, h: DETAIL_H },
          ],
          place: standMatrix(cx, yF, tp, tb),
        }),
      );
      slot(cx, yF, qTab);
      rects.push({ name: 'el QR', x0: cx - q / 2, x1: cx + q / 2, y0: yF - tp / 2, y1: yF + tp / 2 });
    } else {
      // QR acostado sobre la base (se lee de arriba).
      const y0 = yF - qh / 2;
      baseLayers.push({ c: 'blanco', m: extrude(c, keep(k.rrect(-q / 2, 0, q, qh, Math.min(3, q * 0.06)).translate([cx, y0])), 1, tb - 0.01) });
      baseLayers.push({ c: 'negro', m: extrude(c, keep(shp.ink.translate([cx, y0])), DETAIL_H, tb + 1 - 0.01) });
      rects.push({ name: 'el QR', x0: cx - q / 2, x1: cx + q / 2, y0, y1: y0 + qh });
    }
    x += q + gap;
  }
  socials.forEach((sid, i) => {
    const cx = x + d / 2;
    if (flatSoc) {
      // Acostadas: círculo en relieve sobre la base con el ícono encima.
      const disc = k.circle(cx, yF, d / 2);
      const ring = k.sub(k.offset(disc, -Math.max(1.1, d * 0.04)), k.offset(disc, -Math.max(2.2, d * 0.08)));
      baseLayers.push({ c: theme.disc, m: extrude(c, disc, 1.2, tb - 0.01) });
      baseLayers.push({ c: theme.discIcon, m: extrude(c, k.union(icon(c, SOCIAL_ICONS[sid], cx, yF, d * 0.56), ring), DETAIL_H, tb + 1.2 - 0.01) });
      rects.push({ name: `la red ${i + 1}`, x0: cx - d / 2, x1: cx + d / 2, y0: yF - d / 2, y1: yF + d / 2 });
    } else {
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
      rects.push({ name: `el círculo ${i + 1}`, x0: cx - d / 2, x1: cx + d / 2, y0: yF - tp / 2, y1: yF + tp / 2 });
    }
    x += d + gap;
  });

  // ── Choques de los objetos movidos ──
  const objRects = rects.filter((r) => r.name.startsWith('«'));
  const hitR = (a: Rect, b: Rect) => a.x0 < b.x1 - 0.2 && b.x0 < a.x1 - 0.2 && a.y0 < b.y1 - 0.2 && b.y0 < a.y1 - 0.2;
  for (const o of objRects)
    for (const r of rects)
      if (r !== o && hitR(o, r) && !(r.name.startsWith('«') && rects.indexOf(r) < rects.indexOf(o)))
        warnings.push(`${o.name} se encima con ${r.name}: muévelo con los controles de «Mover».`);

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
  if (strip) {
    const t = textShape(c, p.baseText.trim());
    const f = fit(c, t, -W / 2 + m, m * 0.6, W - 2 * m, strip * 0.66);
    if (f.h < 4) warnings.push('El texto de la base queda chico: acórtalo.');
    baseLayers.push({ c: theme.baseText, m: extrude(c, f.cs, DETAIL_H, tb - 0.01) });
  }
  const byColor = new Map<ColorKey, Manifold[]>([[theme.base, [base]]]);
  for (const l of baseLayers) byColor.set(l.c, [...(byColor.get(l.c) ?? []), l.m]);
  const bl: Layer[] = [];
  // El cuerpo de la base cede donde va algo de otro color encima (las capas de color se hunden 0.01 mm).
  for (const [color, ms] of byColor) {
    let mm = ms.length > 1 ? keep(w.Manifold.union(ms)) : ms[0];
    if (color === theme.base) {
      const others = baseLayers.filter((l) => l.c !== theme.base).map((l) => l.m);
      if (others.length) mm = keep(mm.subtract(keep(w.Manifold.union(others))));
    }
    bl.push({ color, mesh: toMesh(mm) });
  }
  const hasRelief = baseLayers.length > 0;
  parts.unshift({
    id: 'base',
    file: '1-base',
    label: 'Base',
    kind: 'base',
    layers: bl,
    size: [W, D, r1(tb + (pegs.length ? PEG_H : hasRelief ? 2 : 0))],
  });

  return {
    parts,
    warnings: [...new Set(warnings)],
    dims: {
      W,
      D,
      tb,
      tp,
      panelH,
      panelW: r1(pieceW),
      frontH,
      objH: r1(objH),
      minPanelH: range.min,
      maxPanelH: range.max,
      totalH: r1(tb + Math.max(pieceTop, objH)),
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
