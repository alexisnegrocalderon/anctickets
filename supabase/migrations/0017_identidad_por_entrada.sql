-- 0017_identidad_por_entrada.sql
-- Identidad de cada entrada: en la puerta el RUT o pasaporte debe coincidir con el
-- carné de quien entra, así que TODA compra (con o sin cuenta de Google, de pago
-- o gratis) guarda nombre, apellido y documento de cada asistente.
--
-- order_attendees: una fila por entrada. Se conecta con la entrada por
-- (order_id, ticket_type_id, seq): ese es el trío único con el que approve_order
-- emite los tickets (seq reinicia en 1 para cada tipo de entrada de la compra).
-- Se guarda ANTES de que la orden se apruebe, así que existe cuando la entrada se emite.
--
-- RLS activo SIN políticas y sin permisos para anon/authenticated: solo el servidor
-- (service_role) la lee y escribe. La productora los recibe únicamente por el CSV de
-- su evento y el escáner de la puerta, ambos desde el servidor. Se borra sola con su
-- orden (ON DELETE CASCADE). event_id va aparte para descargar la lista de un evento
-- completo (escáner sin internet, CSV) sin recorrer las órdenes una por una.
-- Idempotente. approve_order, create_pending_order y check_in_ticket NO cambian.

create table if not exists public.order_attendees (
  order_id uuid not null references public.orders (id) on delete cascade,
  ticket_type_id uuid not null references public.ticket_types (id) on delete cascade,
  seq integer not null check (seq >= 1),
  event_id uuid not null references public.events (id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 60),
  last_name text not null check (char_length(last_name) between 1 and 60),
  document_type text not null check (document_type in ('rut', 'passport')),
  document text not null check (char_length(document) between 5 and 20),
  -- Solo dígitos y K en mayúscula: la puerta busca "123456785" y encuentra "12.345.678-5".
  document_key text generated always as (regexp_replace(upper(document), '[^0-9A-Z]', '', 'g')) stored,
  created_at timestamptz not null default now(),
  primary key (order_id, ticket_type_id, seq)
);

create index if not exists idx_order_attendees_event on public.order_attendees (event_id);

alter table public.order_attendees enable row level security;
revoke all on table public.order_attendees from public, anon, authenticated;
grant select, insert, update, delete on table public.order_attendees to service_role;
