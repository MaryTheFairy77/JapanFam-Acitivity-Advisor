-- Snow gear: sleds, snow boots, things to buy, premium gear. Keys: sled, psled, snowboots, gloves, beanie, neck, pgear, pwear, ppole.
alter table public.snow_gear add column if not exists extras text[] not null default '{}';
alter table public.snow_gear drop constraint if exists snow_gear_extras_check;
alter table public.snow_gear add constraint snow_gear_extras_check check (extras <@ array['sled','psled','snowboots','gloves','beanie','neck','pgear','pwear','ppole']);
