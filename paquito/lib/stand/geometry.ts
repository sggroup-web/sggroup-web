import type { CrossSection, Manifold, ManifoldToplevel } from 'manifold-3d';
import type { Font } from 'opentype.js';
import QRCode from 'qrcode';
import { makeKit, PRO_ICONS, SOCIAL_ICONS, type Kit } from './icons';
import { pathToPolys } from './svgpath';
import type { SocialId } from './presets';

/**
 * Generador de stands de escritorio por piezas que se encajan:
 *  - Base con ranuras pasantes.
 *  - Letrero (ícono + nombre), placa QR y círculos de redes, cada uno con una pestaña abajo que entra en su ranura.
 * Todas las piezas se modelan ACOSTADAS (como se imprimen): el cuerpo es una figura 2D extruida y los detalles
 * (letras, íconos, cuadritos del QR) son otra pieza encima, para imprimirlos de otro color (AMS) o pintarlos.
 * Medidas en milímetros.
 */

export type StandParams = {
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
  /** Holgura por lado entre pestaña y ranura. */
  clearance: number;
  border: boolean;
};

export type MeshData = { pos: Float32Array; idx: Uint32Array };

export type Part = {
  id: string;
  file: string;
  label: string;
  kind: 'base' | 'panel' | 'qr' | 'disc' | 'test';
  body: MeshData;
  detail?: MeshData;
  /** Tamaño acostado (como se imprime). */
  size: [number, number, number];
  /** Para la vista armada: dónde va parada (centro x y centro de la ranura en y). */
  stand?: { x: number; slotY: number };
};

export type StandResult = {
  parts: Part[];
  warnings: string[];
  dims: { W: number; D: number; tb: number; tp: number; panelH: number; panelW: number; frontH: number; minPanelH: number; maxPanelH: number };
};

export const DETAIL_H = 0.8; // relieve de letras e íconos
const CHAMFER = 0.8; // chaflán en la punta de las pestañas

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

/** Texto como figura 2D (coordenadas normales: y hacia arriba), con su caja. */
function textShape(c: Ctx, text: string) {
  const p = c.font.getPath(text, 0, 0, 10);
  const polys = pathToPolys(p.toPathData(3), 6);
  const cs = c.keep(c.keep(c.w.CrossSection.nonZero(polys)).mirror([0, 1]));
  return cs;
}

/** Acomoda una figura dentro de una caja (escala uniforme). align: centro o pegada a la izquierda. */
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

/** Ícono (caja de 24, y hacia abajo) volteado y centrado en (cx, cy) con lado `size`. */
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

