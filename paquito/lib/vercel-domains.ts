// Dominios propios de clientes (plan Marca propia) usando la API de Vercel. SOLO SERVIDOR.
// VERCEL_API_TOKEN, VERCEL_PROJECT_ID y VERCEL_TEAM_ID van en las variables de entorno de Vercel.
import { SITE } from './site';

const API = process.env.VERCEL_API_URL ?? 'https://api.vercel.com';

export const isVercelDomainsConfigured = () => Boolean(process.env.VERCEL_API_TOKEN && process.env.VERCEL_PROJECT_ID);

function withTeam(path: string) {
  const team = process.env.VERCEL_TEAM_ID;
  return team ? `${path}${path.includes('?') ? '&' : '?'}teamId=${encodeURIComponent(team)}` : path;
}

async function vercel(path: string, init: RequestInit = {}) {
  const res = await fetch(`${API}${withTeam(path)}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.VERCEL_API_TOKEN}`, 'Content-Type': 'application/json', ...init.headers },
    cache: 'no-store',
  });
  const body = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, body };
}

const project = () => encodeURIComponent(process.env.VERCEL_PROJECT_ID ?? '');

/** Da de alta el dominio en el proyecto. Si ya estaba en este proyecto, no pasa nada. */
export async function addDomain(domain: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  const r = await vercel(`/v10/projects/${project()}/domains`, { method: 'POST', body: JSON.stringify({ name: domain }) });
  if (r.ok) return { ok: true };
  const code = r.body?.error?.code as string | undefined;
  if (code === 'domain_already_in_use' || code === 'domain_taken') {
    // ¿Ya está en ESTE proyecto? Entonces está bien.
    const own = await vercel(`/v9/projects/${project()}/domains/${encodeURIComponent(domain)}`);
    if (own.ok) return { ok: true };
    return { ok: false, reason: 'in_use' };
  }
  console.error('Vercel addDomain', r.status, code);
  return { ok: false, reason: 'error' };
}

export async function removeDomain(domain: string) {
  const r = await vercel(`/v9/projects/${project()}/domains/${encodeURIComponent(domain)}`, { method: 'DELETE' });
  return r.ok || r.status === 404;
}

export type DomainStatus = {
  /** true cuando el dominio ya apunta a nosotros y funciona. */
  ready: boolean;
  /** Registro DNS que el cliente debe crear. */
  dns: { type: 'CNAME' | 'A'; name: string; value: string };
  /** Registros TXT extra que Vercel pide cuando el dominio se usaba en otra cuenta. */
  verification: { type: string; domain: string; value: string }[];
};

export async function domainStatus(domain: string): Promise<DomainStatus | null> {
  const [info, config] = await Promise.all([
    vercel(`/v9/projects/${project()}/domains/${encodeURIComponent(domain)}`),
    vercel(`/v6/domains/${encodeURIComponent(domain)}/config`),
  ]);
  if (!info.ok) return null;
  // Subdominios nuestros (krollo.paquitolife3d.com.mx): el dominio raíz es siempre el nuestro.
  const apex = domain.endsWith(`.${SITE.domain}`) ? SITE.domain : (info.body?.apexName ?? domain);
  const isApex = apex === domain;
  const sub = isApex ? '@' : domain.slice(0, -(apex.length + 1));
  return {
    ready: Boolean(info.body?.verified) && config.ok && config.body?.misconfigured === false,
    dns: isApex ? { type: 'A', name: '@', value: '76.76.21.21' } : { type: 'CNAME', name: sub, value: 'cname.vercel-dns.com' },
    verification: Array.isArray(info.body?.verification) ? info.body.verification : [],
  };
}
