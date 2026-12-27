'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { api } from '@/components/account/api';
import { DISENOS, mxn, type ItemPedido } from '@/lib/tienda';

type Pedido = {
  id: string;
  folio: string;
  created_at: string;
  status: string;
  paquete: string;
  cantidad: number;
  envio_tipo: 'entrega' | 'envio';
  total_mxn: number;
  configurados: boolean;
  items: ItemPedido[];
  cliente_nombre: string;
  cliente_email: string;
  cliente_tel: string;
  direccion: Record<string, string | null> | null;
  notas: string | null;
  paqueteria: string | null;
  guia: string | null;
};

const ESTADOS: Record<string, string> = {
  pendiente: 'Sin pagar',
  pagado: 'Pagado · por hacer',
  preparando: 'Imprimiendo / armando',
  enviado: 'Enviado',
  entregado: 'Entregado',
  cancelado: 'Cancelado',
};
const PAQUETERIAS = ['DHL', 'Estafeta', 'FedEx', 'Otra'];
const rastreo = (p: string | null, g: string) =>
  p === 'DHL'
    ? `https://www.dhl.com/mx-es/home/rastreo.html?tracking-id=${encodeURIComponent(g)}`
    : p === 'FedEx'
      ? `https://www.fedex.com/fedextrack/?trknbr=${encodeURIComponent(g)}`
      : null;