function rrectC(c: Ctx, cx: number, y: number, wd: number, h: number, r: number) {
  return c.k.rrect(cx - wd / 2, y, wd, h, r);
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

function build(c: Ctx, p: StandParams): StandResult {
  const { k, keep } = c;
  const warnings: string[] = [];
  const W = clamp(p.baseW, 100, 250);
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

  // Fila de enfrente: placa QR + círculos de redes.
  const avail = W - 2 * m;
  const Q_MIN = 30; // QR más chico ya no se escanea bien impreso
  const D_MIN = 22; // círculos más chicos ya no se ve el ícono
  const socials = [...p.socials];
  const fits = (nn: number) => (p.qr ? Q_MIN : 0) + nn * D_MIN + Math.max(0, (p.qr ? 1 : 0) + nn - 1) * gap <= avail;
  while (socials.length && !fits(socials.length)) socials.pop();
  if (socials.length < p.socials.length)
    warnings.push(
      `Con una base de ${W} mm caben máximo ${socials.length} ${socials.length === 1 ? 'red' : 'redes'}${p.qr ? ' junto al QR' : ''}. Haz la base más ancha para poner más.`,
    );
  const n = socials.length;
  const frontMax = panelH * 0.5;
  const labelK = p.qr && p.qrLabel.trim() ? 0.24 : 0;
  let q = p.qr ? Math.max(Q_MIN, frontMax / (1 + labelK)) : 0;
  let d = n ? Math.max(D_MIN, Math.min(frontMax * 0.8, 56)) : 0;
  const count = (p.qr ? 1 : 0) + n;
  const gaps = Math.max(0, count - 1) * gap;
  const over = () => q + n * d + gaps > avail;
  // Si no caben: primero se achican los círculos, luego el QR (sin bajar de sus mínimos).
  if (n && over()) d = Math.max(Math.min(d, 26), (avail - gaps - q) / n);
  if (p.qr && over()) q = Math.max(Q_MIN, avail - gaps - n * d);
  if (n && over()) d = (avail - gaps - q) / n;
  q = r1(q);
  d = r1(d);
  const qh = r1(q * (1 + labelK));
  const frontH = Math.max(p.qr ? qh : 0, d);
  // Si el QR o los círculos taparían casi todo el letrero, el letrero sube un poco.
  if (frontH > panelH * 0.6 && panelH < range.max) {
    panelH = Math.min(range.max, Math.ceil(frontH / 0.55));
    warnings.push(`Subí el letrero a ${panelH} mm para que el QR y los círculos no tapen el nombre.`);
  }

  // Fondo de la base: franja para el texto, fila de enfrente, espacio, letrero.
  const strip = p.baseText.trim() ? r1(clamp(W * 0.085, 9, 16)) : 0;
  const rowGap = r1(Math.max(8, W * 0.05));
  let yF = m + strip + tp / 2;
  let yP = count ? yF + tp + rowGap : m + strip + tp / 2;
  let D = yP + tp / 2 + m;
  const minD = Math.max(42, panelH * 0.42, W * 0.28);
  if (D < minD) {
    const extra = minD - D;
    if (count) {
      yF += extra * 0.35;
      yP += extra;
    } else yP += extra / 2;
    D = minD;
  }
  D = r1(D);
  yF = r1(yF);
  yP = r1(yP);

  const parts: Part[] = [];
  const slots: CrossSection[] = [];
  const slot = (x: number, y: number, tabW: number) => slots.push(k.rect(x - tabW / 2 - cl, y - tp / 2 - cl, tabW + 2 * cl, tp + 2 * cl));

  // ── Letrero ──
  const panelR = Math.min(8, panelH * 0.08);
  const panelTabW = r1(panelW * 0.62);
  const panelOutline = rrectC(c, 0, 0, panelW, panelH, panelR);
  const panelBody = k.union(panelOutline, tab(c, panelTabW, th));
  const pDetails: CrossSection[] = [];
  const pad = r1(Math.max(6, panelW * 0.045));
  if (p.border) {
    const bw = clamp(W * 0.009, 1.4, 2.2);
    const off = Math.max(2, W * 0.012);
    pDetails.push(k.sub(keep(panelOutline.offset(-off, 'Round')), keep(panelOutline.offset(-off - bw, 'Round'))));
  }
  const areaY0 = count ? frontH + Math.max(4, panelH * 0.05) : pad;
  const areaY1 = panelH - pad;
  const areaH = areaY1 - areaY0;
  const areaX0 = -panelW / 2 + pad;
  const areaW = panelW - 2 * pad;
  const hasIcon = p.icon !== 'ninguno' && PRO_ICONS[p.icon];
  const iconS = hasIcon ? r1(Math.min(areaH * 0.86, areaW * 0.28)) : 0;
  const iconGap = hasIcon ? iconS * 0.16 : 0;
  const tx0 = areaX0 + iconS + iconGap;
  const tW = areaW - iconS - iconGap;
  const line1 = [p.title.trim(), p.name.trim()].filter(Boolean).join(' ');
  const line2 = p.subtitle.trim();
  let textBlockH = 0;
  const lines: { cs: CrossSection; w: number; h: number }[] = [];
  if (line1) {
    const raw1 = textShape(c, line1);
    const raw2 = line2 ? textShape(c, line2) : null;
    // Primero calcula el tamaño de cada renglón; el segundo es más chico que el primero.
    const b1 = raw1.bounds();
    const w1 = b1.max[0] - b1.min[0],
      h1 = b1.max[1] - b1.min[1];
    const lineGap = 0.32;
    const maxH1 = raw2 ? areaH / (1 + lineGap + 0.62) : areaH * 0.62;
    const s1 = Math.min(tW / w1, maxH1 / h1);
    const H1 = h1 * s1;
    let H2 = 0;
    let s2 = 0;
    if (raw2) {
      const b2 = raw2.bounds();
      s2 = Math.min(tW / (b2.max[0] - b2.min[0]), (H1 * 0.62) / (b2.max[1] - b2.min[1]));
      H2 = (b2.max[1] - b2.min[1]) * s2;
    }
    textBlockH = H1 + (raw2 ? H1 * lineGap + H2 : 0);
    const top = areaY0 + (areaH + textBlockH) / 2;
    const align = hasIcon ? 'left' : 'center';
    const l1 = fit(c, raw1, tx0, top - H1, tW, H1, align);
    lines.push(l1);
    if (H1 < 6) warnings.push('El nombre queda con letras chicas: acórtalo o haz el letrero más alto.');
    if (raw2) {
      const l2 = fit(c, raw2, tx0, top - H1 - H1 * lineGap - H2, tW, H2, align);
      lines.push(l2);
      if (H2 < 4) warnings.push('El segundo renglón queda con letras muy chicas: acórtalo.');
    }
  }
  for (const l of lines) pDetails.push(l.cs);
  if (hasIcon) {
    // Si hay texto, el ícono se alinea con el bloque de texto; si no, se centra.
    const icy = areaY0 + areaH / 2;
    const icx = line1 ? areaX0 + iconS / 2 : 0;
    pDetails.push(icon(c, PRO_ICONS[p.icon], icx, icy, line1 ? Math.min(iconS, Math.max(textBlockH * 1.15, iconS * 0.7)) : iconS));
  }
  parts.push(
    makePart(c, {
      id: 'letrero',
      file: '2-letrero',
      label: 'Letrero',
      kind: 'panel',
      body: panelBody,
      details: pDetails,
      tp,
      stand: { x: 0, slotY: yP },
    }),
  );
  slot(0, yP, panelTabW);

  // ── Fila de enfrente ──
  const frontW = q + n * d + Math.max(0, count - 1) * gap;
  let x = -frontW / 2;
  if (p.qr) {
    const cx = x + q / 2;
    const qTab = r1(q * 0.5);
    const plate = rrectC(c, 0, 0, q, qh, Math.min(4, q * 0.08));
    const body = k.union(plate, tab(c, qTab, th));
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
    const qDetails: CrossSection[] = [keep(c.w.CrossSection.nonZero(rects))];
    if (labelK) {
      const lab = textShape(c, p.qrLabel.trim());
      const lh = y0 - border * 1.4;
      qDetails.push(fit(c, lab, -side / 2, border * 0.7 + lh * 0.19, side, Math.max(2, lh * 0.62)).cs);
    }
    if (mod < 0.8) warnings.push(`Los cuadritos del QR miden ${mod.toFixed(2)} mm: imprime la placa QR con boquilla 0.4 y capa de 0.12–0.16 mm.`);
    parts.push(makePart(c, { id: 'qr', file: '3-qr', label: 'Placa QR', kind: 'qr', body, details: qDetails, tp, stand: { x: cx, slotY: yF } }));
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
    const body = k.union(disc, tab(c, dTab, th));
    const det: CrossSection[] = [icon(c, SOCIAL_ICONS[sid], 0, -y0, d * 0.56)];
    if (p.border) det.push(k.sub(keep(disc.offset(-Math.max(1.3, d * 0.035), 'Round')), keep(disc.offset(-Math.max(2.7, d * 0.075), 'Round'))));
    parts.push(
      makePart(c, {
        id: `red-${i + 1}`,
        file: `4-red-${i + 1}-${sid}`,
        label: `Círculo ${i + 1}`,
        kind: 'disc',
        body,
        details: det,
        tp,
        stand: { x: cx, slotY: yF },
      }),
    );
    slot(cx, yF, dTab);
    x += d + gap;
  });

  // ── Base ──
  const baseR = Math.min(10, D * 0.18);
  const baseOutline = rrectC(c, 0, 0, W, D, baseR);
  let base = extrude(c, baseOutline, tb);
  if (slots.length) {
    const allSlots = k.union(...slots);
    base = keep(base.subtract(extrude(c, allSlots, tb + 2, -1)));
    // Bisel de entrada (0.5 mm) para que las pestañas entren sin atorarse.
    base = keep(base.subtract(extrude(c, keep(allSlots.offset(0.5, 'Miter')), 1, tb - 0.5)));
  }
  let baseDetail: Manifold | undefined;
  if (strip) {
    const t = textShape(c, p.baseText.trim());
    const f = fit(c, t, -W / 2 + m, m * 0.6, W - 2 * m, strip * 0.66);
    if (f.h < 4) warnings.push('El texto de la base queda chico: acórtalo.');
    baseDetail = extrude(c, f.cs, DETAIL_H, tb);
  }
  parts.unshift({
    id: 'base',
    file: '1-base',
    label: 'Base',
    kind: 'base',
    body: toMesh(base),
    detail: baseDetail ? toMesh(baseDetail) : undefined,
    size: [W, D, tb + (baseDetail ? DETAIL_H : 0)],
  });

  return { parts, warnings, dims: { W, D, tb, tp, panelH, panelW, frontH, minPanelH: range.min, maxPanelH: range.max } };
}

