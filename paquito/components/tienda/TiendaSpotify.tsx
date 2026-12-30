'use client';

import { useState } from 'react';
import {
  COLORES,
  PAQUETES_SPOTIFY,
  PRECIOS_SPOTIFY,
  paqueteSpotify,
  PRECIO_SUELTO_SPOTIFY,
  color,
  normalizarCancion,
  type ColorId,
} from '@/lib/tienda';
import { ElegirPaquete } from './Checkout';
import { AgregarCanasta } from './AgregarCanasta';

type Llavero = { dato: string; base: ColorId; ondas: ColorId };
const DEFAULTS: Pick<Llavero, 'base' | 'ondas'>[] = [
  { base: 'negro', ondas: 'verde' },
  { base: 'verde', ondas: 'negro' },
];
const nuevo = (i: number): Llavero => ({ dato: '', ...DEFAULTS[i % 2] });

// Alturas de las barras de la vista previa (dibujo de muestra: el código real sale de la canción).
const BARRAS = [4, 8, 12, 6, 16, 10, 20, 8, 14, 22, 12, 6, 18, 10, 4, 14, 20, 8, 12, 6, 16, 10, 4];

/** Vista previa de colores del llavero. */
function Vista({ base, ondas }: { base: ColorId; ondas: ColorId }) {
  const b = color(base)!.hex;
  const o = color(ondas)!.hex;
  return (
    <svg
      className="spoti__vista"
      viewBox="0 0 220 56"
      role="img"
      aria-label={`Vista previa: base ${color(base)!.nombre}, ondas ${color(ondas)!.nombre}`}
    >
      <path d={`M16 10h192a10 10 0 0 1 10 10v16a10 10 0 0 1-10 10H16a10 10 0 0 1-10-10v-4H2v-8h4v-4a10 10 0 0 1 10-10z`} fill={b} stroke="#0003" />
      <circle cx="7" cy="28" r="2.4" fill="#f7f7f4" />
      <circle cx="34" cy="28" r="11" fill={o} />
      {BARRAS.map((h, i) => (
        <rect key={i} x={54 + i * 6.6} y={28 - h / 2} width="3.4" height={h} rx="1.7" fill={o} />
      ))}
    </svg>
  );
}

function Colores(props: { titulo: string; valor: ColorId; otro: ColorId; onChange: (c: ColorId) => void; name: string }) {
  return (
    <div className="spoti__colores" role="radiogroup" aria-label={props.titulo}>
      <span className="spoti__tit">{props.titulo}</span>
      {COLORES.map((c) => (
        <label key={c.id} className={`swatch${props.valor === c.id ? ' is-on' : ''}`} title={c.nombre}>
          <input type="radio" name={props.name} checked={props.valor === c.id} disabled={c.id === props.otro} onChange={() => props.onChange(c.id)} />
          <span style={{ background: c.hex }} aria-hidden="true" />
          <span className="sr-only">{c.nombre}</span>
        </label>
      ))}
    </div>
  );
}

export function TiendaSpotify() {
  const [paqueteId, setPaqueteId] = useState('s5');
  const p = paqueteSpotify(paqueteId)!;
  const [llaveros, setLlaveros] = useState<Llavero[]>(() => Array.from({ length: 5 }, (_, i) => nuevo(i)));
  const [intentado, setIntentado] = useState(false);

  const elegirPaquete = (id: string) => {
    setPaqueteId(id);
    const n = paqueteSpotify(id)!.piezas;
    setLlaveros((ls) => Array.from({ length: n }, (_, i) => ls[i] ?? nuevo(i)));
  };
  const cambiar = (i: number, c: Partial<Llavero>) => setLlaveros((ls) => ls.map((l, k) => (k === i ? { ...l, ...c } : l)));
  const coloresATodos = () => setLlaveros((ls) => ls.map((l) => ({ ...l, base: ls[0].base, ondas: ls[0].ondas })));

  const malos = llaveros.map((l) => !normalizarCancion(l.dato));
  const validar = () => (malos.some(Boolean) ? null : { items: llaveros.map((l) => ({ dato: l.dato, base: l.base, ondas: l.ondas })) });

  return (
    <form className="shop" onSubmit={(e) => e.preventDefault()} noValidate>
      <ElegirPaquete
        paquetes={PAQUETES_SPOTIFY}
        precios={PRECIOS_SPOTIFY}
        valor={paqueteId}
        suelto={PRECIO_SUELTO_SPOTIFY}
        onChange={elegirPaquete}
      />

      <fieldset className={`shop__step${intentado && malos.some(Boolean) ? ' is-bad' : ''}`}>
        <legend>
          <span className="shop__num">2</span> Tu canción y tus colores
        </legend>
        <p className="shop__hint">
          En Spotify abre la canción, toca <strong>···</strong> → <strong>Compartir</strong> → <strong>Copiar enlace</strong> y pégalo aquí. También
          sirve un álbum o una playlist.
        </p>
        <ol className="spoti">
          {llaveros.map((l, i) => {
            const bad = intentado && malos[i];
            return (
              <li key={i} className={`spoti__item${bad ? ' is-bad' : ''}`}>
                <div className="spoti__head">
                  <strong>Llavero {i + 1}</strong>
                  <Vista base={l.base} ondas={l.ondas} />
                </div>
                <div className="field">
                  <label htmlFor={`cancion-${i}`}>Enlace de la canción</label>
                  <input
                    id={`cancion-${i}`}
                    value={l.dato}
                    inputMode="url"
                    autoComplete="off"
                    placeholder="https://open.spotify.com/track/…"
                    onChange={(e) => cambiar(i, { dato: e.target.value })}
                    aria-invalid={bad || undefined}
                  />
                  {bad && <span className="datos__err">Pega el enlace que copias desde Spotify (open.spotify.com/…).</span>}
                </div>
                <Colores titulo="Base" name={`base-${i}`} valor={l.base} otro={l.ondas} onChange={(c) => cambiar(i, { base: c })} />
                <Colores titulo="Ondas" name={`ondas-${i}`} valor={l.ondas} otro={l.base} onChange={(c) => cambiar(i, { ondas: c })} />
                {i === 0 && llaveros.length > 1 && (
                  <button type="button" className="btn btn--ghost btn--sm" onClick={coloresATodos}>
                    Usar estos colores en todos
                  </button>
                )}
              </li>
            );
          })}
        </ol>
        <p className="shop__hint">La vista previa es para ver los colores; las ondas reales salen del código de tu canción.</p>
      </fieldset>

      <AgregarCanasta
        producto="spotify"
        paso={3}
        paquete={p}
        resumen={`${p.nombre} · ${p.piezas} llaveros`}
        validar={validar}
        onIntento={() => setIntentado(true)}
      />
    </form>
  );
}
