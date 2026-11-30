-- 0016_compra_directa.sql
-- Compra directa (sin cuenta de Google), opción por productora.
--   a) orders.buyer_id acepta vacío: una compra directa no tiene cuenta.
--      Todo lo que mira buyer_id sigue funcionando (RLS "buyer_id = auth.uid()"
--      nunca coincide con vacío; los joins son left join; las funciones solo lo
--      guardan o lo comparan).
--   b) profiles.checkout_mode: 'login' (con cuenta de Google, como hasta hoy) o
--      'guest' (directo, solo con datos). Por defecto 'login' para TODAS las
--      productoras: nada cambia hasta que cada una lo active. La productora
--      puede cambiarla ella misma (no es una columna protegida del servidor).
--   c) order_buyer_details: datos de quien compra sin cuenta (nombre, apellido,
--      RUT o pasaporte y WhatsApp opcional). Tabla APARTE con RLS activo SIN
--      políticas y sin permisos para anon/authenticated: solo el servidor
--      (service_role) la lee y escribe, así que ni siquiera la productora la
--      puede leer por la API. Se borra sola con su orden (ON DELETE CASCADE).
-- Idempotente. create_pending_order NO cambia: recibe p_buyer_id vacío.

-- a) comprador opcional
alter table public.orders alter column buyer_id drop not null;

-- b) opción de compra por productora
alter table public.profiles
  add column if not exists checkout_mode text not null default 'login'
  check (checkout_mode in ('login', 'guest'));

-- c) datos del comprador sin cuenta
create table if not exists public.order_buyer_details (
  order_id uuid primary key references public.orders (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 60),
  document_type text not null check (document_type in ('rut', 'passport')),
  document text not null check (char_length(document) between 5 and 20),
  phone text check (phone is null or char_length(phone) between 8 and 20),
  created_at timestamptz not null default now()
);

alter table public.order_buyer_details enable row level security;
revoke all on table public.order_buyer_details from public, anon, authenticated;
grant select, insert, update, delete on table public.order_buyer_details to service_role;

-- Tope de compras pendientes por correo (búsqueda rápida en el checkout).
create index if not exists idx_orders_pending_email
  on public.orders (lower(buyer_email), created_at desc)
  where status = 'pending';