function makePart(
  c: Ctx,
  o: { id: string; file: string; label: string; kind: Part['kind']; body: CrossSection; details: CrossSection[]; tp: number; stand: Part['stand'] },
): Part {
  const body = extrude(c, o.body, o.tp);
  // Los detalles nunca se salen del cuerpo.
  const det = o.details.length ? c.keep(c.k.sub(c.k.union(...o.details), c.k.sub(c.k.rect(-1000, -1000, 2000, 2000), o.body))) : null;
  const detail = det && !det.isEmpty() ? extrude(c, det, DETAIL_H, o.tp) : null;
  const b = o.body.bounds();
  return {
    id: o.id,
    file: o.file,
    label: o.label,
    kind: o.kind,
    body: toMesh(body),
    detail: detail ? toMesh(detail) : undefined,
    size: [r1(b.max[0] - b.min[0]), r1(b.max[1] - b.min[1]), r1(o.tp + (detail ? DETAIL_H : 0))],
    stand: o.stand,
  };
}

/** Pieza de prueba: una base chiquita con 3 ranuras (1 punto = ajustada, 2 = normal, 3 = holgada) y una pestaña. */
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
    return [
      {
        id: 'prueba-base',
        file: 'prueba-encaje-base',
        label: 'Base de prueba',
        kind: 'test',
        body: toMesh(base),
        detail: toMesh(markM),
        size: [bw, bd, tb],
      },
      { id: 'prueba-pestana', file: 'prueba-encaje-pestana', label: 'Pestaña de prueba', kind: 'test', body: toMesh(tabM), size: [24, 16 + th, tp] },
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
