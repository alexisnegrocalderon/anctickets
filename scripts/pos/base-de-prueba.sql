-- Lo mínimo de Tickets para probar la caja sin Supabase: personas y eventos, con las mismas reglas de lectura.
create table public.profiles (id uuid primary key, organizer_name text, email text);
create table public.events (id uuid primary key default gen_random_uuid(), organizer_id uuid not null references public.profiles on delete cascade,
  title text not null, event_date timestamptz not null default now(), status text not null default 'published');
alter table public.profiles enable row level security;
alter table public.events enable row level security;
