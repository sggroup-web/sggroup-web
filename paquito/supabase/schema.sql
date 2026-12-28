-- =============================================================================
-- Paquito life 3D — Enlaces dinámicos para QR y NFC
-- Cómo usarlo: en Supabase abre "SQL Editor", pega TODO este archivo y presiona "Run".
-- Se puede volver a ejecutar sin perder datos.
-- =============================================================================

-- 1. ADMINISTRADORES ----------------------------------------------------------
-- Solo los usuarios que estén en esta tabla pueden ver y editar enlaces.
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

drop policy if exists "admins_select_self" on public.admins;
create policy "admins_select_self" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin()
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- 2. ENLACES ------------------------------------------------------------------
-- Código corto aleatorio sin caracteres confusos (sin 0, o, 1, l, i).
create or replace function public.random_link_code()
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789abcdefghjkmnpqrstuvwxyz';
  candidate text;
begin
  loop
    candidate := '';
    for i in 1..6 loop
      candidate := candidate || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.links where code = candidate);
  end loop;
  return candidate;
end;
$$;

create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default public.random_link_code(),
  title text not null,
  client text,
  destination text not null,
  active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint links_code_format check (code ~ '^[a-z0-9][a-z0-9-]{2,31}$'),
  constraint links_title_length check (char_length(title) between 1 and 120),
  constraint links_client_length check (client is null or char_length(client) <= 120),
  -- Solo http(s): evita enlaces "javascript:" u otros esquemas peligrosos.
  constraint links_destination_format check (
    destination ~* '^https?://[^[:space:]]+$' and char_length(destination) <= 2048
  ),
  constraint links_notes_length check (notes is null or char_length(notes) <= 1000)
);

-- Llaveros que configura el cliente (se agregaron después; estas líneas actualizan instalaciones previas).
-- self_service: el comprador elige el destino con su código + PIN impreso en la tarjetita.
alter table public.links alter column destination drop not null;
alter table public.links add column if not exists self_service boolean not null default false;
alter table public.links add column if not exists pin text;
alter table public.links add column if not exists batch text;
alter table public.links add column if not exists claimed_at timestamptz;

alter table public.links drop constraint if exists links_destination_format;
alter table public.links add constraint links_destination_format check (
  destination is null or (destination ~* '^https?://[^[:space:]]+$' and char_length(destination) <= 2048)
);
-- PIN de 8 caracteres sin letras ni números confusos (sin 0, O, 1, I, L).
alter table public.links drop constraint if exists links_pin_format;
alter table public.links add constraint links_pin_format check (pin is null or pin ~ '^[2-9A-HJKMNP-Z]{8}$');
alter table public.links drop constraint if exists links_self_service_pin;
alter table public.links add constraint links_self_service_pin check (not self_service or pin is not null);
alter table public.links drop constraint if exists links_batch_length;
alter table public.links add constraint links_batch_length check (batch is null or char_length(batch) between 1 and 60);
create index if not exists links_batch_idx on public.links (batch) where batch is not null;
-- copies: cuántos llaveros físicos llevan este mismo QR (mismo código y PIN). Al cambiar el destino, cambian todos.
alter table public.links add column if not exists copies int not null default 1;
alter table public.links drop constraint if exists links_copies_range;
alter table public.links add constraint links_copies_range check (copies between 1 and 1000);

-- Página de enlaces: en vez de llevar a UN lugar, el QR abre una mini página con varios botones
-- (WhatsApp, Instagram, menú…). Se guarda aquí; si hay página, destination queda vacío.
create or replace function public.link_page_valid(p jsonb)
returns boolean
language sql immutable
set search_path = ''
as $$
  select p is null or (
    jsonb_typeof(p) = 'object'
    and pg_column_size(p) < 8000
    and jsonb_typeof(p -> 'title') = 'string' and char_length(p ->> 'title') between 1 and 60
    and (p -> 'bio' is null or (jsonb_typeof(p -> 'bio') = 'string' and char_length(p ->> 'bio') <= 160))
    -- 7 diseños (los 4 primeros nombres se siguen aceptando: la página los traduce).
    and coalesce(p ->> 'theme', 'limpio') in ('plata', 'limpio', 'pop', 'dorado', 'acuarela', 'neon', 'cristal', 'azul', 'negro', 'claro', 'amarillo')
    and (p -> 'handle' is null or (jsonb_typeof(p -> 'handle') = 'string' and char_length(p ->> 'handle') <= 40))
    -- Colores que elige la persona: solo #rrggbb.
    and (p -> 'colors' is null or (
      jsonb_typeof(p -> 'colors') = 'object'
      and (p -> 'colors' -> 'bg' is null or (jsonb_typeof(p -> 'colors' -> 'bg') = 'string' and (p -> 'colors' ->> 'bg') ~* '^#[0-9a-f]{6}$'))
      and (p -> 'colors' -> 'accent' is null or (jsonb_typeof(p -> 'colors' -> 'accent') = 'string' and (p -> 'colors' ->> 'accent') ~* '^#[0-9a-f]{6}$'))
    ))
    and (p -> 'mono' is null or jsonb_typeof(p -> 'mono') = 'boolean')
    and jsonb_typeof(p -> 'buttons') = 'array'
    and jsonb_array_length(p -> 'buttons') between 1 and 8
    -- Logo y portada: solo rutas de nuestra carpeta de fotos (las sube /api/imagen).
    and (p -> 'avatar' is null or (jsonb_typeof(p -> 'avatar') = 'string' and (p ->> 'avatar') ~ '^(k|u)/[0-9a-f-]{36}/[a-z0-9]{16}\.(webp|jpg)$'))
    and (p -> 'cover' is null or (jsonb_typeof(p -> 'cover') = 'string' and (p ->> 'cover') ~ '^(k|u)/[0-9a-f-]{36}/[a-z0-9]{16}\.(webp|jpg)$'))
    and not exists (
      select 1 from jsonb_array_elements(p -> 'buttons') b
      where not (
        jsonb_typeof(b) = 'object'
        and jsonb_typeof(b -> 'label') = 'string' and char_length(b ->> 'label') between 1 and 40
        and jsonb_typeof(b -> 'url') = 'string' and (b ->> 'url') ~* '^https?://[^[:space:]]+$'
        and char_length(b ->> 'url') <= 2048
        and (b -> 'sub' is null or (jsonb_typeof(b -> 'sub') = 'string' and char_length(b ->> 'sub') <= 40))
        and coalesce(b ->> 'kind', 'link') in ('whatsapp', 'instagram', 'tiktok', 'facebook', 'youtube', 'linkedin', 'pinterest', 'link')
      )
    )
  );
$$;
alter table public.links add column if not exists page jsonb;
-- Carpeta pública de fotos de las páginas de enlaces (logo y portada). Solo el servidor sube (con la secret key);
-- cualquiera puede verlas, como cualquier foto de una página web. Máximo 700 KB, solo WebP o JPG.
do $$
begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values ('link-images', 'link-images', true, 716800, array['image/webp', 'image/jpeg'])
    on conflict (id) do update set public = true, file_size_limit = 716800, allowed_mime_types = array['image/webp', 'image/jpeg'];
  end if;
end;
$$;
alter table public.links drop constraint if exists links_page_valid;
alter table public.links add constraint links_page_valid check (public.link_page_valid(page));
alter table public.links drop constraint if exists links_page_or_destination;
alter table public.links add constraint links_page_or_destination check (page is null or destination is null);
alter table public.links drop constraint if exists links_destination_required;
alter table public.links add constraint links_destination_required check (self_service or destination is not null or page is not null);

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists links_touch_updated_at on public.links;
create trigger links_touch_updated_at
  before update on public.links
  for each row execute function public.touch_updated_at();

alter table public.links enable row level security;

drop policy if exists "links_admin_all" on public.links;
create policy "links_admin_all" on public.links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 3. ESCANEOS -----------------------------------------------------------------
create table if not exists public.link_scans (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.links (id) on delete cascade,
  source text not null check (source in ('qr', 'nfc')),
  device text not null default 'otro' check (device in ('ios', 'android', 'otro')),
  scanned_at timestamptz not null default now()
);
create index if not exists link_scans_link_id_idx on public.link_scans (link_id, scanned_at desc);
-- Ubicación aproximada (ciudad / estado / país) que da la red de Vercel. No se guarda la IP.
alter table public.link_scans add column if not exists city text check (char_length(city) <= 80);
alter table public.link_scans add column if not exists region text check (char_length(region) <= 80);
alter table public.link_scans add column if not exists country text check (char_length(country) <= 2);

alter table public.link_scans enable row level security;

drop policy if exists "link_scans_admin_select" on public.link_scans;
create policy "link_scans_admin_select" on public.link_scans
  for select to authenticated using (public.is_admin());

-- 4. RESOLVER UN ENLACE (lo usa paquitolife3d.com.mx/t/<código>) -----------------
-- La función resolve_link está en la sección 8 (al final), porque también revisa planes y dominios propios.
-- Es pública, pero solo devuelve el destino de UN código y registra el escaneo. No permite listar enlaces.

-- 5. ESTADÍSTICAS ---------------------------------------------------------------
create or replace view public.link_stats
with (security_invoker = true) as
select
  l.id as link_id,
  count(s.id)::int as total,
  (count(s.id) filter (where s.source = 'qr'))::int as qr,
  (count(s.id) filter (where s.source = 'nfc'))::int as nfc,
  max(s.scanned_at) as last_scan
from public.links l
left join public.link_scans s on s.link_id = l.id
group by l.id;

-- 6. PERMISOS -------------------------------------------------------------------
revoke all on public.admins, public.links, public.link_scans, public.link_stats from anon;
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.links to authenticated;
grant select on public.link_scans to authenticated;
grant select on public.link_stats to authenticated;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
revoke all on function public.random_link_code() from public;
grant execute on function public.random_link_code() to authenticated;


-- 7. LLAVEROS QUE CONFIGURA EL CLIENTE --------------------------------------------
-- PIN aleatorio seguro (usa los bytes aleatorios de gen_random_uuid, sin extensiones).
create or replace function public.random_pin()
returns text
language plpgsql volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
  b bytea := uuid_send(gen_random_uuid());
  idx int[] := array[0, 1, 2, 3, 4, 5, 10, 11]; -- se saltan los bytes de versión/variante del UUID
  result text := '';
  i int;
begin
  foreach i in array idx loop
    result := result || substr(alphabet, 1 + (get_byte(b, i) % 31), 1);
  end loop;
  return result;
end;
$$;

-- Intentos fallidos de PIN: después de 8 en 15 minutos, ese llavero se bloquea un rato.
create table if not exists public.link_pin_failures (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.links (id) on delete cascade,
  failed_at timestamptz not null default now()
);
create index if not exists link_pin_failures_idx on public.link_pin_failures (link_id, failed_at desc);
alter table public.link_pin_failures enable row level security;
-- Sin políticas: nadie la lee desde la página; solo la usan las funciones de abajo.

