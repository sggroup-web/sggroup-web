'use client';

import { useEffect, useMemo, useState } from 'react';
import { Icon } from '../Icon';
import {
  DISENOS,
  ENVIOS,
  PAQUETES,
  PRECIO_SUELTO,
  ahorro,
  costoEnvio,
  mxn,
  normalizarDato,
  porPieza,
  type DisenoId,
  type EnvioId,
  type PaqueteId,
} from '@/lib/tienda';

type Counts = Record<DisenoId, number>;

/** Reparte las piezas entre los 5 diseños lo más parejo posible. */
function repartir(piezas: number): Counts {
  const c = Object.fromEntries(DISENOS.map((d) => [d.id, 0])) as Counts;
  for (let i = 0; i < piezas; i++) c[DISENOS[i % DISENOS.length].id]++;
  return c;
}

export function TiendaClicker() {
  const [paqueteId, setPaqueteId] = useState<PaqueteId>('p10');
  const p = PAQUETES.find((x) => x.id === paqueteId)!;
  const [counts, setCounts] = useState<Counts>(() => repartir(10));
  const [configurados, setConfigurados] = useState<boolean | null>(null);
  const [datos, setDatos] = useState<Record<string, string>>({});
  const [envio, setEnvio] = useState<EnvioId | null>(null);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [tel, setTel] = useState('');
  const [notas, setNotas] = useState('');
  const [web, setWeb] = useState(''); // trampa para bots
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [cancelado, setCancelado] = useState(false);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('cancelado')) setCancelado(true);
  }, []);

  const elegirPaquete = (id: PaqueteId) => {
    setPaqueteId(id);
    setCounts(repartir(PAQUETES.find((x) => x.id === id)!.piezas));
  };

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const faltan = p.piezas - total;
  const cambiar = (id: DisenoId, d: 1 | -1) =>
    setCounts((c) => {
      const n = c[id] + d;
      if (n < 0 || (d === 1 && total >= p.piezas)) return c;
      return { ...c, [id]: n };
    });

  // Lista de llaveros (uno por pieza), en el orden de los diseños.
  const llaveros = useMemo(
    () => DISENOS.flatMap((d) => Array.from({ length: counts[d.id] }, (_, k) => ({ d, key: `${d.id}-${k}`, n: k + 1 }))),
    [counts],
  );

  const envioMxn = envio ? costoEnvio(p, envio) : 0;
  const errores = {
    piezas: faltan !== 0,
    configurados: configurados === null,
    datos: configurados === true && llaveros.some((l) => !normalizarDato(l.d.id, datos[l.key] ?? '')),
    envio: envio === null,
    nombre: nombre.trim().length < 2,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    tel: tel.replace(/\D/g, '').length !== 10,
  };
  const valido = !Object.values(errores).some(Boolean);

  const pagar = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntentado(true);
    setError('');
    if (!valido) {
      setError('Revisa lo que está marcado en rojo.');
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch('/api/tienda/pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paquete: p.id,
          envio,
          configurados,
          items: llaveros.map((l) => ({ diseno: l.d.id, dato: configurados ? (datos[l.key] ?? '') : undefined })),
          nombre,
          email,
          tel,
          notas,
          web,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.url) throw new Error(out.error || 'No se pudo abrir el pago. Intenta de nuevo.');
      window.location.href = out.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el pago.');
      setEnviando(false);
    }
  };

  const mark = (bad: boolean) => (intentado && bad ? ' is-bad' : '');

  return (
    <form className="shop" onSubmit={pagar} noValidate>
      {cancelado && (
        <p className="shop__alert" role="status">
          No se hizo ningún cargo. Tu pedido sigue aquí por si quieres terminarlo.
        </p>
      )}

      {/* 1. Paquete */}
      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">1</span> Elige tu paquete
        </legend>
        <div className="packs">
          {PAQUETES.map((x) => (
            <label key={x.id} className={`pack${x.id === paqueteId ? ' is-on' : ''}`}>
              <input type="radio" name="paquete" value={x.id} checked={x.id === paqueteId} onChange={() => elegirPaquete(x.id)} />
              {x.destacado && <span className="pack__badge">El más pedido</span>}
              <span className="pack__name">{x.nombre}</span>
              <span className="pack__price">{mxn(x.precio)}</span>
              <span className="pack__unit">
                {mxn(porPieza(x))} c/u <s>{mxn(PRECIO_SUELTO)}</s>
              </span>
              <span className="pack__save">Ahorras {mxn(ahorro(x))}</span>
              {x.envioGratis && <span className="pack__extra">Envío gratis a todo México</span>}
            </label>
          ))}
        </div>
      </fieldset>

      {/* 2. Diseños */}
      <fieldset className={`shop__step${mark(errores.piezas)}`}>
        <legend>
          <span className="shop__num">2</span> Combina los diseños
        </legend>
        <p className="shop__hint">
          Elige cuántos quieres de cada uno. {faltan > 0 ? <strong>Te faltan {faltan}.</strong> : <strong>¡Listo, {p.piezas} llaveros!</strong>}
        </p>
        <ul className="mix">
          {DISENOS.map((d) => (
            <li key={d.id} className="mix__item">
              <img
                src={`/tienda/${d.foto}-480.webp`}
                alt={`Llavero NFC clicker ${d.nombre}`}
                width={480}
                height={600}
                loading="lazy"
                decoding="async"
              />
              <span className="mix__name">{d.nombre}</span>
              <span className="mix__ctrl">
                <button type="button" onClick={() => cambiar(d.id, -1)} disabled={counts[d.id] === 0} aria-label={`Quitar un ${d.nombre}`}>
                  −
                </button>
                <output aria-live="polite" aria-label={`${d.nombre}: ${counts[d.id]}`}>
                  {counts[d.id]}
                </output>
                <button type="button" onClick={() => cambiar(d.id, 1)} disabled={faltan === 0} aria-label={`Agregar un ${d.nombre}`}>
                  +
                </button>
              </span>
            </li>
          ))}
        </ul>
      </fieldset>

      {/* 3. Configuración */}
      <fieldset className={`shop__step${mark(errores.configurados || errores.datos)}`}>
        <legend>
          <span className="shop__num">3</span> ¿Te los mandamos configurados?
        </legend>
        <div className="choice">
          <label className={`choice__opt${configurados === true ? ' is-on' : ''}`}>
            <input type="radio" name="config" checked={configurados === true} onChange={() => setConfigurados(true)} />
            <strong>Sí, configúrenlos</strong>
            <span>Nos das tus enlaces y te llegan listos: acercas el celular y abre tu red. Sin costo extra.</span>
          </label>
          <label className={`choice__opt${configurados === false ? ' is-on' : ''}`}>
            <input type="radio" name="config" checked={configurados === false} onChange={() => setConfigurados(false)} />
            <strong>No, yo los configuro</strong>
            <span>Te llegan en blanco y los programas tú con tu celular. Abajo están las instrucciones.</span>
          </label>
        </div>

        {configurados && (
          <ol className="datos">
            {llaveros.map((l, i) => {
              const v = datos[l.key] ?? '';
              const bad = intentado && !normalizarDato(l.d.id, v);
              const id = `dato-${l.key}`;
              return (
                <li key={l.key} className={`field datos__row${bad ? ' is-bad' : ''}`}>
                  <label htmlFor={id}>
                    <span className="datos__dot" style={{ background: l.d.color }} aria-hidden="true" />
                    {i + 1}. {l.d.nombre}
                    {counts[l.d.id] > 1 ? ` #${l.n}` : ''} · <span className="datos__ask">{l.d.pide}</span>
                  </label>
                  <input
                    id={id}
                    value={v}
                    inputMode={l.d.id === 'whatsapp' ? 'tel' : 'url'}
                    autoComplete="off"
                    placeholder={l.d.ejemplo}
                    onChange={(e) => setDatos((d) => ({ ...d, [l.key]: e.target.value }))}
                    aria-invalid={bad || undefined}
                  />
                  {bad && <span className="datos__err">Revisa este dato: {l.d.pide.toLowerCase()}.</span>}
                </li>
              );
            })}
          </ol>
        )}
      </fieldset>

      {/* 4. Entrega */}
      <fieldset className={`shop__step${mark(errores.envio)}`}>
        <legend>
          <span className="shop__num">4</span> ¿Cómo te lo entregamos?
        </legend>
        <div className="choice">
          {ENVIOS.map((e) => {
            const precio = costoEnvio(p, e.id);
            return (
              <label key={e.id} className={`choice__opt${envio === e.id ? ' is-on' : ''}`}>
                <input type="radio" name="envio" checked={envio === e.id} onChange={() => setEnvio(e.id)} />
                <strong>
                  {e.nombre} · {precio === 0 ? 'Gratis' : mxn(precio)}
                </strong>
                <span>{e.detalle}</span>
              </label>
            );
          })}
        </div>
        {envio === 'envio' && <p className="shop__hint">La dirección te la pide la página de pago.</p>}
      </fieldset>

      {/* 5. Datos */}
      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">5</span> Tus datos
        </legend>
        <div className="shop__grid">
          <div className={`field${mark(errores.nombre)}`}>
            <label htmlFor="t-nombre">Nombre</label>
            <input id="t-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" required />
          </div>
          <div className={`field${mark(errores.tel)}`}>
            <label htmlFor="t-tel">WhatsApp (10 dígitos)</label>
            <input id="t-tel" value={tel} onChange={(e) => setTel(e.target.value)} inputMode="tel" autoComplete="tel-national" required />
          </div>
          <div className={`field${mark(errores.email)}`}>
            <label htmlFor="t-email">Correo (ahí te llega tu recibo)</label>
            <input id="t-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
          </div>
          <div className="field">
            <label htmlFor="t-notas">Notas (opcional)</label>
            <input id="t-notas" value={notas} onChange={(e) => setNotas(e.target.value)} maxLength={500} placeholder="Algo que debamos saber" />
          </div>
          <input className="shop__trap" tabIndex={-1} autoComplete="off" value={web} onChange={(e) => setWeb(e.target.value)} aria-hidden="true" />
        </div>
      </fieldset>

      {/* Resumen */}
      <aside className="shop__total" aria-live="polite">
        <div>
          <span>
            {p.nombre} · {p.piezas} llaveros
          </span>
          <strong>{mxn(p.precio)}</strong>
        </div>
        <div>
          <span>Entrega</span>
          <strong>{envio ? (envioMxn === 0 ? 'Gratis' : mxn(envioMxn)) : '—'}</strong>
        </div>
        <div className="shop__sum">
          <span>Total</span>
          <strong>{mxn(p.precio + envioMxn)}</strong>
        </div>
        {error && (
          <p className="shop__error" role="alert">
            {error}
          </p>
        )}
        <button className="btn btn--primary btn--lg btn--block" type="submit" disabled={enviando}>
          {enviando ? 'Abriendo el pago…' : 'Pagar con tarjeta'}
          {!enviando && <Icon name="arrow" />}
        </button>
        <p className="shop__safe">Pago seguro con Stripe. Aceptamos tarjetas de crédito y débito.</p>
      </aside>
    </form>
  );
}
