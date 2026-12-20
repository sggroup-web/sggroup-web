'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Font } from 'opentype.js';
import type { ManifoldToplevel } from 'manifold-3d';
import { getBrowserSupabase } from '@/lib/supabase';
import { SITE } from '@/lib/site';
import { downloadBlob } from '@/lib/qr';
import { buildFitTest, buildStand, panelRange, TEST_CLEARANCES, type Part, type StandParams, type StandResult } from '@/lib/stand/geometry';
import { PRESETS, PRO_ICON_LABELS, SOCIALS, type SocialId } from '@/lib/stand/presets';
import { THEMES } from '@/lib/stand/themes';
import { OBJECTS } from '@/lib/stand/objects';
import { COLOR_NAMES, PALETTE } from '@/lib/stand/palette';
import { slug, standZip, toStl, to3mf } from '@/lib/stand/export';
import { loadStandRuntime } from '@/lib/stand/runtime';
import { StandPreview } from './StandPreview';
import './stand.css';

type Gate = 'loading' | 'no-session' | 'ok';
type LinkOpt = { code: string; title: string };

const CLEARANCES = [
  { v: TEST_CLEARANCES[0], label: 'Ajustado', hint: 'ranura de 1 punto' },
  { v: TEST_CLEARANCES[1], label: 'Normal', hint: 'ranura de 2 puntos' },
  { v: TEST_CLEARANCES[2], label: 'Holgado', hint: 'ranura de 3 puntos' },
];

const STORE = 'pl3d-stand-params';

function fromPreset(id: string, prev?: Partial<StandParams>): StandParams {
  const pr = PRESETS.find((x) => x.id === id) ?? PRESETS[0];
  return {
    theme: pr.theme,
    objLeft: pr.objects[0],
    objRight: pr.objects[1],
    icon: pr.icon,
    title: pr.title,
    name: pr.name,
    subtitle: pr.subtitle,
    socials: [...pr.socials],
    qr: prev?.qr ?? true,
    qrUrl: prev?.qrUrl ?? `${SITE.url}/t/8y6qg3`,
    qrLabel: prev?.qrLabel ?? 'Escanéame',
    baseText: prev?.baseText ?? '',
    baseW: prev?.baseW ?? 230,
    panelH: prev?.panelH ?? 125,
    clearance: prev?.clearance ?? 0.2,
  };
}

const README = (r: StandResult, p: StandParams) => {
  const colors = new Set<string>();
  for (const pt of r.parts) for (const l of pt.layers) colors.add(COLOR_NAMES[l.color]);
  return `STAND PAQUITO LIFE 3D
=====================

Medidas: base de ${r.dims.W} × ${r.dims.D} mm, alto total ≈ ${Math.round(r.dims.totalH)} mm.
Holgura de encaje: ${p.clearance} mm por lado.
Colores sugeridos: ${[...colors].join(', ')}.

QUÉ TRAE
- stand-completo.3mf: todas las piezas como se imprimen, listas para Bambu Studio / Orca.
  Cada pieza es un objeto con una parte por color (el nombre de la parte dice el color).
  Asigna a cada parte su filamento (AMS). Con un solo extrusor: imprime en un color y pinta,
  o usa cambio de filamento por altura en las capas de las letras.
- stl/: cada pieza en su carpeta, un STL por color. En Bambu Studio selecciona los STL de una
  pieza juntos y acepta «cargar como un solo objeto con varias partes».

CÓMO IMPRIMIR
- Ya vienen acomodadas como se imprimen (letreros y círculos acostados, objetos parados,
  la cámara acostada con el lente hacia arriba).
- Altura de capa 0.16 mm (el QR sale mejor), 3 paredes, relleno 15 %. Sin soportes.
- La placa QR: cuerpo BLANCO y cuadritos NEGROS para que se escanee bien.

CÓMO ARMAR
1. Mete la pestaña de cada pieza plana en su ranura de la base (el letrero va atrás).
2. Los objetos 3D tienen un hueco cuadrado abajo: van sobre los pernos de las esquinas.
3. Debe entrar firme con presión de la mano. Si queda flojo, una gota de pegamento.
   Si no entra, vuelve a generarlo con «Holgado».
4. Escanea el QR para comprobar que abre la página correcta.
`;
};