-- Revisa código + PIN. Uso interno (no se puede llamar desde la página).
create or replace function public.self_link_check(p_code text, p_pin text)
returns table (status text, link_id uuid)
language plpgsql volatile security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  l public.links%rowtype;
  v_pin text := upper(regexp_replace(coalesce(p_pin, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  select * into l from public.links
  where code = lower(trim(coalesce(p_code, ''))) and self_service;
  if not found then
    return query select 'not_found'::text, null::uuid;
    return;
  end if;

  if (select count(*) from public.link_pin_failures f
      where f.link_id = l.id and f.failed_at > now() - interval '15 minutes') >= 8 then
    return query select 'locked'::text, null::uuid;
    return;
  end if;

  if l.pin is distinct from v_pin then
    insert into public.link_pin_failures (link_id) values (l.id);
    return query select 'wrong_pin'::text, null::uuid;
    return;
  end if;

  if not l.active then
    return query select 'paused'::text, null::uuid;
    return;
  end if;

  return query select 'ok'::text, l.id;
end;
$$;

-- Panel «Mi QR»: entra con código + PIN y ve su destino actual (o su página de enlaces).
drop function if exists public.self_link_get(text, text);
create function public.self_link_get(p_code text, p_pin text)
returns table (status text, destination text, page jsonb, allow_page boolean, scans int, claimed_at timestamptz)
language plpgsql volatile security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_status text;
  v_id uuid;
begin
  select c.status, c.link_id into v_status, v_id from public.self_link_check(p_code, p_pin) c;
  if v_status <> 'ok' then
    return query select v_status, null::text, null::jsonb, null::boolean, null::int, null::timestamptz;
    return;
  end if;
  return query
    select 'ok'::text, l.destination, l.page, l.allow_page,
      (select count(*)::int from public.link_scans s where s.link_id = l.id),
      l.claimed_at
    from public.links l where l.id = v_id;
end;
$$;

-- Para la página /mi-qr: guarda el nuevo destino (solo https).
create or replace function public.self_link_set(p_code text, p_pin text, p_destination text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_status text;
  v_id uuid;
  v_dest text := trim(coalesce(p_destination, ''));
begin
  select c.status, c.link_id into v_status, v_id from public.self_link_check(p_code, p_pin) c;
  if v_status <> 'ok' then
    return v_status;
  end if;
  if v_dest !~* '^https://[^[:space:]]+$' or char_length(v_dest) > 2048 then
    return 'invalid';
  end if;
  update public.links
    set destination = v_dest, page = null, claimed_at = coalesce(claimed_at, now())
    where id = v_id;
  return 'ok';
end;
$$;

-- Panel «Mi QR»: guarda una página de enlaces (varios botones) en lugar de un solo destino.
create or replace function public.self_link_set_page(p_code text, p_pin text, p_page jsonb)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_status text;
  v_id uuid;
begin
  select c.status, c.link_id into v_status, v_id from public.self_link_check(p_code, p_pin) c;
  if v_status <> 'ok' then
    return v_status;
  end if;
  if not exists (select 1 from public.links where id = v_id and allow_page) then
    return 'not_allowed';
  end if;
  if p_page is null or not public.link_page_valid(p_page) then
    return 'invalid';
  end if;
  update public.links
    set page = p_page, destination = null, claimed_at = coalesce(claimed_at, now())
    where id = v_id;
  return 'ok';
end;
$$;

-- Para el panel: crea un lote de llaveros.
-- p_total = cuántos llaveros en total; p_per_code = cuántos comparten el mismo código y PIN.
-- Ej. 20 y 5 → 4 códigos de 5 llaveros. Si no es exacto, el último código lleva los que sobran.
drop function if exists public.create_link_batch(text, int);
drop function if exists public.create_link_batch(text, int, int);
create function public.create_link_batch(p_batch text, p_total int, p_per_code int default 1)
returns int
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_batch text := trim(coalesce(p_batch, ''));
  v_codes int;
begin
  if not public.is_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  if p_total is null or p_total < 1 or p_total > 3000 then
    raise exception 'El total de llaveros debe ser de 1 a 3000' using errcode = '23514';
  end if;
  if p_per_code is null or p_per_code < 1 or p_per_code > 1000 then
    raise exception 'Los llaveros por código deben ser de 1 a 1000' using errcode = '23514';
  end if;
  v_codes := ceil(p_total::numeric / p_per_code)::int;
  if v_codes > 300 then
    raise exception 'Máximo 300 códigos por lote (agrupa más llaveros por código o haz otro lote)' using errcode = '23514';
  end if;
  if v_batch = '' or char_length(v_batch) > 60 then
    raise exception 'Ponle un nombre al lote (máximo 60 letras)' using errcode = '23514';
  end if;
  if exists (select 1 from public.links where batch = v_batch) then
    raise exception 'Ya existe un lote con ese nombre' using errcode = '23505';
  end if;

  insert into public.links (title, batch, self_service, pin, destination, copies)
  select v_batch || ' #' || lpad(i::text, greatest(2, length(v_codes::text)), '0'),
         v_batch, true, public.random_pin(), null,
         case when i < v_codes then p_per_code else p_total - p_per_code * (v_codes - 1) end
  from generate_series(1, v_codes) as i;
  return v_codes;
end;
$$;

revoke all on public.link_pin_failures from anon, authenticated;
revoke all on function public.random_pin() from public, anon, authenticated;
revoke all on function public.self_link_check(text, text) from public, anon, authenticated;
revoke all on function public.self_link_get(text, text) from public;
revoke all on function public.self_link_set(text, text, text) from public;
grant execute on function public.self_link_get(text, text) to anon, authenticated;
grant execute on function public.self_link_set(text, text, text) to anon, authenticated;
revoke all on function public.self_link_set_page(text, text, jsonb) from public;
grant execute on function public.self_link_set_page(text, text, jsonb) to anon, authenticated;
revoke all on function public.create_link_batch(text, int, int) from public, anon;
grant execute on function public.create_link_batch(text, int, int) to authenticated;


-- 8. PLANES DE QR PARA CLIENTES (cuentas con suscripción mensual o anual) ---------------
-- Los precios que se cobran salen de esta tabla. Si cambias un precio aquí, cámbialo también en lib/plans.ts
-- (esa copia es solo para mostrar la sección de planes en la página principal).
create table if not exists public.plans (
  id text primary key,
  name text not null,
  price_mxn int not null check (price_mxn > 0),
  qr_limit int not null check (qr_limit between 1 and 1000),
  custom_domain boolean not null default false,
  sort int not null default 0
);
alter table public.plans enable row level security;
drop policy if exists "plans_public_read" on public.plans;
create policy "plans_public_read" on public.plans for select to anon, authenticated using (true);

-- Precio del pago anual (se paga como 9 meses y se usa 12).
alter table public.plans add column if not exists price_year_mxn int check (price_year_mxn > 0);
-- Página de enlaces (varios botones, logo y portada): en todos los planes de pago.
alter table public.plans add column if not exists link_page boolean not null default false;

insert into public.plans (id, name, price_mxn, price_year_mxn, qr_limit, custom_domain, link_page, sort) values
  ('basico', 'Básico', 99, 890, 10, false, true, 1),
  ('negocio', 'Negocio', 299, 2690, 50, false, true, 2),
  ('marca', 'Negocio + tu dominio', 499, 4490, 50, true, true, 3)
on conflict (id) do update set
  name = excluded.name, price_mxn = excluded.price_mxn, price_year_mxn = excluded.price_year_mxn, qr_limit = excluded.qr_limit,
  custom_domain = excluded.custom_domain, link_page = excluded.link_page, sort = excluded.sort;

-- Una suscripción por cliente. Solo la escriben el servidor (avisos de Stripe / Mercado Pago) o el administrador.
create table if not exists public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan_id text not null references public.plans (id),
  status text not null default 'pending' check (status in ('pending', 'authorized', 'paused', 'cancelled')),
  -- Con qué se cobra: 'stripe' (tarjeta) o 'mercadopago'. null = plan activado a mano por el administrador.
  provider text,
  -- Id de la suscripción en Stripe (sub_…) o en Mercado Pago (preapproval).
  external_id text,
  next_payment_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Actualiza instalaciones de la primera versión (que solo tenía Mercado Pago).
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'subscriptions' and column_name = 'mp_preapproval_id') then
    alter table public.subscriptions add column if not exists provider text;
    alter table public.subscriptions add column if not exists external_id text;
    update public.subscriptions set provider = 'mercadopago', external_id = mp_preapproval_id where mp_preapproval_id is not null;
    alter table public.subscriptions drop column mp_preapproval_id;
  end if;
end $$;
alter table public.subscriptions drop constraint if exists subscriptions_provider_check;
alter table public.subscriptions add constraint subscriptions_provider_check check (
  (provider is null and external_id is null) or (provider in ('stripe', 'mercadopago') and external_id is not null)
);
-- Cada cuánto se cobra: 'month' (cada mes) o 'year' (una vez al año).
alter table public.subscriptions add column if not exists period text not null default 'month';
alter table public.subscriptions drop constraint if exists subscriptions_period_check;
alter table public.subscriptions add constraint subscriptions_period_check check (period in ('month', 'year'));
-- El cliente pidió cancelar: sigue activo hasta next_payment_at y ya no se vuelve a cobrar.
alter table public.subscriptions add column if not exists cancel_at_period_end boolean not null default false;
create unique index if not exists subscriptions_external_idx on public.subscriptions (provider, external_id) where external_id is not null;
drop trigger if exists subscriptions_touch_updated_at on public.subscriptions;
create trigger subscriptions_touch_updated_at
  before update on public.subscriptions
  for each row execute function public.touch_updated_at();
alter table public.subscriptions enable row level security;
drop policy if exists "subscriptions_read_own" on public.subscriptions;
create policy "subscriptions_read_own" on public.subscriptions
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Dominio propio (plan Marca propia): uno por cliente, ej. qr.sunegocio.com
create table if not exists public.custom_domains (
  user_id uuid primary key references auth.users (id) on delete cascade,
  domain text not null unique,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint custom_domains_format check (
    char_length(domain) <= 253 and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
  )
);
alter table public.custom_domains enable row level security;
drop policy if exists "custom_domains_read_own" on public.custom_domains;
create policy "custom_domains_read_own" on public.custom_domains
  for select to authenticated using (user_id = auth.uid() or public.is_admin());

-- Dominio propio para un LOTE de llaveros (lo activa el administrador, aunque ya estén impresos).
-- Ej. hiciste 20 llaveros para un negocio y después te pide su dominio: qr.negocio.com/<código>.
-- Un lote puede tener VARIOS dominios: al agregar uno nuevo, los llaveros impresos con el anterior siguen funcionando.
create table if not exists public.batch_domains (
  domain text primary key,
  batch text not null,
  verified boolean not null default false,
  created_at timestamptz not null default now(),
  constraint batch_domains_format check (
    char_length(domain) <= 253 and domain ~ '^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$'
  )
);
-- Actualización: antes era un solo dominio por lote (la llave era el lote).
do $$
begin
  if exists (
    select 1 from pg_constraint c
    join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
    where c.conname = 'batch_domains_pkey' and c.conrelid = 'public.batch_domains'::regclass and a.attname = 'batch'
  ) then
    alter table public.batch_domains drop constraint batch_domains_pkey;
    alter table public.batch_domains add constraint batch_domains_pkey primary key (domain);
  end if;
end $$;
alter table public.batch_domains drop constraint if exists batch_domains_domain_key;
create index if not exists batch_domains_batch_idx on public.batch_domains (batch);
alter table public.batch_domains enable row level security;
drop policy if exists "batch_domains_admin_read" on public.batch_domains;
create policy "batch_domains_admin_read" on public.batch_domains
  for select to authenticated using (public.is_admin());

-- Plan gratis: toda cuenta puede tener 2 QR con un solo destino (sin página de enlaces ni dominio propio).
-- Si cambias este número, cámbialo también en lib/plans.ts (FREE_QR_LIMIT).
create or replace function public.free_qr_limit()
returns int
language sql immutable
set search_path = ''
as $$ select 2 $$;

-- Cuántos QR puede tener un cliente ahora mismo (los del plan gratis si no tiene plan activo).
create or replace function public.customer_qr_limit(p_user uuid)
returns int
language sql stable security definer
set search_path = ''
as $$
  select coalesce((
    select p.qr_limit from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.user_id = p_user and s.status = 'authorized'
  ), public.free_qr_limit());
$$;

-- ¿Este QR de cliente entra en su límite? Funcionan sus QR más antiguos hasta el límite de su plan
-- (ej. si cancela un plan de 50, siguen funcionando sus 2 primeros: los del plan gratis).
create or replace function public.customer_link_in_limit(p_link uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select (
    select count(*) from public.links o
    where o.owner_id = l.owner_id and (o.created_at, o.id) < (l.created_at, l.id)
  ) < public.customer_qr_limit(l.owner_id)
  from public.links l where l.id = p_link;
$$;

-- ¿El plan activo del cliente incluye dominio propio?
create or replace function public.customer_has_domain_plan(p_user uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.user_id = p_user and s.status = 'authorized' and p.custom_domain
  );
$$;

-- Enlaces de clientes: owner_id = dueño. Son enlaces normales (sin PIN ni lote).
alter table public.links add column if not exists owner_id uuid references auth.users (id) on delete cascade;
create index if not exists links_owner_idx on public.links (owner_id) where owner_id is not null;

-- ¿Este QR puede usar la página de enlaces?
--  - QR de clientes con plan: solo si su plan activo la incluye (Negocio, Marca propia).
--  - Llaveros con PIN: solo si el administrador la permitió en ese llavero (allow_page).
--  - QR normales del administrador: siempre.
alter table public.links add column if not exists allow_page boolean not null default false;
create or replace function public.link_page_allowed(p_owner uuid, p_self_service boolean, p_allow boolean)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select case
    when p_owner is not null then exists (
      select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
      where s.user_id = p_owner and s.status = 'authorized' and p.link_page
    )
    else not p_self_service or p_allow
  end;
$$;
create or replace function public.enforce_link_page()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.page is not null and (tg_op = 'INSERT' or new.page is distinct from old.page)
     and not public.link_page_allowed(new.owner_id, new.self_service, new.allow_page) then
    raise exception 'La página con varios botones está disponible desde el plan Básico.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
drop trigger if exists links_enforce_page on public.links;
create trigger links_enforce_page
  before insert or update on public.links
  for each row execute function public.enforce_link_page();
revoke all on function public.link_page_allowed(uuid, boolean, boolean) from public, anon, authenticated;
revoke all on function public.enforce_link_page() from public, anon, authenticated;
alter table public.links drop constraint if exists links_owner_plain;
alter table public.links add constraint links_owner_plain check (
  owner_id is null or (not self_service and batch is null and (destination is not null or page is not null))
);

drop policy if exists "links_owner_select" on public.links;
create policy "links_owner_select" on public.links
  for select to authenticated using (owner_id = auth.uid());
drop policy if exists "links_owner_insert" on public.links;
create policy "links_owner_insert" on public.links
  for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists "links_owner_update" on public.links;
create policy "links_owner_update" on public.links
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
-- (Los clientes no borran QR directo: ver sección 13, «Borrar un QR con su PIN».)
drop policy if exists "links_owner_delete" on public.links;

drop policy if exists "link_scans_owner_select" on public.link_scans;
create policy "link_scans_owner_select" on public.link_scans
  for select to authenticated using (
    exists (select 1 from public.links l where l.id = link_id and l.owner_id = auth.uid())
  );

-- Límite del plan: se revisa en la base de datos (no se puede saltar desde la página).
create or replace function public.enforce_customer_qr_limit()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_limit int;
begin
  if new.owner_id is null or public.is_admin() then
    return new;
  end if;
  -- Evita que dos altas al mismo tiempo se pasen del límite.
  perform pg_advisory_xact_lock(hashtext('qr_limit:' || new.owner_id::text));
  v_limit := public.customer_qr_limit(new.owner_id);
  if (select count(*) from public.links where owner_id = new.owner_id) >= v_limit then
    if v_limit = public.free_qr_limit() and not exists (
      select 1 from public.subscriptions where user_id = new.owner_id and status = 'authorized'
    ) then
      raise exception 'El plan gratis incluye % QR. Elige un plan para crear más.', v_limit using errcode = 'P0001', hint = 'limit';
    end if;
    raise exception 'Llegaste al límite de % QR de tu plan', v_limit using errcode = 'P0001', hint = 'limit';
  end if;
  return new;
end;
$$;
drop trigger if exists links_customer_limit on public.links;
create trigger links_customer_limit
  before insert on public.links
  for each row execute function public.enforce_customer_qr_limit();

-- resolve_link ahora también recibe el dominio (p_host) cuando el QR es de "Marca propia".
-- Los enlaces de clientes funcionan mientras entren en el límite de su plan (o de los 2 QR del plan gratis).
drop function if exists public.resolve_link(text, text, text);
drop function if exists public.resolve_link(text, text, text, text);
drop function if exists public.resolve_link(text, text, text, text, text, text, text);
create function public.resolve_link(
  p_code text,
  p_source text default 'qr',
  p_device text default 'otro',
  p_host text default null,
  p_city text default null,
  p_region text default null,
  p_country text default null
)
returns table (destination text, active boolean, setup boolean, page jsonb)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  l public.links%rowtype;
  v_active boolean;
begin
  select * into l from public.links where code = lower(trim(p_code));
  if not found then
    return;
  end if;

  -- En un dominio propio solo funcionan los QR de ese dueño: los de un cliente con plan Marca propia,
  -- o los de un lote de llaveros al que el administrador le activó ese dominio.
  if p_host is not null and not (
    (
      l.owner_id is not null
      and exists (select 1 from public.custom_domains d where d.domain = lower(p_host) and d.user_id = l.owner_id)
      and public.customer_has_domain_plan(l.owner_id)
    ) or (
      l.owner_id is null and l.batch is not null
      and exists (select 1 from public.batch_domains b where b.domain = lower(p_host) and b.batch = l.batch)
    )
  ) then
    return;
  end if;

  v_active := l.active and (l.owner_id is null or public.customer_link_in_limit(l.id))
    -- Seguridad: QR bloqueado por el administrador, o de un cliente que lleva a un sitio prohibido.
    and l.blocked_at is null
    and ((l.owner_id is null and not l.self_service) or public.link_block_reason(l.destination, l.page) is null);

  if v_active then
    insert into public.link_scans (link_id, source, device, city, region, country)
    values (
      l.id,
      case when p_source = 'nfc' then 'nfc' else 'qr' end,
      case when p_device in ('ios', 'android') then p_device else 'otro' end,
      nullif(left(trim(p_city), 80), ''),
      nullif(left(trim(p_region), 80), ''),
      case when p_country ~ '^[A-Za-z]{2}$' then upper(p_country) end
    );
  end if;

  -- setup = llavero de cliente que todavía no tiene destino: la página lo manda a configurarlo.
  return query select
    case when v_active then l.destination end,
    v_active,
    -- (si tenía página y ya no se le permite, también se manda a configurarlo de nuevo)
    v_active and l.self_service and l.destination is null
      and (l.page is null or not public.link_page_allowed(l.owner_id, l.self_service, l.allow_page)),
    -- QR de clientes: si ya tenía página (solo se crea con plan), se sigue mostrando aunque deje de pagar,
    -- mientras ese QR siga funcionando (los primeros 2 del plan gratis).
    case when v_active and (l.owner_id is not null or public.link_page_allowed(l.owner_id, l.self_service, l.allow_page)) then l.page end;
end;
$$;

-- Lo usa el servidor al recibir un aviso de Stripe o Mercado Pago. Devuelve la suscripción anterior
-- que hay que cancelar (cuando el cliente cambió de plan o de forma de pago), o nada.
drop function if exists public.mp_sync_subscription(uuid, text, text, text, timestamptz);
drop function if exists public.sync_subscription(uuid, text, text, text, text, timestamptz);
drop function if exists public.sync_subscription(uuid, text, text, text, text, timestamptz, text);
-- Días de gracia: si un cobro falla, el plan sigue completo hasta grace_until (7 días) para que actualice su tarjeta.
alter table public.subscriptions add column if not exists grace_until timestamptz;
-- Cuándo le mandamos el correo de «no pudimos cobrar» (uno por cada vez que empiezan los días de gracia).
alter table public.subscriptions add column if not exists grace_notified_at timestamptz;

drop function if exists public.sync_subscription(uuid, text, text, text, text, timestamptz, text, boolean);
create function public.sync_subscription(
  p_user uuid, p_plan text, p_provider text, p_external text, p_status text, p_next timestamptz, p_period text default 'month',
  p_cancel_end boolean default false
)
returns table (old_provider text, old_external text)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  cur public.subscriptions%rowtype;
  v_status text := case
    when p_status = 'authorized' then 'authorized'
    when p_status = 'paused' then 'paused'
    when p_status = 'cancelled' then 'cancelled'
    else 'pending' end;
  v_period text := case when p_period = 'year' then 'year' else 'month' end;
  v_grace timestamptz;
begin
  if p_provider not in ('stripe', 'mercadopago') or coalesce(p_external, '') = '' then
    raise exception 'Proveedor o id inválido';
  end if;
  if not exists (select 1 from public.plans where id = p_plan) then
    raise exception 'Plan desconocido: %', p_plan;
  end if;
  if not exists (select 1 from auth.users where id = p_user) then
    return;
  end if;
  select * into cur from public.subscriptions where user_id = p_user for update;

  if not found then
    insert into public.subscriptions (user_id, plan_id, status, provider, external_id, next_payment_at, period, cancel_at_period_end)
    values (p_user, p_plan, v_status, p_provider, p_external, p_next, v_period, coalesce(p_cancel_end, false));
    return;
  end if;

  -- Aviso de la misma suscripción: solo se actualiza su estado.
  if cur.provider is not distinct from p_provider and cur.external_id is not distinct from p_external then
    -- Cobro fallido de un plan activo: 7 días de gracia con el plan completo (cuentan desde el primer fallo).
    if v_status = 'paused' and (cur.status = 'authorized' or cur.grace_until is not null) then
      v_grace := coalesce(cur.grace_until, now() + interval '7 days');
      if v_grace > now() then
        v_status := 'authorized';
      end if;
    elsif v_status = 'paused' then
      v_grace := cur.grace_until;
    end if;
    -- Pagó (o se canceló): ya no hay gracia.
    update public.subscriptions
      set plan_id = p_plan, status = v_status, next_payment_at = p_next, period = v_period,
          cancel_at_period_end = coalesce(p_cancel_end, false),
          grace_until = case when p_status = 'paused' then v_grace else null end,
          grace_notified_at = case when p_status = 'paused' then cur.grace_notified_at else null end
      where user_id = p_user;
    return;
  end if;

  -- Es otra suscripción (nueva) del mismo cliente: reemplaza a la actual solo si ya quedó pagada,
  -- o si la actual ya no está activa. La anterior se devuelve para cancelarla y no cobrar doble.
  if v_status = 'authorized' or cur.status not in ('authorized', 'paused') then
    update public.subscriptions
      set plan_id = p_plan, status = v_status, provider = p_provider, external_id = p_external, next_payment_at = p_next,
          period = v_period, cancel_at_period_end = coalesce(p_cancel_end, false), grace_until = null, grace_notified_at = null
      where user_id = p_user;
    if cur.status in ('authorized', 'paused') and cur.external_id is not null then
      return query select cur.provider, cur.external_id;
    end if;
  end if;
end;
$$;

-- Lista de clientes para el panel del administrador.
drop function if exists public.admin_customers();
create function public.admin_customers()
returns table (
  user_id uuid, email text, created_at timestamptz, plan_id text, status text,
  provider text, next_payment_at timestamptz, qr_count int, domain text, domain_verified boolean
)
language plpgsql stable security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  return query
    select u.id, u.email::text, u.created_at, s.plan_id, s.status,
      s.provider, s.next_payment_at,
      (select count(*)::int from public.links l where l.owner_id = u.id),
      d.domain, d.verified
    from auth.users u
    left join public.subscriptions s on s.user_id = u.id
    left join public.custom_domains d on d.user_id = u.id
    where not exists (select 1 from public.admins a where a.user_id = u.id)
    order by u.created_at desc;
end;
$$;

-- El administrador puede activar o quitar un plan a mano (ej. cliente que pagó en efectivo).
create or replace function public.admin_set_plan(p_user uuid, p_plan text)
returns void
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Sin permiso' using errcode = '42501';
  end if;
  if p_plan is null then
    update public.subscriptions set status = 'cancelled' where user_id = p_user;
    return;
  end if;
  insert into public.subscriptions (user_id, plan_id, status, provider, external_id)
  values (p_user, p_plan, 'authorized', null, null)
  on conflict (user_id) do update
    set plan_id = excluded.plan_id, status = 'authorized', provider = null, external_id = null, next_payment_at = null;
end;
$$;

revoke all on public.plans, public.subscriptions, public.custom_domains, public.batch_domains from anon, authenticated;
grant select on public.batch_domains to authenticated;
grant select on public.plans to anon, authenticated;
grant select on public.subscriptions, public.custom_domains to authenticated;
revoke all on function public.resolve_link(text, text, text, text, text, text, text) from public;
grant execute on function public.resolve_link(text, text, text, text, text, text, text) to anon, authenticated;
revoke all on function public.customer_qr_limit(uuid) from public, anon, authenticated;
revoke all on function public.customer_has_domain_plan(uuid) from public, anon, authenticated;
revoke all on function public.enforce_customer_qr_limit() from public, anon, authenticated;
revoke all on function public.customer_link_in_limit(uuid) from public, anon, authenticated;
revoke all on function public.sync_subscription(uuid, text, text, text, text, timestamptz, text, boolean) from public, anon, authenticated;
grant execute on function public.sync_subscription(uuid, text, text, text, text, timestamptz, text, boolean) to service_role;
revoke all on function public.admin_customers() from public, anon;
grant execute on function public.admin_customers() to authenticated;
revoke all on function public.admin_set_plan(uuid, text) from public, anon;
grant execute on function public.admin_set_plan(uuid, text) to authenticated;
-- El servidor (rutas /api con la secret key) usa estas tablas y funciones.
grant select, insert, update, delete on public.plans, public.subscriptions, public.custom_domains, public.batch_domains to service_role;
grant execute on function public.customer_has_domain_plan(uuid) to service_role;
-- Solo lectura: revisar si quien llama es administrador y cuántos llaveros tiene un lote.
grant select on public.admins, public.links to service_role;


-- 9. AJUSTES PRIVADOS DEL SERVIDOR ----------------------------------------------
-- Datos que guarda el servidor por sí mismo (ej. el secreto del aviso de Stripe que se crea con el botón
-- "Conectar Stripe" del panel). Nadie los puede leer desde la página: solo el servidor con la secret key.
create table if not exists public.app_settings (
  key text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);
alter table public.app_settings enable row level security;
revoke all on public.app_settings from anon, authenticated;
grant select, insert, update, delete on public.app_settings to service_role;


-- 10. SEGURIDAD: QR BLOQUEADOS Y SITIOS PROHIBIDOS --------------------------------
-- Como cualquiera puede crear QR gratis, alguien podría usarlos para estafas. Si pasa, Google puede marcar
-- todo el dominio como peligroso y dejarían de funcionar los QR de todos. Por eso:
--  * El administrador puede bloquear cualquier QR (blocked_at). Solo él lo bloquea o desbloquea.
--  * Hay una lista de sitios prohibidos: los QR de clientes y llaveros no pueden llevar ahí,
--    y si un sitio se agrega después, esos QR dejan de funcionar al escanearlos.
--  * Los enlaces a direcciones IP (ej. http://123.45.67.8) no se permiten a clientes.
alter table public.links add column if not exists blocked_at timestamptz;
alter table public.links add column if not exists blocked_reason text;

create table if not exists public.blocked_domains (
  domain text primary key check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$'),
  reason text not null default 'sitio no permitido' check (char_length(reason) between 1 and 120),
  created_at timestamptz not null default now()
);
alter table public.blocked_domains enable row level security;
drop policy if exists "blocked_domains_admin_all" on public.blocked_domains;
create policy "blocked_domains_admin_all" on public.blocked_domains
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on public.blocked_domains from anon;
grant select, insert, update, delete on public.blocked_domains to authenticated;

-- Acortadores: esconden a dónde lleva el enlace (los usan mucho para estafas). Pide el enlace completo.
insert into public.blocked_domains (domain, reason) values
  ('bit.ly', 'los acortadores no se permiten, pega el enlace completo'),
  ('tinyurl.com', 'los acortadores no se permiten, pega el enlace completo'),
  ('cutt.ly', 'los acortadores no se permiten, pega el enlace completo'),
  ('is.gd', 'los acortadores no se permiten, pega el enlace completo'),
  ('v.gd', 'los acortadores no se permiten, pega el enlace completo'),
  ('t.ly', 'los acortadores no se permiten, pega el enlace completo'),
  ('rb.gy', 'los acortadores no se permiten, pega el enlace completo'),
  ('rebrand.ly', 'los acortadores no se permiten, pega el enlace completo'),
  ('shorturl.at', 'los acortadores no se permiten, pega el enlace completo'),
  ('ow.ly', 'los acortadores no se permiten, pega el enlace completo'),
  ('tiny.cc', 'los acortadores no se permiten, pega el enlace completo'),
  ('s.id', 'los acortadores no se permiten, pega el enlace completo'),
  ('shorturl.asia', 'los acortadores no se permiten, pega el enlace completo'),
  ('grabify.link', 'sitio para espiar a quien abre el enlace'),
  ('iplogger.org', 'sitio para espiar a quien abre el enlace'),
  ('iplogger.com', 'sitio para espiar a quien abre el enlace')
on conflict (domain) do nothing;

-- "https://www.ejemplo.com/x" → "ejemplo.com"
create or replace function public.url_host(p_url text)
returns text
language sql immutable
set search_path = ''
as $$
  select regexp_replace(lower(substring(p_url from '^[a-zA-Z][a-zA-Z0-9+.-]*://(?:[^@/?#]*@)?([^/:?#]+)')), '^www\.', '');
$$;

-- Por qué no se permite ese enlace (o null si está bien).
create or replace function public.url_block_reason(p_url text)
returns text
language sql stable security definer
set search_path = ''
as $$
  select case
    when p_url is null or h is null then null
    when h ~ '^[0-9.]+$' or h like '[%' then 'los enlaces a direcciones IP no se permiten'
    else (select b.reason from public.blocked_domains b where h = b.domain or h like '%.' || b.domain limit 1)
  end
  from (select public.url_host(p_url) as h) x;
$$;

-- Revisa el destino y todos los botones de la página de enlaces.
create or replace function public.link_block_reason(p_destination text, p_page jsonb)
returns text
language sql stable security definer
set search_path = ''
as $$
  select coalesce(
    public.url_block_reason(p_destination),
    (
      select r from (
        select public.url_block_reason(b ->> 'url') as r
        from jsonb_array_elements(case when jsonb_typeof(p_page -> 'buttons') = 'array' then p_page -> 'buttons' else '[]'::jsonb end) b
      ) x
      where r is not null
      limit 1
    )
  );
$$;

create or replace function public.enforce_link_safety()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_reason text;
begin
  -- El administrador, el servidor (secret key) y la consola de la base de datos no se revisan.
  -- current_setting('role') es el rol de quien llama (anon, authenticated, service_role; 'none' en la consola).
  if public.is_admin() or coalesce(current_setting('role', true), 'none') in ('service_role', 'none') then
    return new;
  end if;
  -- Solo el administrador bloquea o desbloquea un QR.
  if tg_op = 'INSERT' then
    new.blocked_at := null;
    new.blocked_reason := null;
  elsif new.blocked_at is distinct from old.blocked_at or new.blocked_reason is distinct from old.blocked_reason then
    raise exception 'Este QR está bloqueado por seguridad. Escríbenos si crees que es un error.';
  end if;
  if (new.owner_id is not null or new.self_service)
    and (tg_op = 'INSERT' or new.destination is distinct from old.destination or new.page is distinct from old.page) then
    v_reason := public.link_block_reason(new.destination, new.page);
    if v_reason is not null then
      raise exception 'Ese enlace no está permitido: %.', v_reason;
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists links_enforce_safety on public.links;
create trigger links_enforce_safety
  before insert or update on public.links
  for each row execute function public.enforce_link_safety();

revoke all on function public.url_block_reason(text) from public, anon, authenticated;
revoke all on function public.link_block_reason(text, jsonb) from public, anon, authenticated;
revoke all on function public.enforce_link_safety() from public, anon, authenticated;


-- 11. ESTADÍSTICAS DE ESCANEOS ------------------------------------------------------
-- Para clientes con plan de pago (y el administrador). p_link = un QR; null = todos sus QR.
-- Días y horas en hora del centro de México.
create or replace function public.scan_stats(p_link uuid default null, p_days int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_days int := least(greatest(coalesce(p_days, 30), 7), 365);
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_from timestamptz;
  v_prev timestamptz;
  v_ids uuid[];
  v_out jsonb;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para ver tus estadísticas.' using errcode = 'P0001';
  end if;
  if not v_admin and not exists (
    select 1 from public.subscriptions where user_id = v_uid and status = 'authorized'
  ) then
    raise exception 'Las estadísticas están disponibles desde el plan Básico.' using errcode = 'P0001';
  end if;

  select array_agg(l.id) into v_ids from public.links l
  where (p_link is null or l.id = p_link)
    and (case when v_admin then (p_link is not null or l.owner_id is null) else l.owner_id = v_uid end);
  if p_link is not null and v_ids is null then
    raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
  end if;
  v_ids := coalesce(v_ids, '{}');

  v_from := ((v_today - (v_days - 1))::timestamp) at time zone v_tz;
  v_prev := ((v_today - (2 * v_days - 1))::timestamp) at time zone v_tz;

  with s as (
    select sc.*, (sc.scanned_at at time zone v_tz) as local_at
    from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_from
  )
  select jsonb_build_object(
    'days', v_days,
    'total', (select count(*) from s),
    'prev_total', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_prev and sc.scanned_at < v_from),
    'all_time', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids)),
    'last_scan', (select max(sc.scanned_at) from public.link_scans sc where sc.link_id = any (v_ids)),
    'by_day', (
      select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', coalesce(c.n, 0)) order by g.d)
      from generate_series(v_today - (v_days - 1), v_today, interval '1 day') g(d)
      left join (select local_at::date as d, count(*) as n from s group by 1) c on c.d = g.d::date
    ),
    'source', jsonb_build_object('qr', (select count(*) from s where source = 'qr'), 'nfc', (select count(*) from s where source = 'nfc')),
    'device', jsonb_build_object(
      'ios', (select count(*) from s where device = 'ios'),
      'android', (select count(*) from s where device = 'android'),
      'otro', (select count(*) from s where device = 'otro')
    ),
    -- 0 = lunes … 6 = domingo
    'weekday', (
      select jsonb_agg(coalesce(c.n, 0) order by w)
      from generate_series(0, 6) w
      left join (select (extract(isodow from local_at)::int - 1) as w, count(*) as n from s group by 1) c using (w)
    ),
    'hour', (
      select jsonb_agg(coalesce(c.n, 0) order by h)
      from generate_series(0, 23) h
      left join (select extract(hour from local_at)::int as h, count(*) as n from s group by 1) c using (h)
    ),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('city', city, 'region', region, 'n', n) order by n desc)
      from (
        select city, region, count(*) as n from s where city is not null group by city, region order by n desc limit 6
      ) x
    ), '[]'),
    'top_links', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'code', code, 'n', n) order by n desc)
      from (
        select l.id, l.title, l.code, count(s.id) as n
        from public.links l join s on s.link_id = l.id
        where p_link is null
        group by l.id order by n desc limit 5
      ) x
    ), '[]')
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.scan_stats(uuid, int) from public, anon;
grant execute on function public.scan_stats(uuid, int) to authenticated;


