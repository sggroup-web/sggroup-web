'use client';

import { useEffect, useState } from 'react';
import { Icon } from '../Icon';
import {
  ENVIOS,
  MAX_PIEZAS,
  PREPARACION,
  ahorro,
  armarPaquete,
  costoEnvio,
  mxn,
  porPieza,
  tablaPrecios,
  type EnvioId,
  type Paquete,
  type Precios,
} from '@/lib/tienda';
import { AgendaEntrega, type CitaParcial } from './AgendaEntrega';
import { ENVIO_VACIO, EnvioPaqueteria, envioCompleto, type EnvioValor } from './EnvioPaqueteria';

/**
 * Pasos finales que comparten todos los productos: entrega, datos del cliente, resumen y pago con Stripe.
 * El producto le pasa su paquete y una función que valida lo suyo y devuelve lo que manda al servidor.
 */
export function Checkout(props: {
  producto: string;
  paso: number;
  paquete: Paquete;
  resumen: string;
  validar: () => Record<string, unknown> | null;
  onIntento: () => void;
}) {
  const p = props.paquete;
  const [envio, setEnvio] = useState<EnvioId | null>(null);
  const [cita, setCita] = useState<CitaParcial>({ punto: null, fecha: null, hora: null });
  const [paq, setPaq] = useState<EnvioValor>(ENVIO_VACIO);
  const [recotizar, setRecotizar] = useState(0);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [tel, setTel] = useState('');
  const [notas, setNotas] = useState('');
  const [web, setWeb] = useState(''); // trampa para bots
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [intentado, setIntentado] = useState(false);

  // Si regresó de Stripe sin pagar, se lo decimos.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('cancelado'))
      setError('No se hizo ningún cargo. Tu pedido sigue aquí por si quieres terminarlo.');
  }, []);

  const envioMxn = envio === 'envio' ? (paq.opcion?.precio ?? 0) : envio ? costoEnvio(p, envio) : 0;
  const errores = {
    envio: envio === null || (envio === 'entrega' && (!cita.punto || !cita.fecha || !cita.hora)) || (envio === 'envio' && !envioCompleto(paq)),
    nombre: nombre.trim().length < 2,
    email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()),
    tel: tel.replace(/\D/g, '').length !== 10,
  };
  const mark = (bad: boolean) => (intentado && bad ? ' is-bad' : '');

  const pagar = async () => {
    setIntentado(true);
    props.onIntento();
    setError('');
    const extra = props.validar();
    if (!extra || Object.values(errores).some(Boolean)) {
      setError('Revisa lo que está marcado en rojo.');
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch('/api/tienda/pedido', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          producto: props.producto,
          paquete: p.id,
          envio,
          cita: envio === 'entrega' ? cita : undefined,
          direccion: envio === 'envio' ? paq.direccion : undefined,
          opcionEnvio: envio === 'envio' ? paq.opcion?.id : undefined,
          nombre,
          email,
          tel,
          notas,
          web,
          ...extra,
        }),
      });
      const out = await res.json().catch(() => ({}));
      if (out.recotizar) {
        setPaq((x) => ({ ...x, opcion: null }));
        setRecotizar((n) => n + 1);
      }
      if (!res.ok || !out.url) throw new Error(out.error || 'No se pudo abrir el pago. Intenta de nuevo.');
      window.location.href = out.url;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo abrir el pago.');
      setEnviando(false);
    }
  };

  return (
    <>
      <fieldset className={`shop__step${mark(errores.envio)}`}>
        <legend>
          <span className="shop__num">{props.paso}</span> ¿Cómo te lo entregamos?
        </legend>
        <div className="choice">
          {ENVIOS.map((e) => {
            const precio = costoEnvio(p, e.id);
            const etiqueta = e.id === 'envio' ? (p.envioGratis ? 'Gratis' : 'según tu código postal') : precio === 0 ? 'Gratis' : mxn(precio);
            return (
              <label key={e.id} className={`choice__opt${envio === e.id ? ' is-on' : ''}`}>
                <input type="radio" name="envio" checked={envio === e.id} onChange={() => setEnvio(e.id)} />
                <strong>
                  {e.nombre} · {etiqueta}
                </strong>
                <span>{e.detalle}</span>
              </label>
            );
          })}
        </div>
        {envio === 'envio' && (
          <EnvioPaqueteria
            producto={props.producto}
            paquete={p.id}
            valor={paq}
            onChange={setPaq}
            marcar={intentado}
            recotizar={recotizar}
            prepDias={PREPARACION[props.producto] ?? 1}
          />
        )}
        {envio === 'entrega' && <AgendaEntrega prepDias={PREPARACION[props.producto] ?? 1} valor={cita} onChange={setCita} marcar={intentado} />}
      </fieldset>

      <fieldset className="shop__step">
        <legend>
          <span className="shop__num">{props.paso + 1}</span> Tus datos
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

      <aside className="shop__total" aria-live="polite">
        <div>
          <span>{props.resumen}</span>
          <strong>{mxn(p.precio)}</strong>
        </div>
        <div>
          <span>Entrega</span>
          <strong>{envio === 'envio' && !paq.opcion ? '—' : envio ? (envioMxn === 0 ? 'Gratis' : mxn(envioMxn)) : '—'}</strong>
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
        <button className="btn btn--primary btn--lg btn--block" type="button" onClick={pagar} disabled={enviando}>
          {enviando ? 'Abriendo el pago…' : 'Pagar con tarjeta'}
          {!enviando && <Icon name="arrow" />}
        </button>
        <p className="shop__safe">Pago seguro con Stripe. Aceptamos tarjetas de crédito y débito.</p>
      </aside>
    </>
  );
}

