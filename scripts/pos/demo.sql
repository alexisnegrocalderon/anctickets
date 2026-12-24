-- Ventas inventadas para mirar el panel. Solo para bases de prueba. Uso: psql -v productora=<uuid> -f scripts/pos/demo.sql
begin;
select set_config('demo.owner', :'productora', true);
do $$
declare
  o uuid := current_setting('demo.owner')::uuid;
  b uuid; e uuid; c1 uuid; c2 uuid; c3 uuid; p1 uuid; p2 uuid; d1 uuid; d2 uuid; s uuid; p record; n int := 0; q int; sold timestamptz; night date;
begin
  delete from pos.pickups where business_id in (select id from pos.businesses where owner_id = o and name = 'Productora Demo');
  select id into e from public.events where organizer_id = o order by event_date desc limit 1;
  insert into pos.businesses (owner_id, name, initials) values (o, 'Productora Demo', 'PD') returning id into b;
  insert into pos.points (business_id, name, event_id) values (b, 'Barra 1', e) returning id into p1;
  insert into pos.points (business_id, name, event_id) values (b, 'Barra terraza', e) returning id into p2;
  insert into pos.devices (business_id, point_id, name, token_hash, app_version, last_seen_at) values (b, p1, 'Máquina 1', 'demo-1-' || b, '0.5.0', now()) returning id into d1;
  insert into pos.devices (business_id, point_id, name, token_hash, app_version, last_seen_at) values (b, p2, 'Máquina 2', 'demo-2-' || b, '0.5.0', now() - interval '3 hours') returning id into d2;
  insert into pos.cashiers (business_id, name, pin_hash, role) values (b, 'Camila', 'demo-a', 'manager'), (b, 'Diego', 'demo-b', 'cashier'), (b, 'Fran', 'demo-c', 'cashier');
  insert into pos.categories (business_id, name, position) values (b, 'Tragos', 1) returning id into c1;
  insert into pos.categories (business_id, name, position) values (b, 'Cervezas', 2) returning id into c2;
  insert into pos.categories (business_id, name, position) values (b, 'Sin alcohol', 3) returning id into c3;
  insert into pos.products (business_id, category_id, name, price, stock, position) values
    (b, c1, 'Piscola', 5000, null, 1), (b, c1, 'Pisco sour', 5500, 64, 2), (b, c1, 'Mojito', 6000, 41, 3), (b, c1, 'Gin tonic', 6500, 7, 4), (b, c1, 'Ramazzotti', 6000, null, 5), (b, c1, 'Terremoto', 5500, 0, 6),
    (b, c2, 'Lager', 3500, 180, 1), (b, c2, 'IPA', 4000, 95, 2), (b, c3, 'Agua', 2000, 240, 1), (b, c3, 'Bebida', 2500, null, 2), (b, c3, 'Energética', 3500, 52, 3);
  insert into pos.promos (business_id, name, kind, days, starts, ends, product_ids)
    select b, 'Happy hour', 'two_for_one', '{4,5,6}', '21:00', '23:00', array_agg(id) from pos.products where business_id = b and name in ('Pisco sour', 'Mojito');
  for back in 0..6 loop
    night := (((now() at time zone 'America/Santiago') - interval '8 hours')::date) - back;
    for i in 1..(case when back in (0, 1) then 70 else 28 end) loop
      sold := (night + time '21:00' + make_interval(mins => floor(390 * (random() + random()) / 2)::int)) at time zone 'America/Santiago';
      continue when sold > now();
      n := n + 1; s := gen_random_uuid();
      insert into pos.sales (id, business_id, device_id, point_id, event_id, number, cashier, payment, subtotal, tip, mp_reference, card_last4, sold_at)
        values (s, b, case when i % 3 = 0 then d2 else d1 end, case when i % 3 = 0 then p2 else p1 end, e, n, (array['Camila', 'Diego', 'Fran'])[1 + i % 3], 'CARD', 0, case when random() < .3 then 500 else 0 end,
          'DEMO-' || n, lpad(floor(random() * 10000)::text, 4, '0'), sold);
      q := 0;
      for p in select * from pos.products where business_id = b and price > 0 order by random() limit 1 + floor(random() * 2)::int loop
        q := q + 1;
        insert into pos.sale_lines (sale_id, line, product_id, name, unit_price, quantity) values (s, q, p.id, p.name, p.price, 1 + floor(random() * 2)::int);
      end loop;
      update pos.sales set subtotal = (select sum(unit_price * quantity) from pos.sale_lines where sale_id = s) where id = s;
    end loop;
  end loop;
  insert into pos.voids (sale_id, business_id, voided_by, voided_at) select id, b, 'Camila', sold_at + interval '4 minutes' from pos.sales where business_id = b and sold_at < now() - interval '1 hour' order by sold_at desc limit 2;
end $$;
commit;