-- 12. TOQUES DE BOTONES, AVISOS POR CORREO Y DESCARGA EN EXCEL ----------------------------

-- 12.1 Qué botón tocan en la página de enlaces. Se guarda el nombre y tipo del botón tal como estaba,
-- así la estadística no cambia si después editan la página. Tampoco se guarda la IP.
create table if not exists public.link_clicks (
  id bigint generated always as identity primary key,
  link_id uuid not null references public.links (id) on delete cascade,
  idx int not null check (idx between 0 and 49),
  label text not null check (char_length(label) <= 80),
  kind text not null check (char_length(kind) <= 20),
  device text not null default 'otro' check (device in ('ios', 'android', 'otro')),
  city text check (char_length(city) <= 80),
  region text check (char_length(region) <= 80),
  country text check (char_length(country) <= 2),
  clicked_at timestamptz not null default now()
);
create index if not exists link_clicks_link_idx on public.link_clicks (link_id, clicked_at desc);
alter table public.link_clicks enable row level security;
revoke all on public.link_clicks from anon, authenticated;

-- Devuelve a dónde lleva el botón número p_index (0 = el primero) y registra el toque.
-- Mismas reglas que resolve_link: QR activo, dentro del plan, no bloqueado, con página permitida y del dominio correcto.
drop function if exists public.link_click(text, int, text, text, text, text, text);
create function public.link_click(
  p_code text,
  p_index int,
  p_host text default null,
  p_device text default 'otro',
  p_city text default null,
  p_region text default null,
  p_country text default null
)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  l public.links%rowtype;
  b jsonb;
  v_url text;
