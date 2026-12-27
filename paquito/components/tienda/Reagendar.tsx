'use client';

import { useState } from 'react';
import { AgendaEntrega, type CitaParcial } from './AgendaEntrega';
import { citaTexto, type Cita } from '@/lib/entregas';

export function Reagendar(props: { folio: string; k: string; actual: Cita | null; actualAt: string | null }) {
  const [cita, setCita] = useState<CitaParcial>({ punto: props.actual?.punto ?? null, fecha: null, hora: null });
  const [estado, setEstado] = useState<'' | 'enviando' | 'listo'>('');
  const [error, setError] = useState('');
  const [intentado, setIntentado] = useState(false);
  const [nueva, setNueva] = useState<Cita | null>(null);

  const guardar = async () => {
    setIntentado(true);
    setError('');
    if (!cita.punto || !cita.fecha || !cita.hora) return setError('Elige lugar, día y hora.');
    setEstado('enviando');
    const res = await fetch('/api/tienda/reagendar', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ f: props.folio, k: props.k, cita }),
    });
    const out = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(out.error || 'No se pudo guardar.');
      return setEstado('');
    }
    setNueva(out.cita);
    setEstado('listo');
  };

  if (estado === 'listo' && nueva)
    return (
      <p className="shop__alert" role="status">
        ¡Listo! Tu nueva entrega es <strong>{citaTexto(nueva)}</strong>. Ya nos llegó el aviso. ¡Ahí nos vemos!
      </p>
    );

  return (
    <div className="shop__step reagendar__box">
      <AgendaEntrega prepDias={null} valor={cita} onChange={setCita} marcar={intentado} ignorar={props.actualAt ?? undefined} />
      {error && (
        <p className="shop__error" role="alert">
          {error}
        </p>
      )}
      <button type="button" className="btn btn--primary btn--lg" onClick={guardar} disabled={estado === 'enviando'}>
        {estado === 'enviando' ? 'Guardando…' : 'Guardar nueva cita'}
      </button>
    </div>
  );
}
