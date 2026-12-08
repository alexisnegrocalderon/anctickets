-- 0018_avisame.sql
-- "Próximamente + Avísame": cada productora puede pedir que le avisemos cuando
-- salgan la Barra, la Caja, el Sitio web propio o la Smart App.
--  - TABLA NUEVA. No toca pedidos, entradas, pagos ni ninguna tabla existente.
--  - Una fila por productora y función (clave primaria compuesta): pedir dos
--    veces no duplica, y se puede quitar el aviso.
--  - RLS: cada productora solo ve, crea y borra LOS SUYOS. ANC los lee con la
--    llave de servicio desde /admin/interes.
--  - on delete cascade desde auth.users: borrar una productora (migración 0013)
--    se lleva también sus avisos, sin bloquear el borrado.
-- Idempotente.

create table if not exists public.feature_interest (
  organizer_id uuid not null references auth.users (id) on delete cascade,
  feature text not null check (feature in ('barra', 'caja', 'sitio', 'smart')),
  created_at timestamptz not null default now(),
  primary key (organizer_id, feature)
);

create index if not exists idx_feature_interest_feature on public.feature_interest (feature, created_at desc);

alter table public.feature_interest enable row level security;

revoke all on table public.feature_interest from public, anon, authenticated;
grant select, insert, delete on table public.feature_interest to authenticated;
grant all on table public.feature_interest to service_role;

drop policy if exists "feature_interest: ver los propios" on public.feature_interest;
create policy "feature_interest: ver los propios" on public.feature_interest
  for select to authenticated
  using (organizer_id = (select auth.uid()));

drop policy if exists "feature_interest: crear los propios" on public.feature_interest;
create policy "feature_interest: crear los propios" on public.feature_interest
  for insert to authenticated
  with check (organizer_id = (select auth.uid()));

drop policy if exists "feature_interest: borrar los propios" on public.feature_interest;
create policy "feature_interest: borrar los propios" on public.feature_interest
  for delete to authenticated
  using (organizer_id = (select auth.uid()));