begin
  select * into l from public.links where code = lower(trim(p_code));
  if not found or p_index is null or p_index < 0 or p_index > 49 then
    return null;
  end if;
  if p_host is not null and not (
    (
      l.owner_id is not null
      and exists (select 1 from public.custom_domains d where d.domain = lower(p_host) and d.user_id = l.owner_id)
      and public.customer_has_domain_plan(l.owner_id)
    ) or (
      l.owner_id is null and l.batch is not null
      and exists (select 1 from public.batch_domains bd where bd.domain = lower(p_host) and bd.batch = l.batch)
    )
  ) then
    return null;
  end if;
  if not (
    l.active and (l.owner_id is null or public.customer_link_in_limit(l.id))
    and l.blocked_at is null
    and ((l.owner_id is null and not l.self_service) or public.link_block_reason(l.destination, l.page) is null)
    and l.page is not null
    and (l.owner_id is not null or public.link_page_allowed(l.owner_id, l.self_service, l.allow_page))
  ) then
    return null;
  end if;

  b := l.page -> 'buttons' -> p_index;
  v_url := b ->> 'url';
  if v_url is null or v_url !~* '^https?://\S+$' then
    return null;
  end if;

  insert into public.link_clicks (link_id, idx, label, kind, device, city, region, country)
  values (
    l.id,
    p_index,
    left(coalesce(nullif(trim(b ->> 'label'), ''), 'Botón'), 80),
    left(coalesce(b ->> 'kind', 'link'), 20),
    case when p_device in ('ios', 'android') then p_device else 'otro' end,
    nullif(left(trim(p_city), 80), ''),
    nullif(left(trim(p_region), 80), ''),
    case when p_country ~ '^[A-Za-z]{2}$' then upper(p_country) end
  );
  return v_url;
end;
$$;
revoke all on function public.link_click(text, int, text, text, text, text, text) from public;
grant execute on function public.link_click(text, int, text, text, text, text, text) to anon, authenticated;

-- 12.2 Descarga en Excel: planes Negocio y Negocio + tu dominio.
alter table public.plans add column if not exists stats_export boolean not null default false;
update public.plans set stats_export = (id in ('negocio', 'marca'));

