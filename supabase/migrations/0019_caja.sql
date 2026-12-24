-- 0019 · La caja (TIDO POS) en la misma base que las entradas.
--
-- Vive en su propio esquema, `pos`. PostgREST no lo expone: ni el navegador ni las llaves de Supabase llegan aquí. Solo entra
-- `pos_server`, el usuario del servidor, que lee y escribe pero no cambia tablas. Se le da clave aparte, nunca en el repositorio:
--   alter role pos_server login password '…';
-- No modifica ninguna tabla de las entradas. Montos en pesos, enteros.
--
-- La persona es la misma de Tickets (public.profiles) y cada punto de venta puede apuntar a un evento real (public.events).

begin;

create schema pos;
revoke all on schema pos from public;
do $$ begin
  if not exists (select from pg_roles where rolname = 'pos_server') then create role pos_server nologin; end if;
end $$;
grant usage on schema pos to pos_server;

-- Lo único de Tickets que la caja puede ver. Las vistas corren con los permisos de su dueño, así no hay que abrir las tablas.
create view pos.events as select id, organizer_id, title as name, event_date, status from public.events;
create view pos.producers as select id, organizer_name from public.profiles;

create table pos.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles on delete cascade,
  name text not null check (length(name) between 1 and 80),
  initials text not null default '' check (length(initials) <= 3),
  accent text not null default '#95BD88' check (accent ~ '^#[0-9A-Fa-f]{6}$'),
  check_vouchers boolean not null default false, -- revisar vouchers con la cámara es opcional: lo normal es que la barra lea el papel
  created_at timestamptz not null default now()
);
create index on pos.businesses (owner_id);

-- Quién más entra al panel. Va por correo: quien inicia sesión con ese correo de Google ya tiene acceso, sin claves ni enlaces.
create table pos.members (
  business_id uuid not null references pos.businesses on delete cascade,
  email text not null check (email = lower(email)),
  role text not null check (role in ('owner', 'manager', 'viewer')),
  created_at timestamptz not null default now(),
  primary key (business_id, email)
);
create index on pos.members (email);

-- Toda tabla lleva business_id, y las llaves compuestas impiden mezclar datos de dos negocios.
create table pos.points (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  name text not null,
  event_id uuid references public.events on delete set null,
  unique (business_id, id)
);
create index on pos.points (event_id);

create table pos.devices (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  point_id uuid not null,
  name text not null default 'Máquina',
  token_hash text not null unique,   -- la llave de la máquina nunca se guarda en claro
  app_version text,
  demo boolean not null default false, -- cobros simulados
  last_seen_at timestamptz,
  blocked_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, point_id) references pos.points (business_id, id) on delete cascade
);

create table pos.pairing_codes (     -- código corto que se escribe en la máquina
  code_hash text primary key,
  business_id uuid not null references pos.businesses on delete cascade,
  point_id uuid not null,
  device_id uuid not null default gen_random_uuid(),
  device_name text not null,
  expires_at timestamptz not null,
  used_at timestamptz,
  foreign key (business_id, point_id) references pos.points (business_id, id) on delete cascade
);

create table pos.cashiers (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  name text not null,
  role text not null default 'cashier' check (role in ('cashier', 'manager')),
  pin_hash text not null,            -- HMAC con un secreto del servidor
  active boolean not null default true,
  unique (business_id, pin_hash)
);

create table pos.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  name text not null,
  position int not null default 0,
  archived_at timestamptz,
  unique (business_id, id)
);

create table pos.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  category_id uuid not null,
  name text not null,
  price int not null check (price >= 0),
  stock int,                         -- null: no se controla. Puede quedar bajo cero si se vendió sin internet
  position int not null default 0,
  archived_at timestamptz,
  unique (business_id, id),
  foreign key (business_id, category_id) references pos.categories (business_id, id) on delete cascade
);
create index on pos.products (business_id, category_id, position);

create table pos.promos (            -- happy hour: la máquina calcula los precios, así funcionan sin internet
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references pos.businesses on delete cascade,
  name text not null,
  kind text not null check (kind in ('two_for_one', 'percent', 'price')),
  value int not null default 0,      -- percent: 1 a 99. price: el precio de cada uno
  days int[] not null,               -- 1 lunes a 7 domingo; es el día en que empieza
  starts time not null,
  ends time not null,                -- si es menor que starts, termina al día siguiente
  product_ids uuid[] not null,
  active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  check (starts <> ends)
);
create index on pos.promos (business_id);

