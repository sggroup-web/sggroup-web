'use client';

import { useEffect, useMemo, useState } from 'react';
import { DIAS_VISIBLES, HORA_LISTO, PUNTOS, citaISO, fechaLarga, horasDelDia, primerDia, sumarDias, type PuntoId } from '@/lib/entregas';

export type CitaParcial = { punto: PuntoId | null; fecha: string | null; hora: string | null };

const DIAS_SEMANA = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];

/** Punto de entrega + calendario (desde hoy + días de preparación) + hora (9 a 17). */
export function AgendaEntrega(props: {
  /** Días de preparación del producto; null al reagendar (ya está listo). */
  prepDias: number | null;
  valor: CitaParcial;
  onChange: (c: CitaParcial) => void;
  marcar: boolean;
  /** Al reagendar: la cita actual de este mismo pedido no cuenta como ocupada. */
  ignorar?: string;
}) {
  const { valor: v, onChange } = props;
  const [ocupados, setOcupados] = useState<Map<number, Set<string>>>(new Map());
  const [min, setMin] = useState<string | null>(null);

  // La fecha de hoy se calcula en el navegador (evita diferencias con la página ya generada).
  useEffect(() => {
    setMin(primerDia(props.prepDias));
    fetch('/api/tienda/horarios')
      .then((r) => r.json())
      .then((d: { ocupados?: { at: string; punto: string }[] }) => {
        const m = new Map<number, Set<string>>();
        for (const o of d.ocupados ?? []) {
          const t = new Date(o.at).getTime();
          if (props.ignorar && t === new Date(props.ignorar).getTime()) continue;
          m.set(t, (m.get(t) ?? new Set()).add(o.punto));
        }
        setOcupados(m);
      })
      .catch(() => {});
  }, [props.prepDias, props.ignorar]);

  // Cuadrícula de semanas (lunes a domingo) que cubre los días disponibles.
  const celdas = useMemo(() => {
    if (!min) return [];
    const dow = (new Date(`${min}T12:00:00Z`).getUTCDay() + 6) % 7; // 0 = lunes
    const out: (string | null)[] = Array.from({ length: dow }, () => null);
    for (let i = 0; i < DIAS_VISIBLES; i++) out.push(sumarDias(min, i));
    while (out.length % 7) out.push(null);
    return out;
  }, [min]);

  // Una hora está libre si nadie la apartó o si la apartaron en el mismo punto (ahí ya vamos a estar).
  const libre = (fecha: string, hora: string, p = v.punto) => {
    const puntos = ocupados.get(new Date(citaISO({ fecha, hora })).getTime());
    return !puntos || (p !== null && puntos.size === 1 && puntos.has(p));
  };

  return (
    <div className="agenda">
      <div className={`agenda__bloque${props.marcar && !v.punto ? ' is-bad' : ''}`}>
        <span className="agenda__tit">¿Dónde?</span>
        <div className="agenda__puntos">
          {PUNTOS.map((p) => (
            <label key={p.id} className={`chip${v.punto === p.id ? ' is-on' : ''}`}>
              <input
                type="radio"
                name="punto"
                checked={v.punto === p.id}
                onChange={() => onChange({ ...v, punto: p.id, hora: v.fecha && v.hora && libre(v.fecha, v.hora, p.id) ? v.hora : null })}
              />
              {p.nombre}
            </label>
          ))}
        </div>
      </div>

      <div className={`agenda__bloque${props.marcar && !v.fecha ? ' is-bad' : ''}`}>
        <span className="agenda__tit">¿Qué día?</span>
        <p className="agenda__nota">
          {props.prepDias === null
            ? 'Elige el nuevo día.'
            : `Necesitamos ${props.prepDias} día${props.prepDias === 1 ? '' : 's'} de trabajo para prepararlo.`}
          {min && props.prepDias !== null ? ` Lo más pronto: ${fechaLarga(min)} desde las ${HORA_LISTO}.` : ''} Sábados desde las 14:00.
        </p>
        <div className="cal" role="grid" aria-label="Elige el día de entrega">
          {DIAS_SEMANA.map((d) => (
            <span key={d} className="cal__dow" aria-hidden="true">
              {d}
            </span>
          ))}
          {celdas.map((f, i) =>
            f ? (
              <button
                key={f}
                type="button"
                className={`cal__dia${v.fecha === f ? ' is-on' : ''}`}
                onClick={() =>
                  onChange({ ...v, fecha: f, hora: v.hora && libre(f, v.hora) && horasDelDia(f, props.prepDias).includes(v.hora) ? v.hora : null })
                }
                aria-pressed={v.fecha === f}
                aria-label={fechaLarga(f)}
              >
                <span>{Number(f.slice(8))}</span>
                {(f.slice(8) === '01' || i === celdas.findIndex(Boolean)) && (
                  <small>{new Date(`${f}T12:00:00Z`).toLocaleDateString('es-MX', { month: 'short', timeZone: 'UTC' })}</small>
                )}
              </button>
            ) : (
              <span key={`v${i}`} />
            ),
          )}
        </div>
      </div>

      {v.fecha && (
        <div className={`agenda__bloque${props.marcar && !v.hora ? ' is-bad' : ''}`}>
          <span className="agenda__tit">¿A qué hora? ({fechaLarga(v.fecha)})</span>
          <div className="agenda__horas">
            {horasDelDia(v.fecha, props.prepDias).map((h) => {
              const ok = libre(v.fecha!, h);
              return (
                <button
                  key={h}
                  type="button"
                  className={`chip${v.hora === h ? ' is-on' : ''}`}
                  disabled={!ok}
                  onClick={() => onChange({ ...v, hora: h })}
                  aria-pressed={v.hora === h}
                  title={ok ? undefined : 'A esa hora ya hay una entrega en otro lugar'}
                >
                  {h}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