-- 12.3 Estadísticas (reemplaza la de la sección 11): agrega toques de botones, logros y si puede descargar.
create or replace function public.scan_stats(p_link uuid default null, p_days int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_days int := least(greatest(coalesce(p_days, 30), 7), 365);
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_from timestamptz;
  v_prev timestamptz;
  v_ids uuid[];
  v_export boolean;
  v_out jsonb;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para ver tus estadísticas.' using errcode = 'P0001';
  end if;
  if not v_admin and not exists (
    select 1 from public.subscriptions where user_id = v_uid and status = 'authorized'
  ) then
    raise exception 'Las estadísticas están disponibles desde el plan Básico.' using errcode = 'P0001';
  end if;
  v_export := v_admin or exists (
    select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.user_id = v_uid and s.status = 'authorized' and p.stats_export
  );

  select array_agg(l.id) into v_ids from public.links l
  where (p_link is null or l.id = p_link)
    and (case when v_admin then (p_link is not null or l.owner_id is null) else l.owner_id = v_uid end);
  if p_link is not null and v_ids is null then
    raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
  end if;
  v_ids := coalesce(v_ids, '{}');

  v_from := ((v_today - (v_days - 1))::timestamp) at time zone v_tz;
  v_prev := ((v_today - (2 * v_days - 1))::timestamp) at time zone v_tz;

  with s as (
    select sc.*, (sc.scanned_at at time zone v_tz) as local_at
    from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_from
  ), c as (
    select ck.* from public.link_clicks ck where ck.link_id = any (v_ids) and ck.clicked_at >= v_from
  )
  select jsonb_build_object(
    'days', v_days,
    'can_export', v_export,
    'total', (select count(*) from s),
    'prev_total', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_prev and sc.scanned_at < v_from),
    'all_time', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids)),
    'last_scan', (select max(sc.scanned_at) from public.link_scans sc where sc.link_id = any (v_ids)),
    'by_day', (
      select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', coalesce(x.n, 0)) order by g.d)
      from generate_series(v_today - (v_days - 1), v_today, interval '1 day') g(d)
      left join (select local_at::date as d, count(*) as n from s group by 1) x on x.d = g.d::date
    ),
    'source', jsonb_build_object('qr', (select count(*) from s where source = 'qr'), 'nfc', (select count(*) from s where source = 'nfc')),
    'device', jsonb_build_object(
      'ios', (select count(*) from s where device = 'ios'),
      'android', (select count(*) from s where device = 'android'),
      'otro', (select count(*) from s where device = 'otro')
    ),
    -- 0 = lunes … 6 = domingo
    'weekday', (
      select jsonb_agg(coalesce(x.n, 0) order by w)
      from generate_series(0, 6) w
      left join (select (extract(isodow from local_at)::int - 1) as w, count(*) as n from s group by 1) x using (w)
    ),
    'hour', (
      select jsonb_agg(coalesce(x.n, 0) order by h)
      from generate_series(0, 23) h
      left join (select extract(hour from local_at)::int as h, count(*) as n from s group by 1) x using (h)
    ),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('city', city, 'region', region, 'n', n) order by n desc)
      from (
        select city, region, count(*) as n from s where city is not null group by city, region order by n desc limit 6
      ) x
    ), '[]'),
    'top_links', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'code', code, 'n', n) order by n desc)
      from (
        select l.id, l.title, l.code, count(s.id) as n
        from public.links l join s on s.link_id = l.id
        where p_link is null
        group by l.id order by n desc limit 5
      ) x
    ), '[]'),
    -- Qué botón tocan (solo QR con página de enlaces).
    'has_page', exists (select 1 from public.links l where l.id = any (v_ids) and l.page is not null),
    'clicks_total', (select count(*) from c),
    'clicks', coalesce((
      select jsonb_agg(jsonb_build_object('label', label, 'kind', kind, 'n', n) order by n desc)
      from (select label, kind, count(*) as n from c group by label, kind order by n desc limit 8) x
    ), '[]'),
    -- Logros (10, 50, 100… escaneos) de los últimos 30 días.
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'milestone', x.milestone, 'at', x.reached_at) order by x.reached_at desc, x.milestone desc)
      from (
        select distinct on (m.link_id) l.title, m.milestone, m.reached_at
        from public.link_milestones m join public.links l on l.id = m.link_id
        where m.link_id = any (v_ids) and m.reached_at >= now() - interval '30 days'
        order by m.link_id, m.milestone desc
      ) x
    ), '[]')
  ) into v_out;
  return v_out;
end;
$$;
revoke all on function public.scan_stats(uuid, int) from public, anon;
grant execute on function public.scan_stats(uuid, int) to authenticated;

-- Filas para la descarga en Excel (escaneos y toques de botones), máximo un año y 50,000 filas.
drop function if exists public.scan_export(uuid, int);
create function public.scan_export(p_link uuid default null, p_days int default 30)
returns table (
  fecha text, hora text, tipo text, qr text, codigo text, boton text, medio text, celular text, ciudad text, estado text, pais text
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_tz text := 'America/Mexico_City';
  v_from timestamptz;
  v_ids uuid[];
begin
  if v_uid is null then
    raise exception 'Inicia sesión para descargar tus estadísticas.' using errcode = 'P0001';
  end if;
  if not v_admin and not exists (
    select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
    where s.user_id = v_uid and s.status = 'authorized' and p.stats_export
  ) then
    raise exception 'La descarga en Excel viene en el plan Negocio.' using errcode = 'P0001';
  end if;

  select array_agg(l.id) into v_ids from public.links l
  where (p_link is null or l.id = p_link)
    and (case when v_admin then (p_link is not null or l.owner_id is null) else l.owner_id = v_uid end);
  if p_link is not null and v_ids is null then
    raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
  end if;
  v_ids := coalesce(v_ids, '{}');
  v_from := (((now() at time zone v_tz)::date - (v_days - 1))::timestamp) at time zone v_tz;

  return query
  select
    to_char(x.at at time zone v_tz, 'YYYY-MM-DD'),
    to_char(x.at at time zone v_tz, 'HH24:MI'),
    x.tipo, l.title, l.code, x.boton, x.medio,
    case x.device when 'ios' then 'iPhone' when 'android' then 'Android' else 'Otro' end,
    x.city, x.region, x.country
  from (
    select sc.link_id, sc.scanned_at as at, 'Escaneo'::text as tipo, null::text as boton,
      case sc.source when 'nfc' then 'Llavero NFC' else 'Código QR' end as medio, sc.device, sc.city, sc.region, sc.country
    from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_from
    union all
    select ck.link_id, ck.clicked_at, 'Toque de botón', ck.label, null, ck.device, ck.city, ck.region, ck.country
    from public.link_clicks ck where ck.link_id = any (v_ids) and ck.clicked_at >= v_from
  ) x
  join public.links l on l.id = x.link_id
  order by x.at desc
  limit 50000;
end;
$$;
revoke all on function public.scan_export(uuid, int) from public, anon;
grant execute on function public.scan_export(uuid, int) to authenticated;

-- 12.4 Avisos por correo: resumen semanal (planes de pago) y logros (todos).
-- Cada cliente los puede apagar desde su cuenta o con el enlace del correo (token).
create table if not exists public.notify_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  weekly boolean not null default true,
  milestones boolean not null default true,
  token uuid not null default gen_random_uuid() unique,
  last_weekly_at timestamptz
);
alter table public.notify_prefs enable row level security;
drop policy if exists "notify_prefs_own_select" on public.notify_prefs;
create policy "notify_prefs_own_select" on public.notify_prefs for select to authenticated using (user_id = auth.uid());
drop policy if exists "notify_prefs_own_insert" on public.notify_prefs;
create policy "notify_prefs_own_insert" on public.notify_prefs for insert to authenticated with check (user_id = auth.uid());
drop policy if exists "notify_prefs_own_update" on public.notify_prefs;
create policy "notify_prefs_own_update" on public.notify_prefs for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.notify_prefs from anon, authenticated;
grant select on public.notify_prefs to authenticated;
-- (update incluye user_id porque el «upsert» lo reescribe; la política impide cambiarlo por otro)
grant insert (user_id, weekly, milestones), update (user_id, weekly, milestones) on public.notify_prefs to authenticated;
grant select, insert, update on public.notify_prefs to service_role;

-- Logros alcanzados por cada QR. notified_at = ya se mandó el correo (o no hacía falta).
create table if not exists public.link_milestones (
  link_id uuid not null references public.links (id) on delete cascade,
  milestone int not null,
  reached_at timestamptz not null default now(),
  notified_at timestamptz,
  primary key (link_id, milestone)
);
alter table public.link_milestones enable row level security;
revoke all on public.link_milestones from anon, authenticated;

