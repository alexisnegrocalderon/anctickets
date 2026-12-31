-- 0020 · Boletas electrónicas de la caja.
--
-- Solo agrega dos tablas al esquema `pos`. Aplicar ANTES de publicar el código que las usa: las máquinas las consultan en cada subida.

begin;

create table pos.receipt_settings (
  business_id uuid primary key references pos.businesses on delete cascade,
  api_key text,                      -- la llave de OpenFactura del negocio, cifrada con un secreto del servidor
  company jsonb,                     -- a nombre de quién se emite, según OpenFactura
  -- Desde cuándo llevan boleta. Nulo: no llevan. Nunca se emite por ventas anteriores.
  cash_since timestamptz,
  card_since timestamptz
);

create table pos.receipts (
  sale_id uuid primary key,          -- una sola boleta por venta
  business_id uuid not null references pos.businesses,
  code text not null unique,         -- al azar: es la dirección pública de la boleta
  folio bigint,                      -- nulo: todavía no se emite
  token text,                        -- cómo la llama OpenFactura
  data jsonb,                        -- lo que dice el papel
  issued_at timestamptz,
  first_at timestamptz not null default now(),
  claimed_at timestamptz,            -- alguien la está emitiendo ahora
  tried_at timestamptz,
  attempts int not null default 1,
  unsure boolean not null default true, -- el último envío quedó sin respuesta: pudo emitirse
  problem text,
  foreign key (business_id, sale_id) references pos.sales (business_id, id)
);
create index on pos.receipts (business_id) where folio is null;

grant select, insert, update on pos.receipt_settings, pos.receipts to pos_server;

commit;
