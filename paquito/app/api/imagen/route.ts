import { getServerSupabase } from '@/lib/supabase';
import { getRequestUser, getServiceSupabase, json } from '@/lib/supabase-server';
import { CODE_PATTERN, normalizePin } from '@/lib/links';
import { IMAGE_BUCKET } from '@/lib/link-page';
import { planById } from '@/lib/plans';

// Sube el logo o la portada de una página de enlaces a Supabase Storage.
// Quién puede subir:
//  - un llavero con su código + PIN (carpeta k/<id del llavero>),
//  - un cliente con plan activo o un administrador, con su sesión (carpeta u/<id del usuario>).
// La foto ya llega recortada y comprimida desde el navegador; aquí se revisa tamaño y formato.
export const dynamic = 'force-dynamic';

const MAX_BYTES = 700 * 1024;
/** Cuántas fotos se conservan por carpeta; las más viejas se borran (las que se subieron y no se usaron). */
const KEEP = { k: 6, u: 60 } as const;

function sniff(bytes: Uint8Array): 'webp' | 'jpg' | null {
  if (bytes.length > 12 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  const ascii = (a: number, b: number) => String.fromCharCode(...bytes.slice(a, b));
  if (bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'webp';
  return null;
}

function randomName() {
  const abc = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const r = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(r, (n) => abc[n % abc.length]).join('');
}

const PIN_MESSAGES: Record<string, string> = {
  not_found: 'Ese código no existe.',
  wrong_pin: 'El PIN no coincide.',
  locked: 'Demasiados intentos. Espera unos minutos.',
};

export async function POST(request: Request) {
  const db = getServiceSupabase();
  if (!db) return json({ error: 'Las fotos no están disponibles por ahora.' }, 503);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: 'No recibimos la foto.' }, 400);
  }
  const file = form.get('file');
  if (!(file instanceof Blob) || file.size === 0) return json({ error: 'No recibimos la foto.' }, 400);
  if (file.size > MAX_BYTES) return json({ error: 'La foto es muy pesada (máximo 700 KB).' }, 413);

  // ¿Quién sube y en qué carpeta?
  let folder: string;
  let scope: keyof typeof KEEP;
  let usedFilter: string; // qué enlaces pueden estar usando fotos de esta carpeta
  const code = String(form.get('code') ?? '')
    .trim()
    .toLowerCase();
  if (code) {
    const pin = normalizePin(String(form.get('pin') ?? ''));
    const anon = getServerSupabase();
    if (!anon || !CODE_PATTERN.test(code) || pin.length !== 8) return json({ error: 'Código o PIN inválido.' }, 401);
    // Misma revisión que el panel (cuenta intentos fallidos y bloquea si abusan).
    const { data, error } = await anon.rpc('self_link_get', {
      p_code: code,
      p_pin: pin,
    });
    const status = error ? 'error' : ((Array.isArray(data) ? data[0]?.status : null) ?? 'error');
    if (status !== 'ok') return json({ error: PIN_MESSAGES[status] ?? 'No pudimos revisar tu PIN.' }, 401);
    const { data: link } = await db.from('links').select('id, allow_page').eq('code', code).maybeSingle();
    if (!link) return json({ error: 'Ese código no existe.' }, 404);
    if (!link.allow_page) return json({ error: 'Este llavero no incluye la página con fotos.' }, 403);
    folder = `k/${link.id}`;
    usedFilter = `id.eq.${link.id}`;
    scope = 'k';
  } else {
    const user = await getRequestUser(request);
    if (!user) return json({ error: 'Vuelve a entrar a tu cuenta.' }, 401);
    const [{ data: admin }, { data: sub }] = await Promise.all([
      db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle(),
      db.from('subscriptions').select('status, plan_id').eq('user_id', user.id).maybeSingle(),
    ]);
    if (!admin && (sub?.status !== 'authorized' || !planById(sub.plan_id)?.linkPage))
      return json({ error: 'Las fotos vienen en los planes Negocio y Marca propia.' }, 403);
    folder = `u/${user.id}`;
    usedFilter = admin ? `owner_id.is.null,owner_id.eq.${user.id}` : `owner_id.eq.${user.id}`;
    scope = 'u';
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) return json({ error: 'Formato no válido. Usa una foto JPG o PNG.' }, 415);

  const path = `${folder}/${randomName()}.${ext}`;
  const { error: upErr } = await db.storage.from(IMAGE_BUCKET).upload(path, bytes, {
    contentType: ext === 'webp' ? 'image/webp' : 'image/jpeg',
    cacheControl: '31536000',
    upsert: false,
  });
  if (upErr) {
    console.error('imagen upload', upErr.message);
    return json({ error: 'No pudimos guardar la foto. Intenta de nuevo.' }, 502);
  }

  // Limpieza: deja solo las más recientes de esa carpeta, sin tocar nunca las que ya se usan en una página.
  const { data: files } = await db.storage.from(IMAGE_BUCKET).list(folder, {
    limit: 200,
    sortBy: { column: 'created_at', order: 'desc' },
  });
  const used = new Set<string>();
  const { data: pages } = await db.from('links').select('page').not('page', 'is', null).or(usedFilter);
  for (const row of pages ?? []) for (const k of ['avatar', 'cover']) if (row.page?.[k]) used.add(row.page[k]);
  const old = (files ?? [])
    .slice(KEEP[scope])
    .map((f) => `${folder}/${f.name}`)
    .filter((p) => !used.has(p));
  if (old.length) await db.storage.from(IMAGE_BUCKET).remove(old);

  return json({ path });
}