-- Registra los logros nuevos y devuelve los que hay que avisar por correo (el más alto de cada QR).
-- Solo la usa el servidor (aviso diario).
create or replace function public.collect_milestones()
returns table (link_id uuid, milestone int, title text, code text, email text, token uuid, paid boolean)
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  insert into public.link_milestones (link_id, milestone)
  select t.link_id, m
  from (select sc.link_id, count(*) as n from public.link_scans sc
        join public.links l on l.id = sc.link_id where l.owner_id is not null group by sc.link_id) t
  cross join unnest(array[10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) m
  where t.n >= m
  on conflict do nothing;

  -- Cada dueño con logros pendientes tiene sus preferencias (y su token para darse de baja).
  insert into public.notify_prefs (user_id)
  select distinct l.owner_id from public.link_milestones m join public.links l on l.id = m.link_id
  where m.notified_at is null
  on conflict do nothing;
  -- Quien apagó estos avisos: se marcan como avisados para no mandarlos después.
  update public.link_milestones m set notified_at = now()
  from public.links l join public.notify_prefs np on np.user_id = l.owner_id
  where l.id = m.link_id and m.notified_at is null and not np.milestones;

  return query
  with pending as (
    select distinct on (m.link_id) m.link_id, m.milestone
    from public.link_milestones m where m.notified_at is null
    order by m.link_id, m.milestone desc
  )
  select p.link_id, p.milestone, l.title, l.code, u.email::text, np.token,
    exists (select 1 from public.subscriptions s where s.user_id = l.owner_id and s.status = 'authorized')
  from pending p
  join public.links l on l.id = p.link_id
  join auth.users u on u.id = l.owner_id
  join public.notify_prefs np on np.user_id = l.owner_id
  where np.milestones and u.email is not null;
end;
$$;

-- Marca como avisados todos los logros pendientes de esos QR (también los más bajos que no se mandaron).
create or replace function public.mark_milestones_notified(p_links uuid[])
returns void
language sql volatile security definer
set search_path = ''
as $$
  update public.link_milestones set notified_at = now() where link_id = any (p_links) and notified_at is null;
$$;

-- Clientes con plan de pago que reciben el resumen semanal (no se repite antes de 6 días).
create or replace function public.weekly_digests()
returns table (user_id uuid, email text, token uuid, data jsonb)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_from timestamptz := ((v_today - 7)::timestamp) at time zone 'America/Mexico_City';
  v_prev timestamptz := ((v_today - 14)::timestamp) at time zone 'America/Mexico_City';
  v_to timestamptz := (v_today::timestamp) at time zone 'America/Mexico_City';
begin
  -- Todos los clientes con plan tienen sus preferencias (con su token para darse de baja).
  insert into public.notify_prefs (user_id)
  select s.user_id from public.subscriptions s where s.status = 'authorized'
  on conflict do nothing;

  return query
  with u as (
    select np.user_id, au.email::text as email, np.token
    from public.notify_prefs np
    join auth.users au on au.id = np.user_id
    join public.subscriptions s on s.user_id = np.user_id and s.status = 'authorized'
    where np.weekly and au.email is not null
      and (np.last_weekly_at is null or np.last_weekly_at < now() - interval '6 days')
  ), w as (
    select u.user_id,
      (select count(*) from public.link_scans sc join public.links l on l.id = sc.link_id
        where l.owner_id = u.user_id and sc.scanned_at >= v_from and sc.scanned_at < v_to) as total,
      (select count(*) from public.link_scans sc join public.links l on l.id = sc.link_id
        where l.owner_id = u.user_id and sc.scanned_at >= v_prev and sc.scanned_at < v_from) as prev,
      (select count(*) from public.link_clicks ck join public.links l on l.id = ck.link_id
        where l.owner_id = u.user_id and ck.clicked_at >= v_from and ck.clicked_at < v_to) as clicks
    from u
  )
  select u.user_id, u.email, u.token, jsonb_build_object(
    'total', w.total,
    'prev', w.prev,
    'clicks', w.clicks,
    'top_link', (
      select jsonb_build_object('title', l.title, 'n', count(*))
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.owner_id = u.user_id and sc.scanned_at >= v_from and sc.scanned_at < v_to
      group by l.id, l.title order by count(*) desc limit 1
    ),
    'top_place', (
      select jsonb_build_object('city', sc.city, 'region', sc.region, 'n', count(*))
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.owner_id = u.user_id and sc.scanned_at >= v_from and sc.scanned_at < v_to and sc.city is not null
      group by sc.city, sc.region order by count(*) desc limit 1
    ),
    'top_button', (
      select jsonb_build_object('label', ck.label, 'n', count(*))
      from public.link_clicks ck join public.links l on l.id = ck.link_id
      where l.owner_id = u.user_id and ck.clicked_at >= v_from and ck.clicked_at < v_to
      group by ck.label order by count(*) desc limit 1
    ),
    'best_day', (
      select extract(isodow from sc.scanned_at at time zone v_tz)::int - 1
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.owner_id = u.user_id and sc.scanned_at >= v_from and sc.scanned_at < v_to
      group by 1 order by count(*) desc limit 1
    )
  )
  from u join w on w.user_id = u.user_id
  where w.total > 0 or w.prev > 0;
end;
$$;

create or replace function public.mark_weekly_sent(p_user uuid)
returns void
language sql volatile security definer
set search_path = ''
as $$
  update public.notify_prefs set last_weekly_at = now() where user_id = p_user;
$$;

-- Darse de baja con el enlace del correo. p_kind: 'weekly', 'milestones' o 'all'.
create or replace function public.notify_unsubscribe(p_token uuid, p_kind text)
returns boolean
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  update public.notify_prefs set
    weekly = case when p_kind in ('weekly', 'all') then false else weekly end,
    milestones = case when p_kind in ('milestones', 'all') then false else milestones end
  where token = p_token;
  return found;
end;
$$;

revoke all on function public.collect_milestones() from public, anon, authenticated;
revoke all on function public.mark_milestones_notified(uuid[]) from public, anon, authenticated;
revoke all on function public.weekly_digests() from public, anon, authenticated;
revoke all on function public.mark_weekly_sent(uuid) from public, anon, authenticated;
revoke all on function public.notify_unsubscribe(uuid, text) from public, anon, authenticated;
grant execute on function public.collect_milestones() to service_role;
grant execute on function public.mark_milestones_notified(uuid[]) to service_role;
grant execute on function public.weekly_digests() to service_role;
grant execute on function public.mark_weekly_sent(uuid) to service_role;
grant execute on function public.notify_unsubscribe(uuid, text) to service_role;



-- 13. BORRAR UN QR CON SU PIN ---------------------------------------------------------
-- Cada QR de un cliente tiene su PIN de 8 letras y números (como los llaveros). Lo ve en su cuenta y,
-- para borrar ese QR, tiene que escribirlo: así nadie lo borra por un toque accidental.
-- En el plan gratis los QR no se pueden borrar (así no se cambian por otros nuevos).
-- (El PIN de estos QR no abre el editor de llaveros: self_link_check solo acepta llaveros.)

-- El PIN lo pone la base de datos al crear el QR y el cliente no lo puede cambiar.
create or replace function public.enforce_owner_pin()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if new.owner_id is null then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.pin := public.random_pin();
  -- Un cliente (sesión con usuario) no puede cambiarlo; el administrador y el servidor sí.
  elsif new.pin is distinct from old.pin and auth.uid() is not null and not public.is_admin() then
    new.pin := old.pin;
  end if;
  return new;
end;
$$;
drop trigger if exists links_owner_pin on public.links;
create trigger links_owner_pin
  before insert or update on public.links
  for each row execute function public.enforce_owner_pin();
revoke all on function public.enforce_owner_pin() from public, anon, authenticated;

-- QR de clientes que ya existían: les damos su PIN.
update public.links set pin = public.random_pin() where owner_id is not null and pin is null;

-- Los clientes ya no borran directo: solo con link_delete (PIN correcto y plan de pago).
drop policy if exists "links_owner_delete" on public.links;

-- Borra un QR propio si el PIN coincide. Después de 8 intentos fallidos en 15 minutos se bloquea un rato.
drop function if exists public.link_delete(uuid, text);
create function public.link_delete(p_link uuid, p_pin text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  l public.links%rowtype;
  v_pin text := upper(regexp_replace(coalesce(p_pin, ''), '[^0-9A-Za-z]', '', 'g'));
begin
  select * into l from public.links where id = p_link and owner_id = auth.uid();
  if not found then
    raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.subscriptions where user_id = auth.uid() and status = 'authorized') then
    raise exception 'En el plan gratis tus QR no se pueden borrar. Puedes cambiar a dónde llevan cuando quieras.' using errcode = 'P0001';
  end if;
  if (select count(*) from public.link_pin_failures f
      where f.link_id = l.id and f.failed_at > now() - interval '15 minutes') >= 8 then
    return 'locked';
  end if;
  if l.pin is distinct from v_pin then
    insert into public.link_pin_failures (link_id) values (l.id);
    return 'wrong_pin';
  end if;
  delete from public.links where id = l.id;
  return 'ok';
end;
$$;
revoke all on function public.link_delete(uuid, text) from public, anon;
grant execute on function public.link_delete(uuid, text) to authenticated;


-- 14. FIN DE LOS DÍAS DE GRACIA -------------------------------------------------------
-- Lo llama el aviso diario: a quien se le acabaron los 7 días sin pagar, su plan queda en pausa
-- (funcionan sus 2 primeros QR, como en el plan gratis). Si paga después, todo vuelve solo.
create or replace function public.expire_grace()
returns int
language sql volatile security definer
set search_path = ''
as $$
  with x as (
    update public.subscriptions set status = 'paused'
    where status = 'authorized' and grace_until is not null and grace_until <= now()
    returning 1
  )
  select count(*)::int from x;
$$;
revoke all on function public.expire_grace() from public, anon, authenticated;
grant execute on function public.expire_grace() to service_role;

-- Correo de «no pudimos cobrar»: clientes en días de gracia a los que todavía no se les avisa (solo el servidor).
create or replace function public.pending_grace_notices()
returns table (user_id uuid, email text, plan_name text, grace_until timestamptz, provider text)
language sql volatile security definer
set search_path = ''
as $$
  select s.user_id, u.email::text, p.name, s.grace_until, s.provider
  from public.subscriptions s
  join auth.users u on u.id = s.user_id
  join public.plans p on p.id = s.plan_id
  where s.status = 'authorized' and s.grace_until > now() and s.grace_notified_at is null and u.email is not null;
$$;
create or replace function public.mark_grace_notified(p_user uuid)
returns void
language sql volatile security definer
set search_path = ''
as $$
  update public.subscriptions set grace_notified_at = now() where user_id = p_user and grace_until is not null;
$$;
revoke all on function public.pending_grace_notices() from public, anon, authenticated;
revoke all on function public.mark_grace_notified(uuid) from public, anon, authenticated;
grant execute on function public.pending_grace_notices() to service_role;
grant execute on function public.mark_grace_notified(uuid) to service_role;

-- 15. REINICIAR ESCANEOS (solo administrador) -------------------------------------
-- Para borrar los escaneos de prueba antes de entregar los llaveros: borra escaneos, toques de botones y logros
-- de esos QR, así el cliente empieza en 0. Devuelve cuántos escaneos se borraron.
create or replace function public.admin_reset_scans(p_links uuid[])
returns int
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  n int;
begin
  if not public.is_admin() then
    raise exception 'Solo el administrador puede reiniciar escaneos.';
  end if;
  delete from public.link_clicks where link_id = any (p_links);
  delete from public.link_milestones where link_id = any (p_links);
  delete from public.link_scans where link_id = any (p_links);
  get diagnostics n = row_count;
  return n;
end;
$$;
revoke all on function public.admin_reset_scans(uuid[]) from public, anon;
grant execute on function public.admin_reset_scans(uuid[]) to authenticated;

-- 16. LLAVEROS EN LA CUENTA DEL CLIENTE Y «VENTAJAS INCLUIDAS» ---------------------------
-- Quien tiene un llavero (código + PIN) lo puede agregar a su cuenta: ahí ve sus estadísticas si tiene plan,
-- o si el administrador le activó «ventajas incluidas» a ese llavero (para siempre, 6 o 12 meses
-- contados desde que lo agrega a su cuenta). Las ventajas son solo de ese llavero: estadísticas completas,
-- descarga en Excel, resumen semanal y página con varios botones. No cuenta en el límite de QR de su plan.
alter table public.links add column if not exists account_id uuid references auth.users (id) on delete set null;
alter table public.links add column if not exists account_at timestamptz;
alter table public.links add column if not exists perks boolean not null default false;
alter table public.links add column if not exists perks_months int;
create index if not exists links_account_idx on public.links (account_id) where account_id is not null;
alter table public.links drop constraint if exists links_account_keychain;
alter table public.links add constraint links_account_keychain check (account_id is null or self_service);
alter table public.links drop constraint if exists links_perks_keychain;
alter table public.links add constraint links_perks_keychain check (
  (not perks or self_service) and (perks_months is null or (perks and perks_months in (6, 12)))
);

-- ¿Las ventajas de este llavero siguen vigentes? (null = para siempre; el plazo empieza al agregarlo a una cuenta)
create or replace function public.link_perks_on(p_perks boolean, p_months int, p_account_at timestamptz)
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce(p_perks, false)
    and (p_months is null or p_account_at is null or p_account_at + make_interval(months => p_months) > now());
$$;

-- QR cuyas estadísticas puede ver un cliente (p_export: los que además puede descargar en Excel).
create or replace function public.stats_link_ids(p_uid uuid, p_export boolean)
returns uuid[]
language sql stable security definer
set search_path = ''
as $$
  with plan as (
    select exists (
      select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
      where s.user_id = p_uid and s.status = 'authorized' and (not p_export or p.stats_export)
    ) as ok
  )
  select coalesce(array_agg(l.id), '{}')
  from public.links l cross join plan
  where (l.owner_id = p_uid and plan.ok)
     or (l.account_id = p_uid and (plan.ok or public.link_perks_on(l.perks, l.perks_months, l.account_at)));
$$;
revoke all on function public.stats_link_ids(uuid, boolean) from public, anon, authenticated;

-- Agregar un llavero a mi cuenta con su código + PIN (si estaba en otra cuenta, pasa a esta: el PIN manda).
create or replace function public.link_attach(p_code text, p_pin text)
returns text
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_status text;
  v_id uuid;
begin
  if v_uid is null then
    return 'auth';
  end if;
  select c.status, c.link_id into v_status, v_id from public.self_link_check(p_code, p_pin) c;
  if v_status <> 'ok' then
    return v_status;
  end if;
  if exists (select 1 from public.links where id = v_id and account_id = v_uid) then
    return 'already';
  end if;
  -- account_at no se reinicia: el plazo de las ventajas cuenta desde la primera vez que se agregó.
  update public.links set account_id = v_uid, account_at = coalesce(account_at, now()) where id = v_id;
  return 'ok';
end;
$$;

-- Quitar un llavero de mi cuenta (sigue funcionando igual con su código + PIN).
create or replace function public.link_detach(p_link uuid)
returns void
language sql volatile security definer
set search_path = ''
as $$
  update public.links set account_id = null where id = p_link and account_id = auth.uid();
$$;

-- Mis llaveros (para «Mi cuenta»).
create or replace function public.my_keychains()
returns table (
  id uuid, code text, title text, destination text, page jsonb, allow_page boolean, pin text, copies int,
  account_at timestamptz, perks boolean, perks_months int, perks_on boolean, scans int, last_scan timestamptz
)
language sql stable security definer
set search_path = ''
as $$
  select l.id, l.code, l.title, l.destination, l.page, l.allow_page, l.pin, l.copies,
    l.account_at, l.perks, l.perks_months, public.link_perks_on(l.perks, l.perks_months, l.account_at),
    (select count(*)::int from public.link_scans s where s.link_id = l.id),
    (select max(s.scanned_at) from public.link_scans s where s.link_id = l.id)
  from public.links l
  where l.account_id = auth.uid() and auth.uid() is not null
  order by l.account_at desc;
$$;

revoke all on function public.link_attach(text, text) from public, anon;
revoke all on function public.link_detach(uuid) from public, anon;
revoke all on function public.my_keychains() from public, anon;
grant execute on function public.link_attach(text, text) to authenticated;
grant execute on function public.link_detach(uuid) to authenticated;
grant execute on function public.my_keychains() to authenticated;

-- Estadísticas, Excel, logros y resumen semanal: ahora también para los llaveros de la cuenta.
create or replace function public.scan_stats(p_link uuid default null, p_days int default 30)
returns jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_days int := least(greatest(coalesce(p_days, 30), 7), 365);
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_from timestamptz;
  v_prev timestamptz;
  v_ids uuid[];
  v_export boolean;
  v_out jsonb;
begin
  if v_uid is null then
    raise exception 'Inicia sesión para ver tus estadísticas.' using errcode = 'P0001';
  end if;
  if v_admin then
    select array_agg(l.id) into v_ids from public.links l
    where (p_link is null or l.id = p_link) and (p_link is not null or l.owner_id is null);
    if p_link is not null and v_ids is null then
      raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
    end if;
  else
    -- QR con plan de pago, o llaveros agregados a la cuenta (con plan o con ventajas incluidas).
    v_ids := public.stats_link_ids(v_uid, false);
    if p_link is not null then
      if not p_link = any (v_ids) then
        if exists (select 1 from public.links l where l.id = p_link and (l.owner_id = v_uid or l.account_id = v_uid)) then
          raise exception 'Las estadísticas están disponibles desde el plan Básico.' using errcode = 'P0001';
        end if;
        raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
      end if;
      v_ids := array[p_link];
    elsif cardinality(v_ids) = 0 and not exists (
      select 1 from public.subscriptions where user_id = v_uid and status = 'authorized'
    ) then
      raise exception 'Las estadísticas están disponibles desde el plan Básico.' using errcode = 'P0001';
    end if;
  end if;
  v_export := v_admin or case
    when p_link is null then exists (
      select 1 from public.subscriptions s join public.plans p on p.id = s.plan_id
      where s.user_id = v_uid and s.status = 'authorized' and p.stats_export
    )
    else p_link = any (public.stats_link_ids(v_uid, true))
  end;

  v_ids := coalesce(v_ids, '{}');

  v_from := ((v_today - (v_days - 1))::timestamp) at time zone v_tz;
  v_prev := ((v_today - (2 * v_days - 1))::timestamp) at time zone v_tz;

  with s as (
    select sc.*, (sc.scanned_at at time zone v_tz) as local_at
    from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_from
  ), c as (
    select ck.* from public.link_clicks ck where ck.link_id = any (v_ids) and ck.clicked_at >= v_from
  )
  select jsonb_build_object(
    'days', v_days,
    'can_export', v_export,
    'total', (select count(*) from s),
    'prev_total', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_prev and sc.scanned_at < v_from),
    'all_time', (select count(*) from public.link_scans sc where sc.link_id = any (v_ids)),
    'last_scan', (select max(sc.scanned_at) from public.link_scans sc where sc.link_id = any (v_ids)),
    'by_day', (
      select jsonb_agg(jsonb_build_object('d', g.d::date, 'n', coalesce(x.n, 0)) order by g.d)
      from generate_series(v_today - (v_days - 1), v_today, interval '1 day') g(d)
      left join (select local_at::date as d, count(*) as n from s group by 1) x on x.d = g.d::date
    ),
    'source', jsonb_build_object('qr', (select count(*) from s where source = 'qr'), 'nfc', (select count(*) from s where source = 'nfc')),
    'device', jsonb_build_object(
      'ios', (select count(*) from s where device = 'ios'),
      'android', (select count(*) from s where device = 'android'),
      'otro', (select count(*) from s where device = 'otro')
    ),
    -- 0 = lunes … 6 = domingo
    'weekday', (
      select jsonb_agg(coalesce(x.n, 0) order by w)
      from generate_series(0, 6) w
      left join (select (extract(isodow from local_at)::int - 1) as w, count(*) as n from s group by 1) x using (w)
    ),
    'hour', (
      select jsonb_agg(coalesce(x.n, 0) order by h)
      from generate_series(0, 23) h
      left join (select extract(hour from local_at)::int as h, count(*) as n from s group by 1) x using (h)
    ),
    'places', coalesce((
      select jsonb_agg(jsonb_build_object('city', city, 'region', region, 'n', n) order by n desc)
      from (
        select city, region, count(*) as n from s where city is not null group by city, region order by n desc limit 6
      ) x
    ), '[]'),
    'top_links', coalesce((
      select jsonb_agg(jsonb_build_object('id', id, 'title', title, 'code', code, 'n', n) order by n desc)
      from (
        select l.id, l.title, l.code, count(s.id) as n
        from public.links l join s on s.link_id = l.id
        where p_link is null
        group by l.id order by n desc limit 5
      ) x
    ), '[]'),
    -- Qué botón tocan (solo QR con página de enlaces).
    'has_page', exists (select 1 from public.links l where l.id = any (v_ids) and l.page is not null),
    'clicks_total', (select count(*) from c),
    'clicks', coalesce((
      select jsonb_agg(jsonb_build_object('label', label, 'kind', kind, 'n', n) order by n desc)
      from (select label, kind, count(*) as n from c group by label, kind order by n desc limit 8) x
    ), '[]'),
    -- Logros (10, 50, 100… escaneos) de los últimos 30 días.
    'milestones', coalesce((
      select jsonb_agg(jsonb_build_object('title', x.title, 'milestone', x.milestone, 'at', x.reached_at) order by x.reached_at desc, x.milestone desc)
      from (
        select distinct on (m.link_id) l.title, m.milestone, m.reached_at
        from public.link_milestones m join public.links l on l.id = m.link_id
        where m.link_id = any (v_ids) and m.reached_at >= now() - interval '30 days'
        order by m.link_id, m.milestone desc
      ) x
    ), '[]')
  ) into v_out;
  return v_out;
