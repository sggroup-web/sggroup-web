'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { api } from '@/components/account/api';
import { mxn, nombreItem, type ItemPedido } from '@/lib/tienda';
import { citaTexto, type Cita } from '@/lib/entregas';
import { SITE } from '@/lib/site';

type Pedido = {
  id: string;
  folio: string;
  created_at: string;
  status: string;
  producto: string;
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
  entrega: Cita | null;
  reagendar_token: string;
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
  const [calendario, setCalendario] = useState<string | null>(null);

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
    setCalendario((r.body.calendario as string | null) ?? null);
  }, [session, todos]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  // Aviso de WhatsApp listo para mandar después de aplazar (se abre con un toque: el iPhone bloquea ventanas automáticas).
  const [avisos, setAvisos] = useState<Record<string, { texto: string; url: string }>>({});

  const aplazar = async (p: Pedido) => {
    if (!session || !p.entrega) return;
    if (!confirm(`¿Aplazar la entrega de ${p.folio} (${citaTexto(p.entrega)}) al día siguiente?`)) return;
    const r = await api(session, '/api/admin/pedidos', { method: 'PATCH', body: JSON.stringify({ id: p.id, accion: 'aplazar' }) });
    if (!r.ok) return setError(String(r.body.error ?? 'No se pudo aplazar.'));
    const nuevo = r.body.pedido as Pedido;
    setPedidos((ps) => ps.map((x) => (x.id === p.id ? nuevo : x)));
    const nombre = p.cliente_nombre.split(' ')[0];
    const link = String(r.body.reagendar);
    const texto = r.body.movido
      ? `Hola ${nombre}, soy de Paquito life 3D. Por una situación de último momento tenemos que aplazar tu entrega del pedido ${p.folio}. ¿Nos vemos mañana a la misma hora y en el mismo lugar? Quedaría: ${citaTexto(nuevo.entrega!)}.\n\nSi no te queda, elige otro día y hora aquí: ${link}\n\nUna disculpa por el cambio 🙏`
      : `Hola ${nombre}, soy de Paquito life 3D. Por una situación de último momento tenemos que aplazar tu entrega del pedido ${p.folio}. Por favor elige el día y la hora que mejor te queden aquí: ${link}\n\nUna disculpa por el cambio 🙏`;
    setAvisos((a) => ({
      ...a,
      [p.id]: {
        texto: r.body.movido ? 'Se movió al día siguiente.' : String(r.body.motivo ?? ''),
        url: `https://wa.me/52${p.cliente_tel}?text=${encodeURIComponent(texto)}`,
      },
    }));
  };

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
        {calendario && (
          <details className="admin-card pedidos__cal">
            <summary>📅 Ver las entregas en el calendario de tu iPhone (con aviso 1 hora antes)</summary>
            <ol>
              <li>
                Toca este botón desde tu iPhone:{' '}
                <a className="btn btn--primary btn--sm" href={calendario}>
                  Suscribirme al calendario de entregas
                </a>
              </li>
              <li>Toca «Suscribirse» y luego «Añadir». Si te deja elegir, desactiva «Eliminar alertas» para que suenen los avisos.</li>
              <li>Listo: cada entrega nueva aparece sola en tu Calendario con alarma 1 hora antes.</li>
            </ol>
            <p className="admin__muted">
              ¿No abre? Copia el enlace y agrégalo en Ajustes → Calendario → Cuentas → Añadir cuenta → Otra → Añadir calendario suscrito.{' '}
              <button type="button" className="pedido__mini" onClick={() => copiar('cal', calendario.replace('webcal://', 'https://'))}>
                {copiado === 'cal' ? '¡Copiado!' : 'Copiar enlace'}
              </button>{' '}
              Es privado: no lo compartas.
            </p>
          </details>
        )}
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
                  <strong>
                    {p.producto} · {p.paquete}
                  </strong>{' '}
                  · {mxn(Number(p.total_mxn))} ·{' '}
                  {p.producto === 'Llaveros NFC clicker' ? (p.configurados ? 'Configurados · ' : 'Sin configurar · ') : ''}{' '}
                  {p.entrega ? (
                    <strong className="pedido__cita">Entrega: {citaTexto(p.entrega)}</strong>
                  ) : p.envio_tipo === 'entrega' ? (
                    'Entrega en Toluca/Metepec'
                  ) : (
                    'Envío por paquetería'
                  )}
                </p>
                <ol className="pedido__items">
                  {p.items.map((it, i) => (
                    <li key={i}>
                      <b>{nombreItem(it)}</b>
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
                  <div className="pedido__btns">
                    <a
                      className="btn btn--primary btn--sm"
                      href={`https://wa.me/52${p.cliente_tel}?text=${encodeURIComponent(`Hola ${p.cliente_nombre.split(' ')[0]}, soy de Paquito life 3D. ${p.entrega ? `Te confirmo la entrega de tu pedido ${p.folio}: ${citaTexto(p.entrega)}. ¡Ahí nos vemos!` : `Tu pedido ${p.folio} está listo. ¿En qué punto de Toluca o Metepec te queda mejor la entrega?`}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {p.entrega ? 'Confirmar cita por WhatsApp' : 'Acordar entrega por WhatsApp'}
                    </a>
                    {p.entrega && (
                      <button type="button" className="btn btn--ghost btn--sm" onClick={() => aplazar(p)}>
                        Aplazar entrega
                      </button>
                    )}
                    {p.entrega && (
                      <a
                        className="btn btn--ghost btn--sm"
                        href={`https://wa.me/52${p.cliente_tel}?text=${encodeURIComponent(`Hola ${p.cliente_nombre.split(' ')[0]}, soy de Paquito life 3D. Si necesitas cambiar la entrega de tu pedido ${p.folio}, elige otro día y hora aquí: ${SITE.url}/tienda/reagendar?f=${p.folio}&k=${p.reagendar_token}`)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Mandar enlace para reagendar
                      </a>
                    )}
                    {avisos[p.id] && (
                      <p className="pedido__aviso">
                        {avisos[p.id].texto}{' '}
                        <a className="btn btn--primary btn--sm" href={avisos[p.id].url} target="_blank" rel="noopener noreferrer">
                          Avisar al cliente por WhatsApp
                        </a>
                      </p>
                    )}
                  </div>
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
