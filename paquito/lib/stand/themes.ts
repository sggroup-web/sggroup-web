import type { CrossSection } from 'manifold-3d';
import type { Kit } from './icons';
import type { ColorKey } from './palette';

/**
 * Formas del letrero por profesión. Cada tema dibuja (en 2D, acostado) la silueta del letrero y sus capas de color.
 * Coordenadas: x ∈ [−w/2, w/2], y ∈ [0, h] (y = 0 es donde se apoya en la base). `low` es hasta dónde lo tapan el QR,
 * los círculos y los objetos de enfrente.
 * Capas: z = altura sobre la cara del letrero (0 = encima del cuerpo), h = grosor (0.8 por defecto).
 * La "cara" (face) es la capa donde van las letras: siempre va en z = 0 con 0.8 de grosor.
 */

export type ThemeLayer = { c: ColorKey; cs: CrossSection; z?: number; h?: number; avoidText?: boolean };

export type ThemeOut = {
  outline: CrossSection;
  face: { c: ColorKey; cs: CrossSection };
  layers: ThemeLayer[];
  area: { x0: number; x1: number; y0: number; y1: number };
  text: ColorKey;
  icon: ColorKey;
};

export type ThemeDef = {
  id: string;
  label: string;
  base: ColorKey;
  baseText: ColorKey;
  disc: ColorKey;
  discIcon: ColorKey;
  draw: (k: Kit, w: number, h: number, low: number) => ThemeOut;
};

const inset = (w: number) => Math.max(4.5, w * 0.042);