end;
$$;
create or replace function public.scan_export(p_link uuid default null, p_days int default 30)
returns table (
  fecha text, hora text, tipo text, qr text, codigo text, boton text, medio text, celular text, ciudad text, estado text, pais text
)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_admin boolean := public.is_admin();
  v_days int := least(greatest(coalesce(p_days, 30), 1), 365);
  v_tz text := 'America/Mexico_City';
  v_from timestamptz;
  v_ids uuid[];
begin
  if v_uid is null then
    raise exception 'Inicia sesión para descargar tus estadísticas.' using errcode = 'P0001';
  end if;
  if v_admin then
    select array_agg(l.id) into v_ids from public.links l
    where (p_link is null or l.id = p_link) and (p_link is not null or l.owner_id is null);
    if p_link is not null and v_ids is null then
      raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
    end if;
  else
    v_ids := public.stats_link_ids(v_uid, true);
    if p_link is not null then
      if not p_link = any (v_ids) then
        if exists (select 1 from public.links l where l.id = p_link and (l.owner_id = v_uid or l.account_id = v_uid)) then
          raise exception 'La descarga en Excel viene en el plan Negocio.' using errcode = 'P0001';
        end if;
        raise exception 'Ese QR no es tuyo.' using errcode = 'P0001';
      end if;
      v_ids := array[p_link];
    elsif cardinality(v_ids) = 0 then
      raise exception 'La descarga en Excel viene en el plan Negocio.' using errcode = 'P0001';
    end if;
  end if;
  v_ids := coalesce(v_ids, '{}');
  v_from := (((now() at time zone v_tz)::date - (v_days - 1))::timestamp) at time zone v_tz;

  return query
  select
    to_char(x.at at time zone v_tz, 'YYYY-MM-DD'),
    to_char(x.at at time zone v_tz, 'HH24:MI'),
    x.tipo, l.title, l.code, x.boton, x.medio,
    case x.device when 'ios' then 'iPhone' when 'android' then 'Android' else 'Otro' end,
    x.city, x.region, x.country
  from (
    select sc.link_id, sc.scanned_at as at, 'Escaneo'::text as tipo, null::text as boton,
      case sc.source when 'nfc' then 'Llavero NFC' else 'Código QR' end as medio, sc.device, sc.city, sc.region, sc.country
    from public.link_scans sc where sc.link_id = any (v_ids) and sc.scanned_at >= v_from
    union all
    select ck.link_id, ck.clicked_at, 'Toque de botón', ck.label, null, ck.device, ck.city, ck.region, ck.country
    from public.link_clicks ck where ck.link_id = any (v_ids) and ck.clicked_at >= v_from
  ) x
  join public.links l on l.id = x.link_id
  order by x.at desc
  limit 50000;
end;
$$;
create or replace function public.collect_milestones()
returns table (link_id uuid, milestone int, title text, code text, email text, token uuid, paid boolean)
language plpgsql volatile security definer
set search_path = ''
as $$
begin
  insert into public.link_milestones (link_id, milestone)
  select t.link_id, m
  from (select sc.link_id, count(*) as n from public.link_scans sc
        join public.links l on l.id = sc.link_id where coalesce(l.owner_id, l.account_id) is not null group by sc.link_id) t
  cross join unnest(array[10, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000]) m
  where t.n >= m
  on conflict do nothing;

  -- Cada dueño con logros pendientes tiene sus preferencias (y su token para darse de baja).
  insert into public.notify_prefs (user_id)
  select distinct coalesce(l.owner_id, l.account_id) from public.link_milestones m join public.links l on l.id = m.link_id
  where m.notified_at is null and coalesce(l.owner_id, l.account_id) is not null
  on conflict do nothing;
  -- Quien apagó estos avisos: se marcan como avisados para no mandarlos después.
  update public.link_milestones m set notified_at = now()
  from public.links l join public.notify_prefs np on np.user_id = coalesce(l.owner_id, l.account_id)
  where l.id = m.link_id and m.notified_at is null and not np.milestones;

  return query
  with pending as (
    select distinct on (m.link_id) m.link_id, m.milestone
    from public.link_milestones m where m.notified_at is null
    order by m.link_id, m.milestone desc
  )
  select p.link_id, p.milestone, l.title, l.code, u.email::text, np.token,
    (public.link_perks_on(l.perks, l.perks_months, l.account_at)
      or exists (select 1 from public.subscriptions s where s.user_id = coalesce(l.owner_id, l.account_id) and s.status = 'authorized'))
  from pending p
  join public.links l on l.id = p.link_id
  join auth.users u on u.id = coalesce(l.owner_id, l.account_id)
  join public.notify_prefs np on np.user_id = coalesce(l.owner_id, l.account_id)
  where np.milestones and u.email is not null;
end;
$$;
create or replace function public.weekly_digests()
returns table (user_id uuid, email text, token uuid, data jsonb)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_tz text := 'America/Mexico_City';
  v_today date := (now() at time zone 'America/Mexico_City')::date;
  v_from timestamptz := ((v_today - 7)::timestamp) at time zone 'America/Mexico_City';
  v_prev timestamptz := ((v_today - 14)::timestamp) at time zone 'America/Mexico_City';
  v_to timestamptz := (v_today::timestamp) at time zone 'America/Mexico_City';
begin
  -- Todos los clientes con plan tienen sus preferencias (con su token para darse de baja).
  insert into public.notify_prefs (user_id)
  select s.user_id from public.subscriptions s where s.status = 'authorized'
  union
  select l.account_id from public.links l
  where l.account_id is not null and public.link_perks_on(l.perks, l.perks_months, l.account_at)
  on conflict do nothing;

  return query
  -- QR que entran en el resumen de cada cliente: los suyos (con plan) y sus llaveros (con plan o con ventajas).
  with ul as (
    select l.owner_id as uid, l.id as link_id from public.links l
    where l.owner_id is not null
      and exists (select 1 from public.subscriptions s where s.user_id = l.owner_id and s.status = 'authorized')
    union all
    select l.account_id, l.id from public.links l
    where l.account_id is not null and (
      public.link_perks_on(l.perks, l.perks_months, l.account_at)
      or exists (select 1 from public.subscriptions s where s.user_id = l.account_id and s.status = 'authorized')
    )
  ), u as (
    select np.user_id, au.email::text as email, np.token
    from public.notify_prefs np
    join auth.users au on au.id = np.user_id
    where exists (select 1 from ul where ul.uid = np.user_id) and np.weekly and au.email is not null
      and (np.last_weekly_at is null or np.last_weekly_at < now() - interval '6 days')
  ), w as (
    select u.user_id,
      (select count(*) from public.link_scans sc join public.links l on l.id = sc.link_id
        where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and sc.scanned_at >= v_from and sc.scanned_at < v_to) as total,
      (select count(*) from public.link_scans sc join public.links l on l.id = sc.link_id
        where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and sc.scanned_at >= v_prev and sc.scanned_at < v_from) as prev,
      (select count(*) from public.link_clicks ck join public.links l on l.id = ck.link_id
        where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and ck.clicked_at >= v_from and ck.clicked_at < v_to) as clicks
    from u
  )
  select u.user_id, u.email, u.token, jsonb_build_object(
    'total', w.total,
    'prev', w.prev,
    'clicks', w.clicks,
    'top_link', (
      select jsonb_build_object('title', l.title, 'n', count(*))
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and sc.scanned_at >= v_from and sc.scanned_at < v_to
      group by l.id, l.title order by count(*) desc limit 1
    ),
    'top_place', (
      select jsonb_build_object('city', sc.city, 'region', sc.region, 'n', count(*))
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and sc.scanned_at >= v_from and sc.scanned_at < v_to and sc.city is not null
      group by sc.city, sc.region order by count(*) desc limit 1
    ),
    'top_button', (
      select jsonb_build_object('label', ck.label, 'n', count(*))
      from public.link_clicks ck join public.links l on l.id = ck.link_id
      where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and ck.clicked_at >= v_from and ck.clicked_at < v_to
      group by ck.label order by count(*) desc limit 1
    ),
    'best_day', (
      select extract(isodow from sc.scanned_at at time zone v_tz)::int - 1
      from public.link_scans sc join public.links l on l.id = sc.link_id
      where l.id in (select ul.link_id from ul where ul.uid = u.user_id) and sc.scanned_at >= v_from and sc.scanned_at < v_to
      group by 1 order by count(*) desc limit 1
    )
  )
  from u join w on w.user_id = u.user_id
  where w.total > 0 or w.prev > 0;
