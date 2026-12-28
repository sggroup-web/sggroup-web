import { json } from '@/lib/supabase-server';
import { buscarCP } from '@/lib/envia';

/** Ciudad, estado y colonias de un código postal para llenar la dirección del cliente. */
export async function GET(request: Request) {
  const cp = new URL(request.url).searchParams.get('cp') ?? '';
  if (!/^\d{5}$/.test(cp)) return json({ error: 'Escribe tu código postal a 5 dígitos.' }, 400);
  const r = await buscarCP(cp).catch(() => null);
  if (!r) return json({ error: 'No encontramos ese código postal. Revísalo, por favor.' }, 404);
  return json(r);
}