export const THEMES: ThemeDef[] = [
  {
    id: 'pizarron',
    label: 'Pizarrón',
    base: 'madera',
    baseText: 'verdeOscuro',
    disc: 'verdeOscuro',
    discIcon: 'blanco',
    draw: (k, w, h, low) => {
      const f = inset(w) * 1.15;
      const outline = k.rrect(-w / 2, 0, w, h, Math.min(5, h * 0.05));
      const board = k.rrect(-w / 2 + f, f, w - 2 * f, h - 2 * f, 1.5);
      const screws = k.union(
        ...[
          [-1, 1],
          [1, 1],
        ].map(([sx]) => k.circle(sx * (w / 2 - f / 2), h - f / 2, Math.min(1.3, f * 0.22))),
      );
      // Gis y borrador en la repisa de arriba a la derecha.
      const chalk = k.rrect(w / 2 - f - w * 0.2, h - f * 0.78, w * 0.07, f * 0.42, f * 0.2);
      const eraser = k.rrect(w / 2 - f - w * 0.11, h - f * 0.85, w * 0.08, f * 0.55, f * 0.12);
      return {
        outline,
        face: { c: 'verdeOscuro', cs: board },
        layers: [
          { c: 'cafe', cs: screws },
          { c: 'blanco', cs: chalk },
          { c: 'rojo', cs: eraser },
        ],
        area: { x0: -w / 2 + f * 1.8, x1: w / 2 - f * 1.8, y0: Math.max(low, f * 1.6), y1: h - f * 1.9 },
        text: 'blanco',
        icon: 'rojo',
      };
    },
  },
  {
    id: 'portapapeles',
    label: 'Portapapeles',
    base: 'azulMarino',
    baseText: 'blanco',
    disc: 'blanco',
    discIcon: 'azul',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const ch = Math.max(9, Math.min(18, h * 0.15));
      const cw = w * 0.34;
      const boardH = h - ch * 0.45;
      const board = k.rrect(-w / 2, 0, w, boardH, Math.min(7, w * 0.04));
      const clipOut = k.rrect(-cw / 2, h - ch, cw, ch, ch * 0.32);
      const outline = k.union(board, clipOut);
      const paper = k.rrect(-w / 2 + f, f, w - 2 * f, boardH - f - ch * 0.62, 1.2);
      const clip = k.sub(k.union(clipOut, k.rrect(-cw * 0.62, h - ch * 1.08, cw * 1.24, ch * 0.5, ch * 0.16)), k.circle(0, h - ch * 0.42, ch * 0.18));
      const lines: CrossSection[] = [];
      const top = boardH - ch * 0.62 - f * 1.6;
      for (let y = top; y > Math.max(low, f) + 2; y -= Math.max(6, h * 0.075)) lines.push(k.rect(-w / 2 + f * 1.8, y, w - 3.6 * f, 0.9));
      return {
        outline,
        face: { c: 'blanco', cs: paper },
        layers: [
          { c: 'plata', cs: clip, h: 1.6 },
          ...(lines.length ? [{ c: 'celeste' as ColorKey, cs: k.union(...lines), z: 0.8, h: 0.4, avoidText: true }] : []),
        ],
        area: { x0: -w / 2 + f * 2, x1: w / 2 - f * 2, y0: Math.max(low, f * 1.5), y1: boardH - ch * 0.62 - f * 1.2 },
        text: 'azulMarino',
        icon: 'rojo',
      };
    },
  },
  {
    id: 'muela',
    label: 'Muela',
    base: 'celeste',
    baseText: 'azul',
    disc: 'blanco',
    discIcon: 'azul',
    draw: (k, w, h, low) => {
      const f = inset(w) * 0.8;
      const rb = Math.min(w * 0.27, h * 0.3);
      const crownTop = h - rb * 0.55;
      const crown = k.rrect(-w / 2, h * 0.3, w, crownTop - h * 0.3, rb * 0.6);
      const bumps = k.union(k.circle(-w / 2 + rb * 1.05, h - rb, rb), k.circle(w / 2 - rb * 1.05, h - rb, rb));
      const roots = k.union(
        k.rrect(-w * 0.44, 0, w * 0.34, h * 0.5, w * 0.08),
        k.rrect(w * 0.1, 0, w * 0.34, h * 0.5, w * 0.08),
        k.rect(-w * 0.36, 0, w * 0.72, h * 0.36),
      );
      const outline = k.union(crown, bumps, roots);
      const face = k.offset(outline, -f);
      const star = (cx: number, cy: number, r: number) =>
        k.poly(
          Array.from({ length: 8 }, (_, i) => {
            const a = (i * Math.PI) / 4 + Math.PI / 8;
            const rr = i % 2 ? r * 0.34 : r;
            return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as [number, number];
          }),
        );
      const s = Math.min(w, h) * 0.06;
      const stars = k.union(star(w / 2 - rb * 1.05, h - rb * 0.95, s), star(w / 2 - rb * 1.05 - s * 2.2, h - rb * 1.45, s * 0.6));
      return {
        outline,
        face: { c: 'blanco', cs: face },
        layers: [{ c: 'amarillo', cs: stars, z: 0.8, avoidText: true }],
        area: { x0: -w / 2 + f * 2.2, x1: w / 2 - f * 2.2, y0: Math.max(low, h * 0.34), y1: crownTop - f * 1.6 },
        text: 'azul',
        icon: 'celeste',
      };
    },
  },
  {
    id: 'plano',
    label: 'Plano azul',
    base: 'gris',
    baseText: 'amarillo',
    disc: 'azul',
    discIcon: 'blanco',
    draw: (k, w, h, low) => {
      const f = inset(w) * 0.8;
      const outline = k.rrect(-w / 2, 0, w, h, 2);
      const sheet = k.rect(-w / 2 + f, f, w - 2 * f, h - 2 * f);
      const g = Math.max(7, w * 0.055);
      const lines: CrossSection[] = [];
      for (let x = -w / 2 + f + g; x < w / 2 - f - 1; x += g) lines.push(k.rect(x - 0.35, f, 0.7, h - 2 * f));
      for (let y = f + g; y < h - f - 1; y += g) lines.push(k.rect(-w / 2 + f, y - 0.35, w - 2 * f, 0.7));
      const rv = Math.min(1.6, f * 0.32);
      const rivets = k.union(
        k.circle(-w / 2 + f / 2, h - f / 2, rv),
        k.circle(w / 2 - f / 2, h - f / 2, rv),
        k.circle(-w / 2 + f / 2, f / 2, rv),
        k.circle(w / 2 - f / 2, f / 2, rv),
      );
      return {
        outline,
        face: { c: 'azul', cs: sheet },
        layers: [
          { c: 'celeste', cs: k.union(...lines), z: 0.8, h: 0.4, avoidText: true },
          { c: 'plata', cs: rivets },
        ],
        area: { x0: -w / 2 + f * 2, x1: w / 2 - f * 2, y0: Math.max(low, f * 1.6), y1: h - f * 1.8 },
        text: 'blanco',
        icon: 'amarillo',
      };
    },
  },
  {
    id: 'casa',
    label: 'Casa',
    base: 'verde',
    baseText: 'blanco',
    disc: 'blanco',
    discIcon: 'terracota',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const roofH = Math.min(h * 0.22, w * 0.15);
      const wallTop = h - roofH;
      const ww = w * 0.9;
      const walls = k.rect(-ww / 2, 0, ww, wallTop + 1);
      const roof = k.poly([
        [-w / 2, wallTop - f * 0.6],
        [w / 2, wallTop - f * 0.6],
        [w * 0.08, h],
        [-w * 0.08, h],
      ]);
      const chim = k.rect(w * 0.24, wallTop, w * 0.07, roofH * 0.85);
      const outline = k.union(walls, roof, chim);
      const wall = k.rect(-ww / 2 + f, f, ww - 2 * f, wallTop - 2 * f);
      const roofIn = k.sub(roof, k.rect(-w, -h, 2 * w, wallTop - f * 0.6 + h));
      const win = Math.min(roofH * 0.34, w * 0.06);
      return {
        outline,
        face: { c: 'blanco', cs: wall },
        layers: [
          { c: 'terracota', cs: k.union(roofIn, k.rect(w * 0.24, wallTop + 0.5, w * 0.07, roofH * 0.85 - 0.5)) },
          { c: 'celeste', cs: k.circle(0, wallTop + roofH * 0.38, win), z: 0.8 },
        ],
        area: { x0: -ww / 2 + f * 1.8, x1: ww / 2 - f * 1.8, y0: Math.max(low, f * 1.4), y1: wallTop - f * 1.15 },
        text: 'azulMarino',
        icon: 'terracota',
      };
    },
  },
  {
    id: 'templo',
    label: 'Juzgado',
    base: 'azulMarino',
    baseText: 'dorado',
    disc: 'hueso',
    discIcon: 'azulMarino',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const pedH = Math.min(h * 0.2, w * 0.15);
      const archH = Math.max(4, h * 0.05);
      const bodyTop = h - pedH;
      const steps = k.union(k.rect(-w / 2, 0, w, h * 0.05), k.rect(-w * 0.47, 0, w * 0.94, h * 0.1));
      const body = k.rect(-w * 0.44, 0, w * 0.88, bodyTop);
      const arch = k.rect(-w * 0.48, bodyTop - archH, w * 0.96, archH);
      const ped = k.poly([
        [-w * 0.5, bodyTop - 0.5],
        [w * 0.5, bodyTop - 0.5],
        [0, h],
      ]);
      const outline = k.union(steps, body, arch, ped);
      const colW = Math.max(5, w * 0.05);
      const cols: CrossSection[] = [];
      for (const sx of [-1, 1])
        for (const j of [0]) {
          const cx = sx * (w * 0.4 - j * colW * 1.6);
          cols.push(k.rect(cx - colW / 2, h * 0.1, colW, bodyTop - archH - h * 0.1));
        }
      const pedIn = k.poly([
        [-w * 0.4, bodyTop + f * 0.4],
        [w * 0.4, bodyTop + f * 0.4],
        [0, h - f * 0.9],
      ]);
      const x0 = w * 0.4 - colW / 2 - f * 0.6;
      return {
        outline,
        face: { c: 'hueso', cs: k.rect(-x0, h * 0.1, 2 * x0, bodyTop - archH - h * 0.1) },
        layers: [
          { c: 'blanco', cs: k.union(...cols) },
          { c: 'dorado', cs: k.union(k.rect(-w * 0.47, bodyTop - archH + 0.6, w * 0.94, archH - 1.2), pedIn) },
        ],
        area: { x0: -x0 + f * 0.6, x1: x0 - f * 0.6, y0: Math.max(low, h * 0.14), y1: bodyTop - archH - f * 0.5 },
        text: 'azulMarino',
        icon: 'dorado',
      };
    },
  },
  {
    id: 'calculadora',
    label: 'Calculadora',
    base: 'gris',
    baseText: 'blanco',
    disc: 'blanco',
    discIcon: 'gris',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const outline = k.rrect(-w / 2, 0, w, h, Math.min(9, w * 0.06));
      const kh = Math.max(5, h * 0.08);
      const keysY = h - f - kh;
      const screen = k.rrect(-w / 2 + f, f, w - 2 * f, keysY - f * 1.6, 2);
      const keysW: CrossSection[] = [];
      const keysO: CrossSection[] = [];
      const n = Math.max(4, Math.round(w / 22));
      const kw = (w - 2 * f - (n - 1) * f * 0.6) / n;
      for (let i = 0; i < n; i++) (i === n - 1 ? keysO : keysW).push(k.rrect(-w / 2 + f + i * (kw + f * 0.6), keysY, kw, kh, Math.min(2, kh * 0.3)));
      return {
        outline,
        face: { c: 'verdeClaro', cs: screen },
        layers: [
          { c: 'blanco', cs: k.union(...keysW), h: 1.2 },
          { c: 'naranja', cs: k.union(...keysO), h: 1.2 },
        ],
        area: { x0: -w / 2 + f * 1.9, x1: w / 2 - f * 1.9, y0: Math.max(low, f * 1.6), y1: keysY - f * 1.3 },
        text: 'negro',
        icon: 'azulMarino',
      };
    },
  },
  {
    id: 'nube',
    label: 'Nube',
    base: 'lila',
    baseText: 'morado',
    disc: 'blanco',
    discIcon: 'morado',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const R = Math.min(h * 0.3, w * 0.2);
      const outline = k.union(
        k.rrect(-w / 2, 0, w, h - R * 0.9, Math.min(h * 0.25, 22)),
        k.circle(-w * 0.22, h - R * 1.1, R),
        k.circle(w * 0.06, h - R, R),
        k.circle(w * 0.3, h - R * 1.35, R * 0.8),
        k.circle(-w * 0.4, h - R * 1.55, R * 0.7),
      );
      const face = k.offset(outline, -f);
      const heart = (cx: number, cy: number, s: number) =>
        k.union(
          k.circle(cx - s * 0.5, cy, s * 0.55),
          k.circle(cx + s * 0.5, cy, s * 0.55),
          k.poly([
            [cx - s * 1.02, cy - s * 0.15],
            [cx + s * 1.02, cy - s * 0.15],
            [cx, cy - s * 1.25],
          ]),
        );
      const s = Math.min(w, h) * 0.04;
      return {
        outline,
        face: { c: 'blanco', cs: face },
        layers: [
          { c: 'rosa', cs: k.union(heart(w * 0.06, h - R * 0.95, s), heart(w * 0.06 + s * 3, h - R * 1.25, s * 0.7)), z: 0.8, avoidText: true },
        ],
        area: { x0: -w / 2 + f * 2, x1: w / 2 - f * 2, y0: Math.max(low, f * 1.5), y1: h - R * 0.45 - f * 1.2 },
        text: 'morado',
        icon: 'rosa',
      };
    },
  },
  {
    id: 'hueso',
    label: 'Hueso',
    base: 'cafe',
    baseText: 'hueso',
    disc: 'hueso',
    discIcon: 'cafe',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const rb = Math.min(h * 0.2, w * 0.1);
      const xe = w / 2 - rb;
      const bar = k.rect(-xe, 0, 2 * xe, h - rb * 0.7);
      const ends = k.union(
        k.circle(-xe, h - rb, rb),
        k.circle(xe, h - rb, rb),
        k.circle(-xe - rb * 0.1, h - rb * 2.7, rb),
        k.circle(xe + rb * 0.1, h - rb * 2.7, rb),
        k.rect(-xe - rb, 0, rb, h - rb * 2.7),
        k.rect(xe, 0, rb, h - rb * 2.7),
      );
      const outline = k.union(bar, ends);
      const paw = (cx: number, cy: number, s: number) =>
        k.union(
          k.ellipse(cx, cy - s * 0.25, s * 0.55, s * 0.45),
          k.circle(cx - s * 0.55, cy + s * 0.25, s * 0.2),
          k.circle(cx - s * 0.2, cy + s * 0.55, s * 0.2),
          k.circle(cx + s * 0.2, cy + s * 0.55, s * 0.2),
          k.circle(cx + s * 0.55, cy + s * 0.25, s * 0.2),
        );
      const ps = rb * 0.9;
      return {
        outline,
        face: { c: 'hueso', cs: k.offset(outline, -0.01) },
        layers: [{ c: 'cafe', cs: k.union(paw(-xe, h - rb * 1.1, ps), paw(xe, h - rb * 1.1, ps)), avoidText: true }],
        area: { x0: -xe + rb * 1.1, x1: xe - rb * 1.1, y0: Math.max(low, f), y1: h - rb * 0.7 - f * 1.4 },
        text: 'cafe',
        icon: 'cafe',
      };
    },
  },
  {
    id: 'tabla',
    label: 'Tabla de cocina',
    base: 'blanco',
    baseText: 'rojo',
    disc: 'madera',
    discIcon: 'cafe',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const hh = Math.max(12, h * 0.18);
      const bh = h - hh * 0.75;
      const board = k.rrect(-w / 2, 0, w, bh, Math.min(12, w * 0.07));
      const handle = k.sub(
        k.rrect(-w * 0.13, bh - hh * 0.6, w * 0.26, hh * 1.35, hh * 0.5),
        k.rrect(-w * 0.07, bh + hh * 0.05, w * 0.14, hh * 0.35, hh * 0.17),
      );
      const outline = k.union(board, handle);
      const face = k.rrect(-w / 2 + f, f, w - 2 * f, bh - 2 * f, Math.min(8, w * 0.05));
      const grain: CrossSection[] = [];
      const step = Math.max(7, h * 0.09);
      for (let y = f + step * 0.6; y < bh - f - 1; y += step) grain.push(k.rect(-w / 2 + f * 1.6, y, w - 3.2 * f, 0.8));
      const checks: CrossSection[] = [];
      const cs = Math.max(3, w * 0.02);
      for (let i = 0; i < Math.floor((w * 0.5) / cs); i++) checks.push(k.rect(-w * 0.25 + i * cs, bh - f * 0.85, cs / 2, f * 0.5));
      return {
        outline,
        face: { c: 'madera', cs: face },
        layers: [
          { c: 'cafe', cs: k.union(...grain), z: 0.8, h: 0.4, avoidText: true },
          { c: 'rojo', cs: k.union(...checks) },
        ],
        area: { x0: -w / 2 + f * 2, x1: w / 2 - f * 2, y0: Math.max(low, f * 1.4), y1: bh - f * 1.8 },
        text: 'cafe',
        icon: 'blanco',
      };
    },
  },
  {
    id: 'camara',
    label: 'Cámara',
    base: 'negro',
    baseText: 'plata',
    disc: 'negro',
    discIcon: 'blanco',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const bh = h * 0.88;
      const body = k.rrect(-w / 2, 0, w, bh, Math.min(10, w * 0.06));
      const hump = k.rrect(-w * 0.16, bh - 4, w * 0.32, h - bh + 4, Math.min(5, w * 0.03));
      const btn = k.rrect(w * 0.28, bh - 3, w * 0.09, (h - bh) * 0.7 + 3, 1.5);
      const outline = k.union(body, hump, btn);
      const face = k.rrect(-w / 2 + f, f, w - 2 * f, bh - 2 * f, Math.min(6, w * 0.04));
      const lr = Math.min((h - bh) * 0.6, w * 0.05);
      return {
        outline,
        face: { c: 'negro', cs: face },
        layers: [
          { c: 'plata', cs: k.sub(hump, k.rect(-w, -h, 2 * w, bh + h)) },
          { c: 'plata', cs: k.rect(-w / 2 + f, bh - f * 1.5, w - 2 * f, 1.2), z: 0.8, h: 0.4, avoidText: true },
          { c: 'rojo', cs: k.sub(btn, k.rect(-w, -h, 2 * w, bh + h)) },
          { c: 'celeste', cs: k.circle(0, bh + (h - bh) * 0.5, lr) },
          { c: 'blanco', cs: k.rrect(-w / 2 + f * 1.4, bh - f * 1.3, w * 0.08, f * 0.7, 0.8), z: 0.8 },
        ],
        area: { x0: -w / 2 + f * 2, x1: w / 2 - f * 2, y0: Math.max(low, f * 1.4), y1: bh - f * 1.9 },
        text: 'blanco',
        icon: 'rojo',
      };
    },
  },
  {
    id: 'tienda',
    label: 'Tiendita',
    base: 'rojo',
    baseText: 'blanco',
    disc: 'blanco',
    discIcon: 'rojo',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const n = Math.max(8, Math.round(w / 15) & ~1);
      const sw = w / n;
      const awTop = h - Math.max(3, h * 0.04);
      const awBot = h * 0.86;
      const store = k.rect(-w * 0.46, 0, w * 0.92, awBot + 1);
      const awning = k.poly([
        [-w / 2, awBot],
        [w / 2, awBot],
        [w * 0.46, awTop],
        [-w * 0.46, awTop],
      ]);
      const sign = k.rrect(-w * 0.2, awTop - 1, w * 0.4, h - awTop + 1, 2);
      const scallops: CrossSection[] = [];
      for (let i = 0; i < n; i++) scallops.push(k.circle(-w / 2 + sw * (i + 0.5), awBot, sw / 2));
      const outline = k.union(store, awning, sign, ...scallops);
      const aw = k.union(awning, ...scallops);
      const stripes: CrossSection[] = [];
      for (let i = 0; i < n; i += 2) stripes.push(k.rect(-w / 2 + sw * i, 0, sw, h));
      const red = k.sub(k.union(...stripes), k.sub(k.rect(-w, -h, 2 * w, 3 * h), aw));
      return {
        outline,
        face: { c: 'blanco', cs: k.rect(-w * 0.46 + f, f, w * 0.92 - 2 * f, awBot - sw / 2 - f * 1.2) },
        layers: [
          { c: 'rojo', cs: red },
          { c: 'amarillo', cs: k.sub(sign, k.rect(-w, -h, 2 * w, awTop + h)) },
        ],
        area: { x0: -w * 0.46 + f * 1.8, x1: w * 0.46 - f * 1.8, y0: Math.max(low, f * 1.4), y1: awBot - sw / 2 - f * 1.1 },
        text: 'rojo',
        icon: 'amarillo',
      };
    },
  },
  {
    id: 'clasico',
    label: 'Clásico (rectángulo)',
    base: 'negro',
    baseText: 'blanco',
    disc: 'blanco',
    discIcon: 'azul',
    draw: (k, w, h, low) => {
      const f = inset(w);
      const outline = k.rrect(-w / 2, 0, w, h, Math.min(8, h * 0.08));
      const off = Math.max(2, w * 0.012);
      const bw = Math.max(1.4, Math.min(2.2, w * 0.009));
      return {
        outline,
        face: { c: 'blanco', cs: k.offset(outline, -0.01) },
        layers: [{ c: 'azul', cs: k.sub(k.offset(outline, -off), k.offset(outline, -off - bw)) }],
        area: { x0: -w / 2 + f * 1.4, x1: w / 2 - f * 1.4, y0: Math.max(low, f), y1: h - f * 1.2 },
        text: 'azul',
        icon: 'azul',
      };
    },
  },
];
