-- Snow gear: remember the shoe size people pick (W5.5 = women's UK 5.5, M9 = men's UK 9, C10 = kids' UK child 10, Y2 = kids' UK youth 2).
alter table public.snow_gear add column if not exists shoe_size text;
alter table public.snow_gear drop constraint if exists snow_gear_shoe_size_check;
alter table public.snow_gear add constraint snow_gear_shoe_size_check check (shoe_size is null or shoe_size ~ '^[WMCY][0-9]{1,2}(\.5)?$');