/** Paso 1 de todos los productos: elegir cuántos. Accesos rápidos (5, 10, 20) u otra cantidad libre. */
export function ElegirPaquete(props: { paquetes: Paquete[]; precios: Precios; valor: string; suelto: number; onChange: (id: string) => void }) {
  const pr = props.precios;
  const rapido = props.paquetes.some((x) => x.id === props.valor);
  const actual = armarPaquete(Number(props.valor.replace(/\D/g, '')), pr);
  const [otra, setOtra] = useState(() => String(actual && !rapido ? actual.piezas : ''));
  const n = Number(otra);
  const libre = otra !== '' ? armarPaquete(n, pr) : null;
  // ¿Le sale más barato llevar un poco más? (ej. 19 cuestan más que 20)
  const siguiente = libre ? pr.escalones.find((e) => e.desde > n) : undefined;
  const mejor = siguiente ? armarPaquete(siguiente.desde, pr) : null;
  const elegirOtra = (v: string) => {
    const t = v.replace(/\D/g, '').slice(0, 3);
    setOtra(t);
    const q = armarPaquete(Number(t), pr);
    if (q) props.onChange(q.id);
  };
  return (
    <fieldset className="shop__step">
      <legend>
        <span className="shop__num">1</span> ¿Cuántos quieres?
      </legend>
      <p className="shop__hint">
        Mínimo {pr.min}. Entre más lleves, más barato: {tablaPrecios(pr)}
        {pr.envioGratisDesde ? ` · envío gratis desde ${pr.envioGratisDesde}` : ''}.
      </p>
      <div className="packs">
        {props.paquetes.map((x) => (
          <label key={x.id} className={`pack${x.id === props.valor ? ' is-on' : ''}`}>
            <input
              type="radio"
              name="paquete"
              value={x.id}
              checked={x.id === props.valor}
              onChange={() => {
                setOtra('');
                props.onChange(x.id);
              }}
            />
            {x.destacado && <span className="pack__badge">El más pedido</span>}
            <span className="pack__name">{x.nombre}</span>
            <span className="pack__price">{mxn(x.precio)}</span>
            <span className="pack__unit">
              {mxn(porPieza(x))} c/u <s>{mxn(props.suelto)}</s>
            </span>
            <span className="pack__save">Ahorras {mxn(ahorro(x, props.suelto))}</span>
            {x.envioGratis && <span className="pack__extra">Envío gratis a todo México</span>}
          </label>
        ))}
        <div className={`pack pack--otra${!rapido && actual ? ' is-on' : ''}`}>
          <label className="pack__name" htmlFor="otra-cantidad">
            Otra cantidad
          </label>
          <div className="pack__qty">
            <button
              type="button"
              aria-label="Uno menos"
              onClick={() => elegirOtra(String(Math.max(pr.min, (libre?.piezas ?? actual?.piezas ?? pr.min) - 1)))}
            >
              −
            </button>
            <input
              id="otra-cantidad"
              inputMode="numeric"
              value={otra}
              placeholder={String(actual?.piezas ?? pr.min)}
              onChange={(e) => elegirOtra(e.target.value)}
              aria-describedby="otra-ayuda"
            />
            <button
              type="button"
              aria-label="Uno más"
              onClick={() => elegirOtra(String(Math.min(MAX_PIEZAS, (libre?.piezas ?? actual?.piezas ?? pr.min) + 1)))}
            >
              +
            </button>
          </div>
          {libre ? (
            <>
              <span className="pack__price">{mxn(libre.precio)}</span>
              <span className="pack__unit">{mxn(porPieza(libre))} c/u</span>
              {libre.envioGratis && <span className="pack__extra">Envío gratis a todo México</span>}
            </>
          ) : (
            <span id="otra-ayuda" className="pack__unit">
              {otra === '' ? 'Escribe cuántos' : n < pr.min ? `El mínimo es ${pr.min}` : `Máximo ${MAX_PIEZAS} en línea; para más escríbenos`}
            </span>
          )}
          {libre && mejor && mejor.precio <= libre.precio && (
            <button type="button" className="pack__tip" onClick={() => elegirOtra(String(mejor.piezas))}>
              Con {mejor.piezas} pagas {mxn(mejor.precio)}: ¡te conviene!
            </button>
          )}
        </div>
      </div>
    </fieldset>
  );
}
