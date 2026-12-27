import { citaTexto, punto, type Cita } from './entregas';
import { nombreItem, type ItemPedido } from './tienda';
import { SITE } from './site';

// Calendario de entregas en formato iCalendar (.ics): lo leen el Calendario del iPhone, Google Calendar y Outlook.
// Cada entrega trae una alarma 1 hora antes para que dé tiempo de salir.

type PedidoCal = {
  id: string;
  folio: string;
  entrega: Cita | null;
  entrega_at: string | null;
  items: ItemPedido[];
  cliente_nombre: string;
  cliente_tel: string;
  paquete: string;
  producto: string;
  status: string;
};

const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

/** Corta las líneas a 75 caracteres, como pide el formato. */
function fold(line: string) {
  const out: string[] = [];
  let rest = line;
  while (rest.length > 74) {
    out.push(rest.slice(0, 74));
    rest = ' ' + rest.slice(74);
  }
  out.push(rest);
  return out.join('\r\n');
}

function evento(p: PedidoCal, cliente = false) {
  if (!p.entrega || !p.entrega_at) return [];
  const ini = new Date(p.entrega_at);
  const fin = new Date(ini.getTime() + 30 * 60 * 1000);
  const lugar = punto(p.entrega.punto)?.nombre ?? p.entrega.punto;
  const desc = cliente
    ? [
        `Tu pedido ${p.folio} · ${p.producto} · ${p.paquete}`,
        `Lugar: ${lugar}`,
        `¿Dudas o necesitas cambiar la cita? WhatsApp ${SITE.whatsappDisplay}: https://wa.me/${SITE.whatsapp}`,
      ].join('\n')
    : [
        `Pedido ${p.folio} · ${p.producto} · ${p.paquete}`,
        ...p.items.map((it, i) => `${i + 1}. ${nombreItem(it)}${it.enlace ? ` → ${it.enlace}` : ''}`),
        `Cliente: ${p.cliente_nombre} · WhatsApp ${p.cliente_tel}`,
        `https://wa.me/52${p.cliente_tel}`,
      ].join('\n');
  return [
    'BEGIN:VEVENT',
    `UID:${p.id}${cliente ? '-cliente' : ''}@${SITE.domain}`,
    `DTSTAMP:${stamp(new Date())}`,
    `DTSTART:${stamp(ini)}`,
    `DTEND:${stamp(fin)}`,
    `SUMMARY:${esc(cliente ? `Recoger tu pedido de ${SITE.name} · ${lugar}` : `${p.status === 'cancelado' ? 'CANCELADO · ' : ''}Entrega ${p.folio} · ${lugar}`)}`,
    `LOCATION:${esc(`${lugar}, Estado de México`)}`,
    `DESCRIPTION:${esc(desc)}`,
    p.status === 'cancelado' ? 'STATUS:CANCELLED' : 'STATUS:CONFIRMED',
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    `DESCRIPTION:${esc(cliente ? `En 1 hora recoges tu pedido en ${lugar}` : `En 1 hora: entrega ${p.folio} en ${lugar}`)}`,
    'TRIGGER:-PT1H',
    'END:VALARM',
    'END:VEVENT',
  ];
}

export function calendarioICS(
  pedidos: PedidoCal[],
  opts: { nombre: string; metodo?: 'PUBLISH' | 'REQUEST'; cliente?: boolean } = { nombre: 'Entregas' },
) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${SITE.name}//Entregas//ES`,
    'CALSCALE:GREGORIAN',
    `METHOD:${opts.metodo ?? 'PUBLISH'}`,
    `X-WR-CALNAME:${esc(opts.nombre)}`,
    'X-WR-TIMEZONE:America/Mexico_City',
    'REFRESH-INTERVAL;VALUE=DURATION:PT15M',
    'X-PUBLISHED-TTL:PT15M',
    ...pedidos.flatMap((p) => evento(p, opts.cliente)),
    'END:VCALENDAR',
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

export const citaDe = (p: { entrega: Cita | null }) => (p.entrega ? citaTexto(p.entrega) : '');