-- Ventas, entregas y anulaciones. Sin borrado en cascada desde el negocio: una productora con ventas no se puede borrar por accidente.
create table pos.sales (
  id uuid primary key,               -- lo crea la máquina: es lo que evita duplicados
  business_id uuid not null references pos.businesses,
  device_id uuid not null,
  point_id uuid not null,
  event_id uuid references public.events on delete set null,
  number int not null,
  cashier text not null,
  payment text not null check (payment in ('CARD', 'CASH')),
  subtotal int not null check (subtotal >= 0),
  tip int not null check (tip >= 0),
  total int not null generated always as (subtotal + tip) stored,
  mp_reference text,
  card_last4 text,
  sold_at timestamptz not null,      -- hora de la máquina
  received_at timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, device_id) references pos.devices (business_id, id),
  foreign key (business_id, point_id) references pos.points (business_id, id)
);
create index on pos.sales (business_id, sold_at desc);
create index on pos.sales (device_id);
create index on pos.sales (event_id) where event_id is not null;

create table pos.sale_lines (
  sale_id uuid not null references pos.sales on delete cascade,
  line int not null,
  product_id uuid references pos.products on delete set null,
  name text not null,                -- copia: el historial no cambia si se edita el producto
  unit_price int not null check (unit_price >= 0),
  quantity int not null check (quantity > 0),
  list_price int,                    -- con promoción: el precio normal, para saber cuánto se descontó
  promo text,
  primary key (sale_id, line)
);
create index on pos.sale_lines (product_id);

create table pos.voids (             -- anular no borra ni cambia la venta: queda quién y cuándo
  sale_id uuid primary key,
  business_id uuid not null references pos.businesses,
  voided_by text not null,
  voided_at timestamptz not null,
  received_at timestamptz not null default now(),
  refunded_at timestamptz,           -- cuándo se devolvió el dinero. Anular no lo devuelve: se hace en Mercado Pago
  foreign key (business_id, sale_id) references pos.sales (business_id, id)
);
create index on pos.voids (business_id) where refunded_at is null;

create table pos.pickups (           -- cada entrega es una fila: también las que ocurrieron sin internet
  id uuid primary key,               -- lo crea la máquina: repetir el aviso no repite la entrega
  business_id uuid not null references pos.businesses,
  device_id uuid not null,
  sale_id uuid not null,             -- sin llave foránea: la venta puede llegar después
  delivered_at timestamptz not null,
  received_at timestamptz not null default now(),
  repeated boolean not null default false, -- ya se había entregado en otra parte
  foreign key (business_id, device_id) references pos.devices (business_id, id)
);
create unique index on pos.pickups (business_id, sale_id) where not repeated;
create index on pos.pickups (business_id, delivered_at desc);

create table pos.attempts (key text primary key, since timestamptz not null, count int not null);

-- Cuenta un intento y dice si todavía está permitido. Frena a quien prueba códigos al azar.
create function pos.allow_attempt(p_key text, p_max int, p_window interval) returns boolean
language sql set search_path = pos as $$
  insert into attempts as a values (p_key, now(), 1)
  on conflict (key) do update set
    count = case when a.since < now() - p_window then 1 else a.count + 1 end,
    since = case when a.since < now() - p_window then now() else a.since end
  returning count <= p_max;
$$;

-- Registra una venta que ya ocurrió en la máquina. Se puede llamar las veces que sea con la misma venta.
create function pos.record_sale(p_device uuid, p_sale jsonb) returns text
language plpgsql set search_path = pos as $$
declare
  d record;
  v_id uuid := (p_sale->>'id')::uuid;
  v_subtotal int;
begin
  select dev.*, p.event_id into d from devices dev join points p on p.id = dev.point_id where dev.id = p_device;
  if not found or d.blocked_at is not null then raise exception 'Máquina no autorizada'; end if;

  select coalesce(sum((l->>'unitPrice')::int * (l->>'quantity')::int), 0) into v_subtotal
    from jsonb_array_elements(p_sale->'lines') l;
  if v_subtotal + (p_sale->>'tip')::int <> (p_sale->>'total')::int then
    raise exception 'El total de la venta % no cuadra', v_id;
  end if;

  insert into sales (id, business_id, device_id, point_id, event_id, number, cashier, payment, subtotal, tip, mp_reference, card_last4, sold_at)
  values (v_id, d.business_id, d.id, d.point_id, d.event_id, (p_sale->>'number')::int, p_sale->>'cashier', p_sale->>'payment',
          v_subtotal, (p_sale->>'tip')::int, p_sale->>'reference', p_sale->>'cardLast4',
          to_timestamp((p_sale->>'createdAt')::bigint / 1000.0))
  on conflict (id) do nothing;
  if not found then return 'duplicate'; end if;

  insert into sale_lines (sale_id, line, product_id, name, unit_price, quantity, list_price, promo)
  select v_id, l.n, p.id, l.v->>'name', (l.v->>'unitPrice')::int, (l.v->>'quantity')::int, (l.v->>'listPrice')::int, l.v->>'promo'
    from jsonb_array_elements(p_sale->'lines') with ordinality l(v, n)
    left join products p on p.id::text = l.v->>'productId' and p.business_id = d.business_id;

  if d.demo then return 'created'; end if;

  -- Orden fijo al bloquear, para que dos cajas vendiendo a la vez no se traben.
  perform 1 from products where stock is not null and id in (select product_id from sale_lines where sale_id = v_id) order by id for update;
  update products p set stock = p.stock - s.q
    from (select product_id, sum(quantity)::int q from sale_lines where sale_id = v_id and product_id is not null group by 1) s
    where p.id = s.product_id and p.stock is not null;
  return 'created';