export function StandGenerator() {
  const [gate, setGate] = useState<Gate>('loading');
  const [links, setLinks] = useState<LinkOpt[]>([]);
  const [rt, setRt] = useState<{ w: ManifoldToplevel; font: Font } | null>(null);
  const [rtError, setRtError] = useState('');
  const [preset, setPreset] = useState(PRESETS[0].id);
  const [p, setP] = useState<StandParams>(() => fromPreset(PRESETS[0].id));
  const [qrCode, setQrCode] = useState('8y6qg3');
  const [result, setResult] = useState<StandResult | null>(null);
  const [genError, setGenError] = useState('');
  const [view, setView] = useState<'armado' | 'piezas'>('armado');

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) setGate('no-session');
    supabase?.auth.getSession().then(async ({ data }) => {
      if (!data.session) return setGate('no-session');
      setGate('ok');
      const { data: rows } = await supabase.from('links').select('code,title').order('created_at', { ascending: false }).limit(200);
      if (rows) setLinks(rows as LinkOpt[]);
    });
    try {
      const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null');
      if (saved?.p) {
        setP({ ...fromPreset(saved.preset ?? PRESETS[0].id), ...saved.p });
        setPreset(saved.preset ?? PRESETS[0].id);
        if (saved.qrCode) setQrCode(saved.qrCode);
      }
    } catch {
      /* sin datos guardados */
    }
    loadStandRuntime()
      .then(setRt)
      .catch((e) => setRtError(String(e?.message ?? e)));
  }, []);

  const params = useMemo<StandParams>(() => ({ ...p, qrUrl: `${SITE.url}/t/${qrCode.trim().toLowerCase() || 'demo'}` }), [p, qrCode]);

  // Genera las piezas (con una pausa corta para no recalcular en cada tecla).
  useEffect(() => {
    if (!rt) return;
    localStorage.setItem(STORE, JSON.stringify({ p, preset, qrCode }));
    const t = setTimeout(() => {
      try {
        setResult(buildStand(rt.w, rt.font, params));
        setGenError('');
      } catch (e) {
        setGenError(String((e as Error)?.message ?? e));
      }
    }, 220);
    return () => clearTimeout(t);
  }, [rt, params, p, preset, qrCode]);

  const set = (patch: Partial<StandParams>) => setP((x) => ({ ...x, ...patch }));
  const range = panelRange(p.baseW);
  const usePreset = (id: string) => {
    setPreset(id);
    setP((x) => fromPreset(id, x));
  };
  const setSocialCount = (nCount: number) =>
    setP((x) => {
      const next = x.socials.slice(0, nCount);
      const pool: SocialId[] = ['instagram', 'facebook', 'tiktok', 'whatsapp', 'youtube', 'linkedin', 'web'];
      while (next.length < nCount) next.push(pool.find((s) => !next.includes(s)) ?? 'instagram');
      return { ...x, socials: next };
    });

  const fileBase = `stand-${slug(p.name || preset)}`;
  const downloadAll = () => {
    if (!result) return;
    downloadBlob(new Blob([standZip(result.parts, README(result, params)) as BlobPart], { type: 'application/zip' }), `${fileBase}.zip`);
  };
  const downloadPart = (part: Part, i: number) => {
    const l = part.layers[i];
    downloadBlob(new Blob([toStl(l.mesh, part.label) as BlobPart], { type: 'model/stl' }), `${part.file}-${l.color}.stl`);
  };
  const downloadTest = () => {
    if (!rt) return;
    downloadBlob(new Blob([to3mf(buildFitTest(rt.w, p.baseW)) as BlobPart], { type: 'model/3mf' }), 'prueba-de-encaje.3mf');
  };

  if (gate === 'loading') return <p className="admin__muted stand-pad">Cargando…</p>;
  if (gate === 'no-session')
    return (
      <p className="admin-error stand-pad">
        Primero entra al panel (<a href="/admin">/admin</a>) con tu cuenta y vuelve a abrir esta página.
      </p>
    );

  return (
    <div className="stand">
      <header className="stand__top">
        <a href="/admin" className="btn btn--ghost btn--sm">
          ← Panel
        </a>
        <h1>Generador de stands de escritorio</h1>
        <span className="stand__beta">Prueba</span>
      </header>

      <div className="stand__grid">
        <form className="stand__form" onSubmit={(e) => e.preventDefault()}>
          <fieldset>
            <legend>1. Diseño</legend>
            <div className="stand__chips">
              {PRESETS.map((pr) => (
                <button key={pr.id} type="button" className={pr.id === preset ? 'is-on' : ''} onClick={() => usePreset(pr.id)}>
                  {pr.label}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend>2. Letrero</legend>
            <div className="stand__row">
              <label>
                Título
                <input value={p.title} onChange={(e) => set({ title: e.target.value })} placeholder="Dr., Mtra., Ing." maxLength={10} />
              </label>
              <label className="stand__grow">
                Nombre
                <input value={p.name} onChange={(e) => set({ name: e.target.value })} maxLength={34} />
              </label>
            </div>
            <label>
              Segundo renglón
              <input
                value={p.subtitle}
                onChange={(e) => set({ subtitle: e.target.value })}
                placeholder="Especialidad, puesto o frase"
                maxLength={40}
              />
            </label>
            <label>
              Ícono
              <select value={p.icon} onChange={(e) => set({ icon: e.target.value })}>
                {Object.entries(PRO_ICON_LABELS).map(([id, l]) => (
                  <option key={id} value={id}>
                    {l}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Forma del letrero
              <select value={p.theme} onChange={(e) => set({ theme: e.target.value })}>
                {THEMES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
          </fieldset>

          <fieldset>
            <legend>3. Objetos 3D en las esquinas</legend>
            <div className="stand__row">
              {(['objLeft', 'objRight'] as const).map((key) => (
                <label key={key} className="stand__grow">
                  {key === 'objLeft' ? 'Izquierda' : 'Derecha'}
                  <select value={p[key]} onChange={(e) => set({ [key]: e.target.value })}>
                    <option value="ninguno">Sin objeto</option>
                    {OBJECTS.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            <small className="stand__hint">Cada objeto se imprime aparte y se encaja en un perno de la base (o en su ranura, si es plano).</small>
          </fieldset>

          <fieldset>
            <legend>4. Redes sociales</legend>
            <div className="stand__count" role="group" aria-label="Cuántas redes">
              {[0, 1, 2, 3, 4, 5].map((nn) => (
                <button key={nn} type="button" className={p.socials.length === nn ? 'is-on' : ''} onClick={() => setSocialCount(nn)}>
                  {nn}
                </button>
              ))}
            </div>
            {p.socials.map((s, i) => (
              <label key={i}>
                Círculo {i + 1}
                <select
                  value={s}
                  onChange={(e) =>
                    setP((x) => {
                      const next = [...x.socials];
                      next[i] = e.target.value as SocialId;
                      return { ...x, socials: next };
                    })
                  }
                >
                  {SOCIALS.map((so) => (
                    <option key={so.id} value={so.id}>
                      {so.label}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>5. QR dinámico</legend>
            <label className="stand__check">
              <input type="checkbox" checked={p.qr} onChange={(e) => set({ qr: e.target.checked })} /> Llevar placa con QR
            </label>
            {p.qr && (
              <>
                <label>
                  Enlace del panel
                  <select value={links.some((l) => l.code === qrCode) ? qrCode : ''} onChange={(e) => e.target.value && setQrCode(e.target.value)}>
                    <option value="">— Escribe el código abajo —</option>
                    {links.map((l) => (
                      <option key={l.code} value={l.code}>
                        {l.code} · {l.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Código
                  <input value={qrCode} onChange={(e) => setQrCode(e.target.value.replace(/[^a-zA-Z0-9-]/g, ''))} maxLength={32} />
                  <small>
                    El QR abre <strong>{params.qrUrl}</strong>. A dónde lleva se cambia en el panel cuando quieras.
                  </small>
                </label>
                <label>
                  Texto debajo del QR
                  <input value={p.qrLabel} onChange={(e) => set({ qrLabel: e.target.value })} maxLength={18} placeholder="(vacío = sin texto)" />
                </label>
              </>
            )}
          </fieldset>

          <fieldset>
            <legend>6. Texto en la base (opcional)</legend>
            <input
              value={p.baseText}
              onChange={(e) => set({ baseText: e.target.value })}
              maxLength={30}
              placeholder="Ej. @consultorio.ana"
              aria-label="Texto en la base"
            />
          </fieldset>

          <fieldset>
            <legend>7. Medidas</legend>
            <label>
              Ancho de la base: <strong>{p.baseW} mm</strong>
              <input
                type="range"
                min={120}
                max={260}
                step={5}
                value={p.baseW}
                onChange={(e) => {
                  const baseW = Number(e.target.value);
                  const r = panelRange(baseW);
                  // El letrero conserva su proporción con la base.
                  set({ baseW, panelH: Math.round(Math.min(r.max, Math.max(r.min, (p.panelH / p.baseW) * baseW))) });
                }}
              />
            </label>
            <label>
              Altura del letrero: <strong>{Math.min(range.max, Math.max(range.min, p.panelH))} mm</strong>
              <input
                type="range"
                min={range.min}
                max={range.max}
                step={1}
                value={Math.min(range.max, Math.max(range.min, p.panelH))}
                onChange={(e) => set({ panelH: Number(e.target.value) })}
              />
              <small>
                Con esta base va de {range.min} a {range.max} mm, para que no quede ni muy bajito ni muy alto y delgado.
              </small>
            </label>
            {result && (
              <p className="stand__dims">
                Base {result.dims.W} × {result.dims.D} mm · grosor {result.dims.tb} mm · piezas de {result.dims.tp} mm · alto total ≈{' '}
                {Math.round(result.dims.totalH)} mm
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend>8. Encaje</legend>
            <div className="stand__count stand__count--wide" role="radiogroup" aria-label="Holgura">
              {CLEARANCES.map((c) => (
                <button
                  key={c.v}
                  type="button"
                  role="radio"
                  aria-checked={p.clearance === c.v}
                  className={p.clearance === c.v ? 'is-on' : ''}
                  onClick={() => set({ clearance: c.v })}
                >
                  {c.label} <small>{c.v} mm</small>
                </button>
              ))}
            </div>
            <p className="stand__hint">
              Primera vez con un filamento: imprime la <strong>pieza de prueba</strong> (10 min). Mete la pestaña en las 3 ranuras y el tapón en los 3
              pernos, y elige la que entre firme sin forzar: 1 punto = Ajustado, 2 = Normal, 3 = Holgado.
            </p>
            <button type="button" className="btn btn--ghost btn--sm" onClick={downloadTest} disabled={!rt}>
              Descargar pieza de prueba de encaje (3MF)
            </button>
          </fieldset>
        </form>

        <section className="stand__view" aria-label="Vista previa">
          <div className="stand__tabs" role="group" aria-label="Vista">
            <button type="button" className={view === 'armado' ? 'is-on' : ''} onClick={() => setView('armado')}>
              Armado
            </button>
            <button type="button" className={view === 'piezas' ? 'is-on' : ''} onClick={() => setView('piezas')}>
              Piezas para imprimir
            </button>
          </div>
          <div className="stand__canvas">
            {rtError ? (
              <p className="admin-error">No se pudo cargar el motor 3D: {rtError}</p>
            ) : result ? (
              <StandPreview result={result} view={view} />
            ) : (
              <p className="admin__muted">Cargando el motor 3D…</p>
            )}
          </div>
          <p className="stand__note">Los colores son los sugeridos para cada pieza; al imprimir eliges los filamentos que quieras.</p>

          {genError && <p className="admin-error">{genError}</p>}
          {result?.warnings.map((w) => (
            <p key={w} className="stand__warn">
              ⚠ {w}
            </p>
          ))}

          <button type="button" className="btn btn--primary stand__dl" onClick={downloadAll} disabled={!result}>
            Descargar todo (ZIP: 3MF + STL + instrucciones)
          </button>

          {result && (
            <table className="stand__parts">
              <thead>
                <tr>
                  <th>Pieza</th>
                  <th>Medida (acostada)</th>
                  <th>Colores (STL)</th>
                </tr>
              </thead>
              <tbody>
                {result.parts.map((pt) => (
                  <tr key={pt.id}>
                    <td>{pt.label}</td>
                    <td>
                      {pt.size[0]} × {pt.size[1]} × {pt.size[2]} mm
                    </td>
                    <td>
                      {pt.layers.map((l, i) => (
                        <button
                          key={l.color}
                          type="button"
                          className="stand__link stand__swatch"
                          onClick={() => downloadPart(pt, i)}
                          title={`Descargar STL ${COLOR_NAMES[l.color]}`}
                        >
                          <i style={{ background: PALETTE[l.color] }} />
                          {COLOR_NAMES[l.color]}
                        </button>
                      ))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
