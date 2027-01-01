import { SITE } from './site';

const DOMAIN_RE = /^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;

/** Hosts que son de la página principal (todo lo demás se trata como dominio propio de un cliente). */
export function isMainHost(host: string) {
  const h = host.toLowerCase().split(':')[0];
  return (
    !h ||
    h === SITE.domain ||
    h === `www.${SITE.domain}` ||
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h.endsWith('.vercel.app')
  );
}

/**
 * "https://QR.MiNegocio.com/abc" → "qr.minegocio.com". null si no es un dominio válido.
 * Los subdominios de paquitolife3d.com.mx (ej. krollo.paquitolife3d.com.mx) solo los puede usar
 * el administrador para un lote (allowOwnSubdomain); los clientes con plan usan su propio dominio.
 */
export function normalizeDomain(input: string, { allowOwnSubdomain = false } = {}): string | null {
  let v = input.trim().toLowerCase();
  v = v.replace(/^[a-z]+:\/\//, '').split(/[/?#]/)[0].replace(/\.$/, '');
  if (v.length > 253 || !DOMAIN_RE.test(v)) return null;
  if (isMainHost(v) || v.endsWith('.vercel.app')) return null;
  if (v.endsWith(`.${SITE.domain}`) && !allowOwnSubdomain) return null;
  return v;
}