end;
$$;
drop function if exists public.self_link_get(text, text);
create function public.self_link_get(p_code text, p_pin text)
returns table (
  status text, destination text, page jsonb, allow_page boolean, scans int, claimed_at timestamptz,
  perks boolean, perks_months int, perks_on boolean, in_account boolean, mine boolean
)
language plpgsql volatile security definer
set search_path = ''
as $$
#variable_conflict use_column
declare
  v_status text;
  v_id uuid;
begin
  select c.status, c.link_id into v_status, v_id from public.self_link_check(p_code, p_pin) c;
  if v_status <> 'ok' then
    return query select v_status, null::text, null::jsonb, null::boolean, null::int, null::timestamptz,
      null::boolean, null::int, null::boolean, null::boolean, null::boolean;
    return;
  end if;
  return query
    select 'ok'::text, l.destination, l.page, l.allow_page,
      (select count(*)::int from public.link_scans s where s.link_id = l.id),
      l.claimed_at, l.perks, l.perks_months, public.link_perks_on(l.perks, l.perks_months, l.account_at),
      l.account_id is not null, l.account_id is not distinct from auth.uid() and auth.uid() is not null
    from public.links l where l.id = v_id;
end;
$$;

revoke all on function public.scan_stats(uuid, int) from public, anon;
grant execute on function public.scan_stats(uuid, int) to authenticated;
revoke all on function public.scan_export(uuid, int) from public, anon;
grant execute on function public.scan_export(uuid, int) to authenticated;
revoke all on function public.collect_milestones() from public, anon, authenticated;
revoke all on function public.weekly_digests() from public, anon, authenticated;
grant execute on function public.collect_milestones() to service_role;
grant execute on function public.weekly_digests() to service_role;
revoke all on function public.self_link_get(text, text) from public;
grant execute on function public.self_link_get(text, text) to anon, authenticated;

-- 17. RESPUESTAS AUTOMÁTICAS EN REDES (Instagram y Facebook) ------------------------------------
-- Cuando alguien comenta una palabra clave, el servidor le manda un mensaje privado (y opcionalmente responde el comentario).
-- Reglas: las edita el administrador. Historial: solo lo escribe el servidor; se borra solo a los 90 días.

create table if not exists public.social_rules (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  keywords text[] not null check (cardinality(keywords) between 1 and 10),
  platforms text[] not null default '{instagram,facebook}'
    check (cardinality(platforms) >= 1 and platforms <@ array['instagram', 'facebook']::text[]),
  dm_text text not null check (char_length(dm_text) between 1 and 1000),
  public_replies text[] not null default '{}' check (cardinality(public_replies) <= 10),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.social_events (
  id bigint generated always as identity primary key,
  platform text not null check (platform in ('instagram', 'facebook')),
  comment_id text not null,
  post_id text,
  from_id text,
  from_name text,
  comment text,
  rule_id uuid references public.social_rules (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'partial', 'repeat', 'error')),
  detail text,
  created_at timestamptz not null default now(),
  unique (platform, comment_id)
);
create index if not exists social_events_created on public.social_events (created_at desc);
create index if not exists social_events_from on public.social_events (from_id, rule_id, created_at desc);

alter table public.social_rules enable row level security;
alter table public.social_events enable row level security;

drop policy if exists "social_rules admin" on public.social_rules;
create policy "social_rules admin" on public.social_rules for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
drop policy if exists "social_events admin read" on public.social_events;
create policy "social_events admin read" on public.social_events for select to authenticated using (public.is_admin());
drop policy if exists "social_events admin delete" on public.social_events;
create policy "social_events admin delete" on public.social_events for delete to authenticated using (public.is_admin());

revoke all on public.social_rules, public.social_events from anon;
grant select, insert, update, delete on public.social_rules to authenticated;
grant select, delete on public.social_events to authenticated;
grant select on public.social_rules to service_role;
grant select, insert, update, delete on public.social_events to service_role;

-- Cuántos mensajes mandó cada regla (para el panel). Respeta las reglas RLS de quien la consulta.
create or replace view public.social_rule_counts with (security_invoker = true) as
  select rule_id,
    count(*) filter (where status in ('sent', 'partial'))::int as sent,
    count(*) filter (where status = 'error')::int as errors,
    max(created_at) as last_at
  from public.social_events where rule_id is not null group by rule_id;
grant select on public.social_rule_counts to authenticated, service_role;

-- El servidor "aparta" un comentario antes de contestarlo: así un aviso repetido de Meta no manda dos mensajes.
-- 'new' = contestar · 'seen' = ya se procesó · 'repeat' = esa persona ya recibió esta regla en las últimas 24 h.
create or replace function public.social_claim(
  p_platform text, p_comment_id text, p_post_id text, p_from_id text, p_from_name text, p_comment text, p_rule uuid
) returns table (event_id bigint, state text)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  v_id bigint;
  v_repeat boolean;
begin
  delete from public.social_events where created_at < now() - interval '90 days';
  v_repeat := p_from_id is not null and exists (
    select 1 from public.social_events e
    where e.from_id = p_from_id and e.rule_id = p_rule and e.platform = p_platform
      and e.status in ('pending', 'sent', 'partial') and e.created_at > now() - interval '24 hours'
  );
  insert into public.social_events (platform, comment_id, post_id, from_id, from_name, comment, rule_id, status)
  values (p_platform, p_comment_id, p_post_id, p_from_id, left(p_from_name, 100), left(p_comment, 500), p_rule,
          case when v_repeat then 'repeat' else 'pending' end)
  on conflict (platform, comment_id) do nothing
  returning id into v_id;
  if v_id is null then
    return query select null::bigint, 'seen'::text;
  else
    return query select v_id, case when v_repeat then 'repeat' else 'new' end;
  end if;
end;
$$;

create or replace function public.social_finish(p_id bigint, p_status text, p_detail text)
returns void
language sql volatile security definer
set search_path = ''
as $$
  update public.social_events set status = p_status, detail = left(p_detail, 300) where id = p_id;
$$;

revoke all on function public.social_claim(text, text, text, text, text, text, uuid) from public, anon, authenticated;
revoke all on function public.social_finish(bigint, text, text) from public, anon, authenticated;
grant execute on function public.social_claim(text, text, text, text, text, text, uuid) to service_role;
grant execute on function public.social_finish(bigint, text, text) to service_role;
revoke truncate, trigger, references on public.social_rules, public.social_events, public.social_rule_counts from authenticated;
-- Nadie desde la página puede vaciar tablas (TRUNCATE no respeta RLS).
revoke truncate on all tables in schema public from anon, authenticated;

-- 18. RESPUESTAS CON BOTONES (como ManyChat) -------------------------------------------------------
-- 1er mensaje: texto + botón «Obtener …». Al tocarlo: 2º mensaje con botón que abre el enlace.
alter table public.social_rules
  add column if not exists open_button text check (char_length(open_button) between 1 and 20),
  add column if not exists reply_text text check (char_length(reply_text) between 1 and 640),
  add column if not exists link_title text check (char_length(link_title) between 1 and 20),
  add column if not exists link_url text check (link_url ~ '^https://[^\s]+$' and char_length(link_url) <= 500);
alter table public.social_rules drop constraint if exists social_rules_buttons;
alter table public.social_rules add constraint social_rules_buttons check (
  (open_button is null and reply_text is null and link_title is null and link_url is null)
  or (open_button is not null and reply_text is not null and link_title is not null and link_url is not null and char_length(dm_text) <= 640)
);

-- Quién tocó el botón de apertura (para contar cuántos abrieron el enlace).
create table if not exists public.social_clicks (
  id bigint generated always as identity primary key,
  rule_id uuid references public.social_rules (id) on delete cascade,
  platform text not null check (platform in ('instagram', 'facebook')),
  sender_id text,
  ok boolean not null default true,
  detail text,
  created_at timestamptz not null default now()
);
create index if not exists social_clicks_rule on public.social_clicks (rule_id, created_at desc);
alter table public.social_clicks enable row level security;
drop policy if exists "social_clicks admin read" on public.social_clicks;
create policy "social_clicks admin read" on public.social_clicks for select to authenticated using (public.is_admin());
revoke all on public.social_clicks from anon, authenticated;
grant select on public.social_clicks to authenticated;
grant select, insert, delete on public.social_clicks to service_role;

drop view if exists public.social_rule_counts;
create view public.social_rule_counts with (security_invoker = true) as
  select r.id as rule_id,
    (select count(*) from public.social_events e where e.rule_id = r.id and e.status in ('sent', 'partial'))::int as sent,
    (select count(*) from public.social_events e where e.rule_id = r.id and e.status = 'error')::int as errors,
    (select count(*) from public.social_clicks c where c.rule_id = r.id and c.ok)::int as clicks,
    (select max(e.created_at) from public.social_events e where e.rule_id = r.id) as last_at
  from public.social_rules r;
revoke all on public.social_rule_counts from anon;
grant select on public.social_rule_counts to authenticated, service_role;

create or replace function public.social_click(p_rule uuid, p_platform text, p_sender text, p_ok boolean, p_detail text)
returns void
language sql volatile security definer
set search_path = ''
as $$
  delete from public.social_clicks where created_at < now() - interval '90 days';
  insert into public.social_clicks (rule_id, platform, sender_id, ok, detail)
  select p_rule, p_platform, p_sender, p_ok, left(p_detail, 300)
  where exists (select 1 from public.social_rules where id = p_rule);
$$;
revoke all on function public.social_click(uuid, text, text, boolean, text) from public, anon, authenticated;
grant execute on function public.social_click(uuid, text, text, boolean, text) to service_role;
revoke truncate, trigger, references on public.social_clicks from authenticated;

-- ───────── Tienda: pedidos de llaveros NFC clicker ─────────
-- Solo el servidor (clave secreta) lee y escribe: RLS activo y sin políticas públicas.
create table if not exists public.pedidos (
  id uuid primary key default gen_random_uuid(),
  folio text not null unique,
  created_at timestamptz not null default now(),
  status text not null default 'pendiente' check (status in ('pendiente','pagado','preparando','enviado','entregado','cancelado')),
  producto text not null,
  paquete text not null,
  cantidad int not null check (cantidad > 0),
  subtotal_mxn numeric(10,2) not null,
  envio_tipo text not null check (envio_tipo in ('entrega','envio')),
  envio_mxn numeric(10,2) not null default 0,
  total_mxn numeric(10,2) not null,
  configurados boolean not null default false,
  items jsonb not null,
  cliente_nombre text not null,
  cliente_email text not null,
  cliente_tel text not null,
  direccion jsonb,
  notas text,
  stripe_session text,
  paid_at timestamptz,
  updated_at timestamptz not null default now()
);
create index if not exists pedidos_created_idx on public.pedidos (created_at desc);
create index if not exists pedidos_status_idx on public.pedidos (status);
alter table public.pedidos add column if not exists paqueteria text, add column if not exists guia text;
alter table public.pedidos enable row level security;
revoke all on public.pedidos from anon, authenticated;
grant select, insert, update, delete on public.pedidos to service_role;
alter table public.pedidos add column if not exists entrega jsonb, add column if not exists entrega_at timestamptz;
create index if not exists pedidos_entrega_at_idx on public.pedidos (entrega_at) where entrega_at is not null;
alter table public.pedidos add column if not exists reagendar_token text not null default replace(gen_random_uuid()::text, '-', ''), add column if not exists aplazado_veces int not null default 0;

-- Celulares de administradores que reciben notificaciones push de la tienda. Solo el servidor.
create table if not exists public.push_subs (
  endpoint text primary key,
  keys jsonb not null,
  user_id uuid not null,
  etiqueta text,
  created_at timestamptz not null default now()
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to service_role;

-- Envia.com: paquetería elegida, costo y guía comprada.
alter table public.pedidos
  add column if not exists envio_carrier text,
  add column if not exists envio_servicio text,
  add column if not exists envio_servicio_nombre text,
  add column if not exists envio_costo numeric,
  add column if not exists etiqueta_url text,
  add column if not exists rastreo_url text;
