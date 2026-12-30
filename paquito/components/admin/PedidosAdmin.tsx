'use client';

import { useCallback, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getBrowserSupabase } from '@/lib/supabase';
import { api } from '@/components/account/api';
import { prepDe, mxn, nombreItem, type ItemPedido } from '@/lib/tienda';
import { citaTexto, fechaEnvio, type Cita } from '@/lib/entregas';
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
  entrega_at: string | null;
  reagendar_token: string;
  envio_carrier: string | null;
  envio_servicio_nombre: string | null;
  envio_costo: number | null;
  etiqueta_url: string | null;
  rastreo_url: string | null;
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

const ACTIVOS = ['pagado', 'preparando'];
const DIA = 24 * 60 * 60 * 1000;
/** Fecha límite: la cita si es entrega personal; si es envío, el día en que termina la preparación (a más tardar 18:00). */
const limite = (p: Pedido) =>
  p.entrega_at ? new Date(p.entrega_at).getTime() : new Date(`${fechaEnvio(prepDe(p.producto), new Date(p.created_at))}T18:00:00-06:00`).getTime();
/** Primero lo que hay que armar (lo más próximo arriba); luego lo terminado, lo más reciente arriba. */
function ordenar(ps: Pedido[]) {
  const act = ps.filter((p) => ACTIVOS.includes(p.status)).sort((a, b) => limite(a) - limite(b));
  const resto = ps.filter((p) => !ACTIVOS.includes(p.status));
  return { act, resto };
}
const diaMx = (t: number) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Mexico_City' });
function urgencia(p: Pedido): { txt: string; cls: string } {
  const t = limite(p);
  const hoy = diaMx(Date.now());
  const d = diaMx(t);
  if (t < Date.now()) return { txt: p.entrega_at ? 'Ya pasó la hora' : 'Mandar ya', cls: 'tarde' };
  if (d === hoy) return { txt: p.entrega_at ? 'Hoy' : 'Mandar hoy', cls: 'hoy' };
  if (d === diaMx(Date.now() + DIA)) return { txt: 'Mañana', cls: 'manana' };
  return {
    txt: new Date(t).toLocaleDateString('es-MX', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Mexico_City' }),
    cls: 'luego',
  };
}

function direccion(d: Pedido['direccion']) {
  if (!d) return '';
  return [d.nombre, d.line1, d.line2, `${d.postal_code ?? ''} ${d.city ?? ''}`.trim(), d.state].filter(Boolean).join('\n');
}

export function PedidosAdmin({ embebido = false }: { embebido?: boolean }) {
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

  const [comprando, setComprando] = useState('');
  const comprarGuia = async (p: Pedido) => {
    if (!session) return;
    if (
      !confirm(
        `¿Comprar la guía de ${p.folio} con ${p.envio_servicio_nombre}? Se descuenta de tu saldo de Envia (aprox. ${mxn(Number(p.envio_costo ?? 0))}).`,
      )
    )
      return;
    setComprando(p.id);
    setError('');
    const r = await api(session, '/api/admin/envia', { method: 'POST', body: JSON.stringify({ id: p.id }) });
    setComprando('');
    if (!r.ok) return setError(String(r.body.error ?? 'No se pudo comprar la guía.'));
    setPedidos((ps) => ps.map((x) => (x.id === p.id ? (r.body.pedido as Pedido) : x)));
    if (r.body.saldo != null)
      setAvisos((a) => ({ ...a, [`saldo-${p.id}`]: { texto: `Te quedan ${mxn(Number(r.body.saldo))} de saldo en Envia.`, url: '' } }));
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

  const barra = (
    <div className="pedidos__barra">
      <Notificaciones session={session} />
      <label className="pedidos__toggle">
        <input type="checkbox" checked={todos} onChange={(e) => setTodos(e.target.checked)} /> Ver también sin pagar
      </label>
      <button type="button" className="btn btn--ghost btn--sm" onClick={cargar}>
        Actualizar
      </button>
    </div>
  );
  const { act, resto } = ordenar(pedidos);

  const contenido = (
    <>
      {barra}
      <OrigenEnvio session={session} />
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
      {act.length > 0 && <h2 className="pedidos__h">🔥 Por armar: {act.length} (el más urgente arriba)</h2>}
      {[act, resto].map((lista, n) => (
        <div key={n}>
          {n === 1 && lista.length > 0 && <h2 className="pedidos__h">✅ Entregados, enviados y otros</h2>}
          <ul className="pedidos">
            {lista.map((p) => {
              const u = ACTIVOS.includes(p.status) ? urgencia(p) : null;
              const dir = direccion(p.direccion);
              const datosGuia = `${dir}\nTel: ${p.cliente_tel}\nCorreo: ${p.cliente_email}\nPaquete: ${p.producto.startsWith('Paqui-Toy') ? 'caja de 25 × 20 × 20 cm con relleno, 1 kg aprox. por figura' : `caja chica, ${pesoKg(p.cantidad)} kg aprox. (20 × 15 × 8 cm)`}`;
              const linkRastreo = p.guia ? (p.rastreo_url ?? rastreo(p.paqueteria, p.guia)) : null;
              const msgEnvio = p.guia
                ? `Hola ${p.cliente_nombre.split(' ')[0]}, tu pedido ${p.folio} ya va en camino por ${p.paqueteria ?? 'paquetería'}. Número de guía: ${p.guia}${linkRastreo ? `\nRastréalo aquí: ${linkRastreo}` : ''}`
                : '';
              return (
                <li key={p.id} className={`admin-card pedido pedido--${p.status}`}>
                  <div className="pedido__head">
                    {u && <span className={`pedido__urg pedido__urg--${u.cls}`}>{u.txt}</span>}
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
                      {p.envio_servicio_nombre && (
                        <p>
                          Eligió: <strong>{p.envio_servicio_nombre}</strong>
                          {p.envio_costo != null && ` · costo Envia ${mxn(Number(p.envio_costo))}`}
                        </p>
                      )}
                      {p.envio_carrier && !p.guia && (
                        <button type="button" className="btn btn--primary btn--sm" disabled={comprando === p.id} onClick={() => comprarGuia(p)}>
                          {comprando === p.id ? 'Comprando guía…' : '🏷️ Comprar guía con Envia'}
                        </button>
                      )}
                      {p.etiqueta_url && (
                        <a className="btn btn--primary btn--sm" href={p.etiqueta_url} target="_blank" rel="noopener noreferrer">
                          🖨️ Descargar etiqueta (PDF)
                        </a>
                      )}
                      {avisos[`saldo-${p.id}`] && <p className="admin__muted">{avisos[`saldo-${p.id}`].texto}</p>}
                      {!p.guia && p.envio_carrier && <p className="admin__muted">¿Prefieres hacerlo a mano? También puedes:</p>}
                      {!p.etiqueta_url && (
                        <div className="pedido__btns">
                          <button type="button" className="btn btn--ghost btn--sm" onClick={() => copiar(`${p.id}-dir`, datosGuia)}>
                            {copiado === `${p.id}-dir` ? '¡Copiado!' : '1. Copiar datos para la guía'}
                          </button>
                          <a className="btn btn--ghost btn--sm" href="https://envia.com" target="_blank" rel="noopener noreferrer">
                            2. Comprar guía en Envia.com
                          </a>
                        </div>
                      )}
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
        </div>
      ))}
    </>
  );

  if (embebido) return <div className="pedidos__embebido">{contenido}</div>;
  return (
    <div className="admin">
      <header className="admin__top">
        <a href="/admin" className="admin__brand" aria-label="Volver al panel">
          <img src="/brand/logo.webp" alt="Paquito life 3D" width={921} height={402} />
        </a>
        <span className="admin__title">Pedidos de la tienda</span>
      </header>
      <main className="admin__main">{contenido}</main>
    </div>
  );
}

const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/** Botón para recibir notificaciones en este celular. En iPhone solo funciona con el panel agregado a la pantalla de inicio. */
function Notificaciones({ session }: { session: Session | null | undefined }) {
  const [estado, setEstado] = useState<'cargando' | 'no' | 'instalar' | 'off' | 'on' | 'bloqueado'>('cargando');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    const soporta = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
    const instalada = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    if (!soporta) return setEstado(ios && !instalada ? 'instalar' : 'no');
    if (Notification.permission === 'denied') return setEstado('bloqueado');
    navigator.serviceWorker
      .register('/sw-pedidos.js')
      .then((r) => r.pushManager.getSubscription())
      .then((sub) => setEstado(sub ? 'on' : 'off'))
      .catch(() => setEstado('no'));
  }, []);

  const activar = async () => {
    if (!session) return;
    setMsg('');
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') return setEstado(perm === 'denied' ? 'bloqueado' : 'off');
      const k = await api(session, '/api/admin/push');
      if (!k.ok || !k.body.publicKey) throw new Error('llave');
      const reg = await navigator.serviceWorker.ready;
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(String(k.body.publicKey)) }));
      const r = await api(session, '/api/admin/push', {
        method: 'POST',
        body: JSON.stringify({ subscription: sub.toJSON(), etiqueta: navigator.userAgent.slice(0, 80) }),
      });
      if (!r.ok) throw new Error('guardar');
      setEstado('on');
      await api(session, '/api/admin/push', { method: 'POST', body: JSON.stringify({ prueba: true }) });
      setMsg('Listo. Te mandé una notificación de prueba.');
    } catch {
      setMsg('No se pudo activar. Intenta de nuevo.');
    }
  };

  const probar = async () => {
    if (!session) return;
    const r = await api(session, '/api/admin/push', { method: 'POST', body: JSON.stringify({ prueba: true }) });
    setMsg(r.ok ? `Prueba enviada a ${r.body.enviadas} celular(es).` : 'No se pudo mandar la prueba.');
  };

  if (estado === 'cargando') return null;
  return (
    <div className="pedidos__notif">
      {estado === 'on' && (
        <>
          <span>🔔 Notificaciones activadas en este celular</span>
          <button type="button" className="pedido__mini" onClick={probar}>
            Mandar prueba
          </button>
        </>
      )}
      {estado === 'off' && (
        <button type="button" className="btn btn--primary btn--sm" onClick={activar}>
          🔔 Recibir notificaciones de pedidos en este celular
        </button>
      )}
      {estado === 'instalar' && (
        <span>
          🔔 Para recibir notificaciones en el iPhone: abre esta página en Safari, toca <b>Compartir</b> → <b>Agregar a pantalla de inicio</b>, abre
          el panel desde ese icono y vuelve aquí.
        </span>
      )}
      {estado === 'bloqueado' && <span>🔕 Las notificaciones están bloqueadas. Actívalas en Ajustes → Notificaciones → Pedidos.</span>}
      {estado === 'no' && <span className="admin__muted">Este navegador no recibe notificaciones.</span>}
      {msg && <span className="admin__muted">{msg}</span>}
    </div>
  );
}