end $$;

-- Se puede llamar las veces que sea: solo la primera anula y devuelve el stock.
create function pos.void_sale(p_business uuid, p_sale uuid, p_by text, p_at timestamptz) returns text
language plpgsql set search_path = pos as $$
declare v_demo boolean;
begin
  select d.demo into v_demo from sales s join devices d on d.id = s.device_id where s.id = p_sale and s.business_id = p_business;
  if not found then raise exception 'La venta no existe'; end if;
  insert into voids (sale_id, business_id, voided_by, voided_at) values (p_sale, p_business, p_by, p_at) on conflict do nothing;
  if not found then return 'duplicate'; end if;
  if v_demo then return 'voided'; end if;
  perform 1 from products where stock is not null and id in (select product_id from sale_lines where sale_id = p_sale) order by id for update;
  update products p set stock = p.stock + s.q
    from (select product_id, sum(quantity)::int q from sale_lines where sale_id = p_sale and product_id is not null group by 1) s
    where p.id = s.product_id and p.stock is not null;
  return 'voided';
end $$;

-- p_done: la entrega ya ocurrió sin internet y solo se está avisando. Si no, se pide permiso para entregar.
create function pos.pick_up(p_device uuid, p_id uuid, p_sale uuid, p_at timestamptz, p_done boolean,
  out result text, out delivered_at timestamptz, out place text)
language plpgsql set search_path = pos as $$
declare
  d record;
  s record;
  prior record;
begin
  select dev.id, dev.business_id, p.event_id, p.name into d
    from devices dev join points p on p.id = dev.point_id where dev.id = p_device and dev.blocked_at is null;
  if not found then raise exception 'Máquina no autorizada'; end if;
  perform pg_advisory_xact_lock(hashtextextended(d.business_id::text || p_sale::text, 0)); -- dos barras a la vez

  select k.* into prior from pickups k where k.id = p_id and k.device_id = d.id;
  if found then
    result := case when prior.repeated then 'already_delivered' else 'delivered' end;
    delivered_at := prior.delivered_at; place := d.name;
    return;
  end if;

  if not p_done and exists (select 1 from voids v where v.sale_id = p_sale and v.business_id = d.business_id) then result := 'voided'; return; end if;

  select k.delivered_at, p.name into prior from pickups k join devices dev on dev.id = k.device_id join points p on p.id = dev.point_id
    where k.business_id = d.business_id and k.sale_id = p_sale and not k.repeated;
  if found then
    if p_done then insert into pickups (id, business_id, device_id, sale_id, delivered_at, repeated) values (p_id, d.business_id, d.id, p_sale, p_at, true); end if;
    result := 'already_delivered'; delivered_at := prior.delivered_at; place := prior.name;
    return;
  end if;

  if not p_done then
    select x.event_id into s from sales x where x.id = p_sale and x.business_id = d.business_id;
    if not found then result := 'not_found'; return; end if;
    if s.event_id <> d.event_id then result := 'other_event'; return; end if;
  end if;

  insert into pickups (id, business_id, device_id, sale_id, delivered_at) values (p_id, d.business_id, d.id, p_sale, p_at);
  result := 'delivered'; delivered_at := p_at; place := d.name;
end $$;

revoke all on all functions in schema pos from public;
grant execute on all functions in schema pos to pos_server;
grant select on pos.events, pos.producers to pos_server;
grant select, insert, update on pos.businesses, pos.members, pos.points, pos.devices, pos.pairing_codes, pos.cashiers, pos.categories, pos.products,
  pos.promos, pos.sales, pos.sale_lines, pos.voids, pos.pickups, pos.attempts to pos_server;
grant delete on pos.members to pos_server;

commit;