const nombre = (id: string) => DISENOS.find((d) => d.id === id)?.nombre ?? id;
const fecha = (d: string) => new Date(d).toLocaleString('es-MX', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
/** Peso aproximado para cotizar la guía: ~15 g por llavero + caja y relleno. */
const pesoKg = (n: number) => Math.max(0.5, Math.ceil(((n * 15 + 200) / 1000) * 10) / 10);

function direccion(d: Pedido['direccion']) {
  if (!d) return '';
  return [d.nombre, d.line1, d.line2, `${d.postal_code ?? ''} ${d.city ?? ''}`.trim(), d.state].filter(Boolean).join('\n');
}

export function PedidosAdmin() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [todos, setTodos] = useState(false);
  const [error, setError] = useState('');
  const [copiado, setCopiado] = useState('');

  useEffect(() => {
    getBrowserSupabase()
      ?.auth.getSession()
      .then(({ data }) => setSession(data.session));
  }, []);

  const cargar = useCallback(async () => {
    if (!session) return;
    const r = await api(session, `/api/admin/pedidos${todos ? '?todos=1' : ''}`);
    if (!r.ok) return setError(r.status === 403 ? 'Tu usuario no es administrador.' : 'No se pudieron cargar los pedidos.');
    setError('');
    setPedidos(r.body.pedidos as Pedido[]);
  }, [session, todos]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const guardar = async (id: string, cambios: Partial<Pedido>) => {
    if (!session) return;
    const r = await api(session, '/api/admin/pedidos', { method: 'PATCH', body: JSON.stringify({ id, ...cambios }) });
    if (!r.ok) return setError('No se pudo guardar.');
    setPedidos((ps) => ps.map((p) => (p.id === id ? (r.body.pedido as Pedido) : p)));
  };

  const copiar = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiado(key);
    setTimeout(() => setCopiado(''), 1800);
  };

  if (session === undefined) return <p className="admin__muted pedidos__pad">Cargando…</p>;
  if (!session)
    return (
      <div className="admin pedidos__pad">
        <p>
          Primero entra al panel: <a href="/admin">/admin</a>
        </p>
      </div>
    );

  return (
    <div className="admin">
      <header className="admin__top">
        <a href="/admin" className="admin__brand" aria-label="Volver al panel">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        <span className="admin__title">Pedidos de la tienda</span>
        <div className="admin__user">
          <label className="pedidos__toggle">
            <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Ver también sin pagar
          </label>
          <button type="button" className="btn btn--ghost btn--sm" onClick={cargar}>
            Actualizar
          </button>
        </div>
      </header>
      <main className="admin__main">
        {error && <p className="admin-error">{error}</p>}
        {pedidos.length === 0 && !error && <p className="admin__muted">Todavía no hay pedidos pagados.</p>}
        <ul className="pedidos">
          {pedidos.map((p) => {
            const dir = direccion(p.direccion);
            const datosGuia = `${dir}\nTel: ${p.cliente_tel}\nCorreo: ${p.cliente_email}\nPaquete: caja chica, ${pesoKg(p.cantidad)} kg aprox. (20 × 15 × 8 cm)`;
            const linkRastreo = p.guia ? rastreo(p.paqueteria, p.guia) : null;
            const msgEnvio = p.guia
              ? `Hola ${p.cliente_nombre.split(' ')[0]}, tu pedido ${p.folio} ya va en camino por ${p.paqueteria ?? 'paquetería'}. Número de guía: ${p.guia}${linkRastreo ? `\nRastréalo aquí: ${linkRastreo}` : ''}`
              : '';
            return (
              <li key={p.id} className={`admin-card pedido pedido--${p.status}`}>
                <div className="pedido__head">
                  <strong className="pedido__folio">{p.folio}</strong>
                  <span>{fecha(p.created_at)}</span>
                  <select value={p.status} onChange={(e) => guardar(p.id, { status: e.target.value })} aria-label="Estado del pedido">
                    {Object.entries(ESTADOS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
                <p>
                  <strong>{p.paquete}</strong> · {mxn(Number(p.total_mxn))} · {p.configurados ? 'Configurados' : 'Sin configurar'} ·{' '}
                  {p.envio_tipo === 'entrega' ? 'Entrega en Toluca/Metepec' : 'Envío por paquetería'}
                </p>
                <ol className="pedido__items">
                  {p.items.map((it, i) => (
                    <li key={i}>
                      <b>{nombre(it.diseno)}</b>
                      {p.configurados && it.enlace && (
                        <>
                          {' → '}
                          <code>{it.enlace}</code>{' '}
                          <button type="button" className="pedido__mini" onClick={() => copiar(`${p.id}-${i}`, it.enlace!)}>
                            {copiado === `${p.id}-${i}` ? '¡Copiado!' : 'Copiar'}
                          </button>
                        </>
                      )}
                    </li>
                  ))}
                </ol>
                <p className="pedido__cliente">
                  {p.cliente_nombre} · {p.cliente_tel} · {p.cliente_email}
                  {p.notas && (
                    <>
                      <br />
                      Notas: {p.notas}
                    </>
                  )}
                </p>

                {p.envio_tipo === 'entrega' ? (
                  <a
                    className="btn btn--primary btn--sm"
                    href={`https://wa.me/52${p.cliente_tel}?text=${encodeURIComponent(`Hola ${p.cliente_nombre.split(' ')[0]}, soy de Paquito life 3D. Tu pedido ${p.folio} está listo. ¿En qué punto de Toluca o Metepec te queda mejor la entrega?`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Acordar entrega por WhatsApp
                  </a>
                ) : (
                  <div className="pedido__envio">
                    <pre>{dir || 'Sin dirección'}</pre>
                    <div className="pedido__btns">
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => copiar(`${p.id}-dir`, datosGuia)}>
                        {copiado === `${p.id}-dir` ? '¡Copiado!' : '1. Copiar datos para la guía'}
                      </button>
                      <a className="btn btn--ghost btn--sm" href="https://envia.com" target="_blank" rel="noopener noreferrer">
                        2. Comprar guía en Envia.com
                      </a>
                    </div>
                    <div className="pedido__guia">
                      <select defaultValue={p.paqueteria ?? ''} id={`paq-${p.id}`} aria-label="Paquetería">
                        <option value="">Paquetería…</option>
                        {PAQUETERIAS.map((x) => (
                          <option key={x}>{x}</option>
                        ))}
                      </select>
                      <input id={`guia-${p.id}`} defaultValue={p.guia ?? ''} placeholder="Número de guía" />
                      <button
                        type="button"
                        className="btn btn--primary btn--sm"
                        onClick={() => {
                          const paqueteria = (document.getElementById(`paq-${p.id}`) as HTMLSelectElement).value;
                          const guia = (document.getElementById(`guia-${p.id}`) as HTMLInputElement).value;
                          guardar(p.id, { paqueteria, guia, status: guia ? 'enviado' : p.status });
                        }}
                      >
                        3. Guardar guía
                      </button>
                    </div>
                    {p.guia && (
                      <a
                        className="btn btn--primary btn--sm"
                        href={`https://wa.me/52${p.cliente_tel}?text=${encodeURIComponent(msgEnvio)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        4. Mandar guía al cliente por WhatsApp
                      </a>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </main>
    </div>
  );
}
