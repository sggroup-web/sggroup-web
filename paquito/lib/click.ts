import { NextResponse, type NextRequest } from 'next/server';
import { getServerSupabase } from './supabase';
import { CODE_PATTERN } from './links';
import { scanDevice, scanGeo } from './geo';

/**
 * Botón de una página de enlaces: registra el toque y manda al destino guardado en la base de datos
 * (nunca a una dirección que venga en la URL). Si algo falla, regresa a la página del QR.
 */
export async function handleButtonClick(request: NextRequest, rawCode: string, rawIndex: string, opts: { host: string | null; back: string }) {
  const code = rawCode.toLowerCase();
  const index = Number(rawIndex);
  const back = () => {
    const res = NextResponse.redirect(new URL(opts.back, request.url), 302);
    res.headers.set('Cache-Control', 'no-store');
    return res;
  };
  if (!CODE_PATTERN.test(code) || !Number.isInteger(index) || index < 0 || index > 49) return back();

  const supabase = getServerSupabase();
  if (!supabase) return back();
  const { data, error } = await supabase.rpc('link_click', {
    p_code: code,
    p_index: index,
    p_host: opts.host,
    p_device: scanDevice(request.headers.get('user-agent')),
    ...scanGeo(request.headers),
  });
  if (error) console.error('link_click', error.message);
  if (typeof data !== 'string' || !/^https?:\/\//i.test(data)) return back();

  const res = NextResponse.redirect(data, 302);
  res.headers.set('Cache-Control', 'no-store');
  res.headers.set('Referrer-Policy', 'no-referrer');
  return res;
}
