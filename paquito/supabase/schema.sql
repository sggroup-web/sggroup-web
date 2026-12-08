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
alter table public.links drop constraint if exists links_destination_required;
alter table public.links add constraint links_destination_required check (self_service or destination is not null);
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

alter table public.link_scans enable row level security;

drop policy if exists "link_scans_admin_select" on public.link_scans;
create policy "link_scans_admin_select" on public.link_scans
  for select to authenticated using (public.is_admin());

-- 4. RESOLVER UN ENLACE (lo usa paquitolife3d.com.mx/t/<código>) -----------------
-- Público, pero solo devuelve el destino de UN código y registra el escaneo.
-- No permite listar enlaces ni ver los de otros.
-- (Se borra antes porque cambió lo que devuelve: ahora incluye "setup".)
drop function if exists public.resolve_link(text, text, text);
create function public.resolve_link(
  p_code text,
  p_source text default 'qr',
  p_device text default 'otro'
)
returns table (destination text, active boolean, setup boolean)
language plpgsql volatile security definer
set search_path = ''
as $$
declare
  l public.links%rowtype;
begin
  select * into l from public.links where code = lower(trim(p_code));
  if not found then
    return;
  end if;

  if l.active then
    insert into public.link_scans (link_id, source, device)
    values (
      l.id,
      case when p_source = 'nfc' then 'nfc' else 'qr' end,
      case when p_device in ('ios', 'android') then p_device else 'otro' end
    );
  end if;

  -- setup = llavero de cliente que todavía no tiene destino: la página lo manda a configurarlo.
  return query select
    case when l.active then l.destination end,
    l.active,
    l.active and l.self_service and l.destination is null;
end;
$$;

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

revoke all on function public.resolve_link(text, text, text) from public;
grant execute on function public.resolve_link(text, text, text) to anon, authenticated;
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

-- Para la página /mi-qr: entra con código + PIN y ve su destino actual.
create or replace function public.self_link_get(p_code text, p_pin text)
returns table (status text, destination text, scans int, claimed_at timestamptz)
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
    return query select v_status, null::text, null::int, null::timestamptz;
    return;
  end if;
  return query
    select 'ok'::text, l.destination,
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
    set destination = v_dest, claimed_at = coalesce(claimed_at, now())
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
revoke all on function public.create_link_batch(text, int, int) from public, anon;
grant execute on function public.create_link_batch(text, int, int) to authenticated;