type Origen = { nombre: string; tel: string; email: string; calle: string; numero: string; colonia: string; cp: string; referencia?: string };

/** Dirección de donde mandas los paquetes (para cotizar y comprar guías). Se guarda privada en la base de datos. */
function OrigenEnvio({ session }: { session: Session | null | undefined }) {
  const [info, setInfo] = useState<{ configurado: boolean; origen: (Origen & { ciudad?: string }) | null } | null>(null);
  const [f, setF] = useState<Origen>({ nombre: '', tel: '', email: '', calle: '', numero: '', colonia: '', cp: '', referencia: '' });
  const [msg, setMsg] = useState('');

  useEffect(() => {
    if (!session) return;
    api(session, '/api/admin/envia').then((r) => {
      if (!r.ok) return;
      setInfo(r.body as never);
      const o = r.body.origen as Origen | null;
      if (o) setF({ ...o, referencia: o.referencia ?? '' });
    });
  }, [session]);

  if (!info) return null;
  const guardar = async () => {
    if (!session) return;
    setMsg('Guardando…');
    const r = await api(session, '/api/admin/envia', { method: 'PUT', body: JSON.stringify(f) });
    if (!r.ok) return setMsg(String(r.body.error ?? 'No se pudo guardar.'));
    setInfo({ ...info, origen: r.body.origen as never });
    setMsg('Listo: ya se cotiza el envío en tu tienda.');
  };
  const campo = (k: keyof Origen, label: string, extra: Record<string, string> = {}) => (
    <div className="field">
      <label htmlFor={`o-${k}`}>{label}</label>
      <input id={`o-${k}`} value={f[k] ?? ''} onChange={(e) => setF({ ...f, [k]: e.target.value })} {...extra} />
    </div>
  );
  const listo = info.configurado && info.origen;
  return (
    <details className="admin-card pedidos__cal" open={!listo}>
      <summary>
        🚚 Envíos con Envia:{' '}
        {!info.configurado
          ? 'falta la clave ENVIA_API_KEY en Vercel'
          : info.origen
            ? `conectado · mandas desde CP ${info.origen.cp}`
            : 'falta tu dirección de envío'}
      </summary>
      <p className="admin__muted">
        Es la dirección de donde salen los paquetes. Sirve para cotizar el envío en tu tienda y aparece como remitente en la guía. Solo la ves tú.
      </p>
      <div className="shop__grid">
        {campo('nombre', 'Nombre de quien manda')}
        {campo('tel', 'WhatsApp (10 dígitos)', { inputMode: 'tel' })}
        {campo('email', 'Correo', { type: 'email' })}
        {campo('cp', 'Código postal', { inputMode: 'numeric', maxLength: '5' })}
        {campo('colonia', 'Colonia')}
        {campo('calle', 'Calle')}
        {campo('numero', 'Número (e interior)')}
        {campo('referencia', 'Referencias (opcional)')}
      </div>
      <button type="button" className="btn btn--primary btn--sm" onClick={guardar}>
        Guardar dirección
      </button>{' '}
      {msg && <span className="admin__muted">{msg}</span>}
    </details>
  );
}
