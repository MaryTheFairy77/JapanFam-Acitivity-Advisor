-- 🏂 Snow gear (GALA Yuzawa rental), Maryam / Khadeeja, 15 Dec 2026. Safe to re-run.
-- One row per person: what they want to rent + sizes. Khadeeja reads the order sheet and books on GALA's site.
create table if not exists public.snow_gear (
  member_id  uuid primary key references public.members(id) on delete cascade,
  activity   text not null default 'undecided' check (activity in ('snowboard','ski','none','undecided')),
  mode       text not null default 'set' check (mode in ('set','separate')),  -- set = board+boots (or skis+boots+poles)
  items      text[] not null default '{}',                                     -- when separate: 'main' (board/skis), 'boots'
  wear       boolean not null default false,                                   -- jacket + pants set
  goggles    boolean not null default false,
  helmet     boolean not null default false,
  days       int not null default 1 check (days between 1 and 2),
  height_cm  int check (height_cm is null or height_cm between 60 and 230),
  boot_cm    numeric(4,1) check (boot_cm is null or boot_cm between 12 and 36),
  length_cm  int check (length_cm is null or length_cm between 60 and 200),
  wear_size  text check (wear_size is null or char_length(wear_size) <= 8),
  notes      text check (notes is null or char_length(notes) <= 300),
  updated_by uuid references public.members(id) on delete set null,
  updated_at timestamptz not null default now()
);
alter table public.snow_gear enable row level security;
drop policy if exists "family only" on public.snow_gear;
create policy "family only" on public.snow_gear for all to authenticated using (public.is_family()) with check (public.is_family());
-- kids can only change their own row (adults may fill in for anyone, e.g. for a child)
drop policy if exists "kids only self" on public.snow_gear;
create policy "kids only self" on public.snow_gear as restrictive for all to authenticated
  using (coalesce(public.my_group(), 'adult') <> 'kid' or member_id = public.my_member())
  with check (coalesce(public.my_group(), 'adult') <> 'kid' or member_id = public.my_member());
revoke all on public.snow_gear from anon;
grant select, insert, update, delete on public.snow_gear to authenticated;
